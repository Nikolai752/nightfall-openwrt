/*
 * Nightfall DNS Observer
 * Passive LAN DNS response observer with a bounded TTL cache.
 * No DNS interception, redirect, firewall or routing changes.
 * SPDX-License-Identifier: Apache-2.0
 */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <errno.h>
#include <net/if.h>
#include <netinet/in.h>
#include <linux/if_ether.h>
#include <linux/if_packet.h>
#include <linux/filter.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define DNS_NAME_LEN 256
#define MAX_RR 256
#define MAX_QUESTIONS 16
#define CACHE_MAX 16384
#define DEFAULT_FLUSH_SECONDS 5
#define MAX_TTL_SECONDS (7U * 24U * 60U * 60U)

static volatile sig_atomic_t stopping;
#ifndef DNS_OBSERVER_TEST
static uint64_t packets_seen, dns_responses, records_added, records_refreshed;
static uint64_t cache_evictions;
#else
static uint64_t records_added, records_refreshed, cache_evictions;
#endif

static uint16_t rd16(const uint8_t *p) { return (uint16_t)(((uint16_t)p[0] << 8) | p[1]); }
static uint32_t rd32(const uint8_t *p) { return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) | ((uint32_t)p[2] << 8) | p[3]; }

/* RFC 1035 labels/compression pointers; rejects loops, reserved labels and overflows. */
static int dns_name(const uint8_t *m, size_t n, size_t *off, char out[DNS_NAME_LEN]) {
    size_t p = *off, used = 0, resume = 0;
    int jumped = 0;
    unsigned hops = 0;
    if (p >= n) return -1;
    while (p < n && hops++ < 128) {
        uint8_t c = m[p++];
        if ((c & 0xc0) == 0xc0) {
            size_t ptr;
            if (p >= n) return -1;
            ptr = ((size_t)(c & 0x3f) << 8) | m[p++];
            if (ptr >= n || ptr == p - 2) return -1;
            if (!jumped) { resume = p; jumped = 1; }
            p = ptr;
            continue;
        }
        if (c & 0xc0) return -1;
        if (c == 0) {
            if (!jumped) resume = p;
            out[used] = '\0';
            *off = resume;
            return 0;
        }
        if (c > 63 || p + c > n || used + (used ? 1U : 0U) + c > 253) return -1;
        if (used) out[used++] = '.';
        for (unsigned i = 0; i < c; i++) {
            unsigned char ch = m[p++];
            if (ch >= 'A' && ch <= 'Z') ch = (unsigned char)(ch + ('a' - 'A'));
            /* The map is pipe/newline-delimited: accept hostname-safe ASCII only. */
            if (!((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') ||
                  ch == '-' || ch == '_')) return -1;
            if (ch == '-' && (i == 0 || i + 1U == (unsigned)c)) return -1;
            out[used++] = (char)ch;
        }
    }
    return -1;
}

struct rr {
    char owner[DNS_NAME_LEN], target[DNS_NAME_LEN];
    uint16_t type;
    uint32_t ttl;
    uint8_t addr[16];
    size_t alen;
};

/* Accept an address RR only when its owner is QNAME or a target reached
 * through a valid answer-section CNAME chain. Carry the minimum chain TTL. */
static int answer_chain_ttl(const struct rr *rr, unsigned count,
                            const char *question, const char *owner,
                            uint32_t address_ttl, uint32_t *effective_ttl) {
    char current[DNS_NAME_LEN];
    uint32_t ttl = address_ttl;
    snprintf(current, sizeof(current), "%s", question);
    for (unsigned hop = 0; hop <= count; hop++) {
        const char *target = NULL;
        uint32_t cname_ttl = UINT32_MAX;
        if (!strcmp(current, owner)) {
            if (!ttl) return 0;
            *effective_ttl = ttl;
            return 1;
        }
        for (unsigned j = 0; j < count; j++) {
            if (rr[j].type != 5 || !rr[j].target[0] ||
                strcmp(rr[j].owner, current)) continue;
            if (target && strcmp(target, rr[j].target)) return 0;
            target = rr[j].target;
            if (rr[j].ttl < cname_ttl) cname_ttl = rr[j].ttl;
        }
        if (!target || !cname_ttl || !strcmp(target, current)) return 0;
        if (cname_ttl < ttl) ttl = cname_ttl;
        snprintf(current, sizeof(current), "%s", target);
    }
    return 0;
}

struct entry {
    char ip[INET6_ADDRSTRLEN];
    char hostname[DNS_NAME_LEN];
    char client[INET6_ADDRSTRLEN];
    char mac[18];
    uint64_t expires;
    struct entry *next;
};
struct cache { struct entry *head; size_t count; int dirty; };

static void cache_prune(struct cache *c, uint64_t now) {
    struct entry **pp = &c->head;
    while (*pp) {
        struct entry *e = *pp;
        if (e->expires <= now) { *pp = e->next; free(e); c->count--; c->dirty = 1; }
        else pp = &e->next;
    }
}

/* A poll can wake once per ordinary data frame. TTLs have one-second resolution. */
static int prune_once(struct cache *c, uint64_t now, uint64_t *last) {
    if (*last == now) return 0;
    *last = now;
    cache_prune(c, now);
    return 1;
}

static void cache_add(struct cache *c, const char *ip, const char *host, const char *client, const char *mac, uint32_t ttl, uint64_t now) {
    struct entry *e;
    if (!ttl || !ip[0] || !host[0] || !client[0]) return;
    if (ttl > MAX_TTL_SECONDS) ttl = MAX_TTL_SECONDS;
    for (e = c->head; e; e = e->next) {
        if (!strcmp(e->ip, ip) && !strcmp(e->hostname, host) && !strcmp(e->client, client) && !strcmp(e->mac, mac)) {
            if (e->expires != now + ttl) c->dirty = 1;
            e->expires = now + ttl;
            records_refreshed++;
            return;
        }
    }
    if (c->count >= CACHE_MAX) {
        cache_prune(c, now);
        if (c->count >= CACHE_MAX) {
            struct entry **pp = &c->head, **oldest = pp;
            uint64_t min_exp = UINT64_MAX;
            while (*pp) { if ((*pp)->expires < min_exp) { min_exp = (*pp)->expires; oldest = pp; } pp = &(*pp)->next; }
            if (*oldest) { struct entry *victim = *oldest; *oldest = victim->next; free(victim); c->count--; c->dirty = 1; cache_evictions++; }
        }
    }
    e = calloc(1, sizeof(*e));
    if (!e) return;
    snprintf(e->ip, sizeof(e->ip), "%s", ip);
    { size_t hn = strnlen(host, sizeof(e->hostname) - 1); memcpy(e->hostname, host, hn); e->hostname[hn] = '\0'; }
    snprintf(e->client, sizeof(e->client), "%s", client);
    snprintf(e->mac, sizeof(e->mac), "%s", mac);
    e->expires = now + ttl;
    e->next = c->head; c->head = e; c->count++; c->dirty = 1; records_added++;
}

/* Keep multiple names for one IP and multiple clients; key is (IP, name, client, MAC). */
static int parse_dns(const uint8_t *m, size_t n, const char *client, const char *mac, struct cache *cache, uint64_t now) {
    uint16_t flags, qd, an, ns, ar;
    size_t p = 12;
    char question[DNS_NAME_LEN] = "";
    struct rr rr[MAX_RR];
    unsigned count = 0;
    int emitted = 0;
    if (n < 12) return 0;
    flags = rd16(m + 2);
    if (!(flags & 0x8000) || (flags & 0x7800) || (flags & 0x000f) != 0 || (flags & 0x0200)) return 0;
    qd = rd16(m + 4); an = rd16(m + 6); ns = rd16(m + 8); ar = rd16(m + 10);
    if (qd != 1 || an > MAX_RR || ns > MAX_RR || ar > MAX_RR) return 0;
    for (unsigned i = 0; i < qd; i++) {
        char q[DNS_NAME_LEN];
        if (dns_name(m, n, &p, q) < 0 || p + 4 > n) return 0;
        if (i == 0) snprintf(question, sizeof(question), "%s", q);
        p += 4;
    }
    for (unsigned i = 0; i < (unsigned)an + ns + ar; i++) {
        char owner[DNS_NAME_LEN];
        uint16_t type, cls, rdlen;
        uint32_t ttl;
        if (dns_name(m, n, &p, owner) < 0 || p + 10 > n) return 0;
        type = rd16(m + p); cls = rd16(m + p + 2); ttl = rd32(m + p + 4); rdlen = rd16(m + p + 8); p += 10;
        if (p + rdlen > n) return 0;
        if (i < an && cls == 1 && count < MAX_RR) {
            struct rr *r = &rr[count];
            memset(r, 0, sizeof(*r));
            snprintf(r->owner, sizeof(r->owner), "%s", owner);
            r->type = type; r->ttl = ttl;
            if (type == 1 && rdlen == 4) { memcpy(r->addr, m + p, 4); r->alen = 4; }
            else if (type == 28 && rdlen == 16) { memcpy(r->addr, m + p, 16); r->alen = 16; }
            else if (type == 5) {
                size_t q = p;
                if (dns_name(m, n, &q, r->target) < 0 || q != p + rdlen) r->target[0] = '\0';
            }
            count++;
        }
        p += rdlen;
    }
    if (!count) return 0;
    for (unsigned i = 0; i < count; i++) {
        char ip[INET6_ADDRSTRLEN];
        uint32_t effective_ttl;
        if (!rr[i].alen || !rr[i].ttl) continue;
        /* Ignore unrelated answer RRs; only QNAME and its CNAME targets count. */
        if (!answer_chain_ttl(rr, count, question, rr[i].owner,
                              rr[i].ttl, &effective_ttl)) continue;
        if (!inet_ntop(rr[i].alen == 4 ? AF_INET : AF_INET6, rr[i].addr, ip, sizeof(ip))) continue;
        cache_add(cache, ip, question, client, mac, effective_ttl, now);
        emitted++;
    }
    return emitted;
}

/* A solicited-node group carries just 24 address bits. Never use a group
 * alone. Pair a fresh DAD target with a simultaneous MLD join from a
 * link-local reporter on the same L2 path. Quarantine collisions. */
#define V6_SLOTS 256
#define V6_LIFE 21600U
struct v6_event {
    uint8_t suffix[3], path[6], target[16], reporter[16];
    uint64_t dad, join, until;
    int conflict;
};
static struct v6_event events[V6_SLOTS];
static int v6_dirty;

static void v6_note(const uint8_t *mac, const uint8_t *group,
                    const uint8_t *addr, int kind, uint64_t now) {
    static const uint8_t prefix[13] = {0xff,2,0,0,0,0,0,0,0,0,0,1,0xff};
    struct v6_event *e = NULL;
    if (memcmp(group, prefix, 13) || (mac[0]&1)) return;
    for (size_t i = 0; i < V6_SLOTS; i++) {
        struct v6_event *q = &events[i];
        if (q->until <= now) { if (!e) e = q; continue; }
        if (!memcmp(q->suffix, group+13, 3)) { e = q; break; }
    }
    if (!e) return;
    if (e->until <= now) {
        if (kind < 0) return;
        memset(e, 0, sizeof(*e));
        memcpy(e->path, mac, 6);
        memcpy(e->suffix, group+13, 3);
        e->until = now + 12;
    }
    if (e->conflict) return;
    v6_dirty = 1;
    if (memcmp(e->path, mac, 6) ||
        (kind == 0 && e->dad && memcmp(e->target, addr, 16)) ||
        (kind != 0 && e->join && memcmp(e->reporter, addr, 16))) {
        e->conflict = 1;
        e->until = now + V6_LIFE;
        return;
    }
    if (kind < 0) { memset(e, 0, sizeof(*e)); return; }
    if (kind == 0) { memcpy(e->target, addr, 16); e->dad = now; }
    else { memcpy(e->reporter, addr, 16); e->join = now; }
    if (e->dad && e->join && e->dad <= e->join+10 && e->join <= e->dad+10)
        e->until = e->dad + V6_LIFE;
}

static void v6_control(const uint8_t *mac, const uint8_t *ip,
                       const uint8_t *msg, size_t len, uint64_t now) {
    static const uint8_t zero[16] = {0};
    static const uint8_t routers[16] = {0xff,2,0,0,0,0,0,0,0,0,0,0,0,0,0,22};
    if (len < 8 || msg[1]) return;
    if (msg[0] == 135 && ip[7] == 255 && len >= 24 && !memcmp(ip+8,zero,16) &&
        ((msg[8]&0xfe)==0xfc || (msg[8]&0xe0)==0x20) && !memcmp(msg+21,ip+37,3)) {
        v6_note(mac,ip+24,msg+8,0,now);
        return;
    }
    if (msg[0] != 143 || ip[7] != 1 || ip[6] != 0 || memcmp(ip+24,routers,16) ||
        ip[8] != 0xfe || ip[9] != 0x80) return;
    /* Only complete MLDv2 change-to-exclude/include records with no
     * source list are join/leave signals. Ignore periodic queries. */
    unsigned count = rd16(msg+6);
    if (count > 64 || len != 8 + 20U*count) return;
    for (unsigned i=0; i<count; i++) {
        const uint8_t *r = msg+8+20*i;
        if (r[1] || rd16(r+2)) return;
    }
    for (unsigned i=0; i<count; i++) {
        const uint8_t *r = msg+8+20*i;
        if (r[0]==4 || r[0]==3) v6_note(mac,r+4,ip+8,r[0]==4 ? 1 : -1,now);
    }
}

static int v6_flush(const char *base, uint64_t now) {
    char path[1024], tmp[1060], a[INET6_ADDRSTRLEN], b[INET6_ADDRSTRLEN];
    if (!v6_dirty) return 0;
    if (snprintf(path,sizeof(path),"%s.v6",base) >= (int)sizeof(path)) return -1;
    snprintf(tmp,sizeof(tmp),"%s.%ld",path,(long)getpid());
    FILE *f = fopen(tmp,"w");
    if (!f) return -1;
    int failed = chmod(tmp,0600);
    for (size_t i=0; i<V6_SLOTS; i++) {
        const struct v6_event *e = &events[i];
        if (!e->dad || !e->join || e->conflict || e->until<=now || e->until!=e->dad+V6_LIFE) continue;
        if (!inet_ntop(AF_INET6,e->target,a,sizeof(a)) || !inet_ntop(AF_INET6,e->reporter,b,sizeof(b))) continue;
        const uint8_t *m=e->path;
        if (fprintf(f,"%s|%s|%02X:%02X:%02X:%02X:%02X:%02X|%llu\n",a,b,
                    m[0],m[1],m[2],m[3],m[4],m[5],(unsigned long long)e->until)<0) failed=1;
    }
    if (fclose(f) || failed || rename(tmp,path)) { unlink(tmp); return -1; }
    v6_dirty=0;
    return 0;
}

/* Ethernet, up to two VLAN tags, IPv4/IPv6 and UDP DNS responses. */
static int parse_frame(const uint8_t *b, size_t n, struct cache *cache, uint64_t now) {
    size_t p = 14, ip_end, udp;
    uint16_t et;
    char client[INET6_ADDRSTRLEN] = "-", mac[18];
    if (n < 14) return 0;
    snprintf(mac, sizeof(mac), "%02x:%02x:%02x:%02x:%02x:%02x", b[0], b[1], b[2], b[3], b[4], b[5]);
    et = rd16(b + 12);
    for (int v = 0; (et == 0x8100 || et == 0x88a8) && v < 2; v++) {
        if (n < p + 4) return 0;
        et = rd16(b + p + 2); p += 4;
    }
    if (et == ETH_P_IP) {
        size_t ihl;
        uint16_t total, frag;
        if (n < p + 20 || (b[p] >> 4) != 4) return 0;
        ihl = (size_t)(b[p] & 15) * 4;
        if (ihl < 20 || n < p + ihl || b[p + 9] != IPPROTO_UDP) return 0;
        frag = rd16(b + p + 6);
        if (frag & 0x3fff) return 0;
        total = rd16(b + p + 2);
        if (total < ihl + 8 || n < p + total) return 0;
        if (!inet_ntop(AF_INET, b + p + 16, client, sizeof(client))) return 0;
        udp = p + ihl; ip_end = p + total;
    } else if (et == ETH_P_IPV6) {
        uint8_t nh;
        if (n < p + 40 || (b[p] >> 4) != 6) return 0;
        if (!inet_ntop(AF_INET6, b + p + 24, client, sizeof(client))) return 0;
        nh = b[p + 6]; udp = p + 40; ip_end = udp + rd16(b + p + 4);
        if (ip_end > n) return 0;
        for (int k = 0; k < 8 && nh != IPPROTO_UDP; k++) {
            size_t z;
            if (nh == IPPROTO_ICMPV6) {
                v6_control(b+6,b+p,b+udp,ip_end-udp,now);
                return 0;
            }
            if (nh == 44) return 0;
            if (nh == 0 || nh == 43 || nh == 60) { if (udp + 2 > ip_end) return 0; z = ((size_t)b[udp + 1] + 1) * 8; }
            else if (nh == 51) { if (udp + 2 > ip_end) return 0; z = ((size_t)b[udp + 1] + 2) * 4; }
            else return 0;
            nh = b[udp]; udp += z;
            if (udp > ip_end) return 0;
        }
        if (nh != IPPROTO_UDP) return 0;
    } else return 0;
    if (udp + 8 > ip_end) return 0;
    if (rd16(b + udp) != 53 && rd16(b + udp) != 5300) return 0;
    {
        uint16_t ulen = rd16(b + udp + 4);
        if (ulen < 20 || udp + ulen > ip_end) return 0;
        return parse_dns(b + udp + 8, ulen - 8, client, mac, cache, now);
    }
}

static void cache_load(struct cache *c, const char *path, uint64_t now) {
    FILE *f = fopen(path, "r");
    char line[1024], ip[INET6_ADDRSTRLEN], host[DNS_NAME_LEN], client[INET6_ADDRSTRLEN], mac[18];
    unsigned long long expires;
    if (!f) return;
    while (fgets(line, sizeof(line), f)) {
        int fields;
        if (line[0] == '#') continue;
        mac[0] = '\0';
        /* Legacy four-field maps have no final '|' after the client IP. */
        fields = sscanf(line, "%45[^|]|%255[^|]|%llu|%45[^|\r\n]|%17[^\r\n]", ip, host, &expires, client, mac);
        if (fields < 4) continue;
        if (fields < 5) snprintf(mac, sizeof(mac), "-");
        if (expires > now && expires - now <= MAX_TTL_SECONDS) {
            struct entry *e = calloc(1, sizeof(*e));
            if (!e) break;
            snprintf(e->ip, sizeof(e->ip), "%s", ip);
            snprintf(e->hostname, sizeof(e->hostname), "%s", host);
            snprintf(e->client, sizeof(e->client), "%s", client);
            snprintf(e->mac, sizeof(e->mac), "%s", mac);
            e->expires = (uint64_t)expires; e->next = c->head; c->head = e; c->count++;
            if (c->count >= CACHE_MAX) break;
        }
    }
    fclose(f);
}

static int cache_flush(struct cache *c, const char *path, uint64_t now) {
    char tmp[1024];
    FILE *f;
    /* A clean map still needs recreating if tmpfs was cleared. */
    if (!c->dirty && access(path, F_OK) == 0) return 0;
    if (snprintf(tmp, sizeof(tmp), "%s.tmp.%ld", path, (long)getpid()) >= (int)sizeof(tmp)) return -1;
    f = fopen(tmp, "w");
    if (!f) return -1;
    if (chmod(tmp, 0600) != 0) { fclose(f); unlink(tmp); return -1; }
    fprintf(f, "# Nightfall DNS Observer map v2: IP|hostname|expires_epoch|client_ip|client_mac\n");
    for (struct entry *e = c->head; e; e = e->next) {
        if (e->expires > now) fprintf(f, "%s|%s|%llu|%s|%s\n", e->ip, e->hostname, (unsigned long long)e->expires, e->client, e->mac);
    }
    {
        int failed = ferror(f);
        if (fflush(f) != 0) failed = 1;
        if (!failed && fsync(fileno(f)) != 0) failed = 1;
        if (fclose(f) != 0) failed = 1;
        if (failed) { unlink(tmp); return -1; }
    }
    if (rename(tmp, path) != 0) { unlink(tmp); return -1; }
    c->dirty = 0;
    return 0;
}

static int __attribute__((unused)) ensure_parent_dir(const char *path) {
    char parent[1024];
    char *slash;
    if (strlen(path) >= sizeof(parent)) return -1;
    strcpy(parent, path);
    slash = strrchr(parent, '/');
    if (!slash || slash == parent) return 0;
    *slash = '\0';
    if (mkdir(parent, 0755) == 0 || errno == EEXIST) return 0;
    return -1;
}

/* Coarse kernel filter keeps IPv4/IPv6 and VLAN frames; DNS parsing remains in userspace. */
static int __attribute__((unused)) attach_l2_filter(int fd) {
    struct sock_filter code[] = {
        BPF_STMT(BPF_LD | BPF_H | BPF_ABS, 12),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, ETH_P_IP, 3, 0),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, ETH_P_IPV6, 2, 0),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, 0x8100, 1, 0),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, 0x88a8, 0, 1),
        BPF_STMT(BPF_RET | BPF_K, 0xffffffff),
        BPF_STMT(BPF_RET | BPF_K, 0)
    };
    struct sock_fprog prog = { (unsigned short)(sizeof(code) / sizeof(code[0])), code };
    return setsockopt(fd, SOL_SOCKET, SO_ATTACH_FILTER, &prog, sizeof(prog));
}

static void __attribute__((unused)) on_signal(int sig) { (void)sig; stopping = 1; }

#ifdef DNS_OBSERVER_TEST
static int test_cache(void) {
    struct cache c = {0};
    cache_add(&c, "1.2.3.4", "a.example", "192.0.2.10", "02:00:00:00:00:10", 30, 1000);
    cache_add(&c, "1.2.3.4", "a.example", "192.0.2.10", "02:00:00:00:00:10", 60, 1001);
    cache_add(&c, "1.2.3.4", "b.example", "192.0.2.10", "02:00:00:00:00:10", 20, 1001);
    cache_add(&c, "1.2.3.4", "a.example", "192.0.2.11", "02:00:00:00:00:11", 20, 1001);
    if (c.count != 3) return 1;
    uint64_t last = 0;
    if (!prune_once(&c, 1022, &last)) return 1;
    for (unsigned i = 0; i < 100; ++i) if (prune_once(&c, 1022, &last)) return 1;
    if (c.count != 1) return 1;
    cache_prune(&c, 1062);
    if (c.count != 0) return 1;
    return 0;
}
static int test_v6_pair(void) {
    uint8_t frame[90]={0}, *ip=frame+14, *m=ip+48;
    struct cache c={0};
    frame[6]=2; frame[11]=9; frame[12]=0x86; frame[13]=0xdd;
    ip[0]=0x60; ip[5]=36; ip[6]=0; ip[7]=1; ip[40]=58;
    inet_pton(AF_INET6,"fe80::11:22ff:fe33:4455",ip+8);
    inet_pton(AF_INET6,"ff02::16",ip+24);
    m[0]=143; m[7]=1; m[8]=4;
    inet_pton(AF_INET6,"ff02::1:ff34:5678",m+12);
    parse_frame(frame,sizeof(frame)-1,&c,1000);
    if (events[0].join) return 1;
    parse_frame(frame,sizeof(frame),&c,1000);
    if (!events[0].join || events[0].dad) return 1;
    memset(ip+8,0,16); ip[5]=24; ip[6]=58; ip[7]=255;
    inet_pton(AF_INET6,"ff02::1:ff34:5678",ip+24);
    memset(ip+40,0,24); ip[40]=135;
    inet_pton(AF_INET6,"fd12::ab34:5678",ip+48);
    parse_frame(frame,78,&c,1001);
    if (events[0].until!=1001+V6_LIFE || events[0].conflict || c.count) return 1;
    char path[128], out[140], line[200];
    snprintf(path,sizeof(path),"/tmp/nf-v6-%ld",(long)getpid());
    snprintf(out,sizeof(out),"%s.v6",path);
    if (v6_flush(path,1002)) return 1;
    FILE *f=fopen(out,"r");
    if (!f) return 1;
    int ok=fgets(line,sizeof(line),f) && !strcmp(line,"fd12::ab34:5678|fe80::11:22ff:fe33:4455|02:00:00:00:00:09|22601\n");
    fclose(f); unlink(out);
    ip[60]^=1; /* different address with identical low 24 bits */
    parse_frame(frame,78,&c,1003);
    return !ok || !events[0].conflict;
}
int main(void) {
    if (test_v6_pair()) { fprintf(stderr,"FAIL: IPv6 DAD/MLD pairing\n"); return 1; }
    static const uint8_t youtube_a[] = {
      0x12,0x34,0x81,0x80,0,1,0,2,0,0,0,0,
      3,'w','w','w',7,'y','o','u','t','u','b','e',3,'c','o','m',0,0,1,0,1,
      0xc0,0x0c,0,1,0,1,0,0,1,0x2c,0,4,142,251,154,4,
      0xc0,0x0c,0,1,0,1,0,0,1,0x2c,0,4,142,251,155,4
    };
    static const uint8_t googlevideo_cname[] = {
      0x49,0x00,0x81,0x80,0x00,0x01,0x00,0x02,0x00,0x00,0x00,0x00,
      0x12,0x72,0x72,0x33,0x2d,0x2d,0x2d,0x73,0x6e,0x2d,0x75,0x31,0x35,0x68,0x6e,0x35,0x2d,0x35,0x61,
      0x0b,0x67,0x6f,0x6f,0x67,0x6c,0x65,0x76,0x69,0x64,0x65,0x6f,0x03,0x63,0x6f,0x6d,0x00,0x00,0x01,0x00,0x01,
      0xc0,0x0c,0x00,0x05,0x00,0x01,0x00,0x00,0x01,0x2c,0x00,0x22,
      0x03,0x72,0x72,0x33,0x0c,0x73,0x6e,0x2d,0x75,0x31,0x35,0x68,0x6e,0x35,0x2d,0x35,0x61,
      0x0b,0x67,0x6f,0x6f,0x67,0x6c,0x65,0x76,0x69,0x64,0x65,0x6f,0x03,0x63,0x6f,0x6d,0x00,
      0xc0,0x40,0x00,0x01,0x00,0x01,0x00,0x00,0x01,0x2c,0x00,0x04,0x4a,0x7d,0x08,0x63
    };
    struct cache c = {0}, frame_cache = {0};
    struct rr chain[3] = {0};
    uint32_t chain_ttl = 0;
    uint8_t bad_name[] = { 8,'b','a','d','|','h','o','s','t',0 };
    uint8_t frame[2048];
    {
        size_t off = 0;
        char decoded[DNS_NAME_LEN];
        if (dns_name(bad_name, sizeof(bad_name), &off, decoded) == 0) {
            fprintf(stderr, "FAIL: hostname delimiter accepted by DNS name parser\\n"); return 1;
        }
        snprintf(chain[0].owner, sizeof(chain[0].owner), "www.youtube.com");
        snprintf(chain[0].target, sizeof(chain[0].target), "r1.googlevideo.com");
        chain[0].type = 5; chain[0].ttl = 120;
        snprintf(chain[1].owner, sizeof(chain[1].owner), "r1.googlevideo.com");
        snprintf(chain[1].target, sizeof(chain[1].target), "r2.googlevideo.com");
        chain[1].type = 5; chain[1].ttl = 90;
        snprintf(chain[2].owner, sizeof(chain[2].owner), "r2.googlevideo.com");
        chain[2].type = 1; chain[2].ttl = 60; chain[2].alen = 4;
        if (!answer_chain_ttl(chain, 3, "www.youtube.com", "r2.googlevideo.com", 60, &chain_ttl) || chain_ttl != 60 ||
            answer_chain_ttl(chain, 3, "www.youtube.com", "unrelated.example", 60, &chain_ttl)) {
            fprintf(stderr, "FAIL: CNAME chain linkage/TTL or unrelated RR filtering\\n"); return 1;
        }
        chain[0].ttl = 0;
        if (answer_chain_ttl(chain, 3, "www.youtube.com", "r2.googlevideo.com", 60, &chain_ttl)) {
            fprintf(stderr, "FAIL: zero-TTL CNAME accepted\\n"); return 1;
        }
    }
    size_t flen = 14 + 40 + 8 + sizeof(youtube_a), u = 54;
    memset(frame, 0, sizeof(frame));
    frame[0] = 0x04; frame[1] = 0x7c; frame[2] = 0x16; frame[3] = 0x17; frame[4] = 0xab; frame[5] = 0xea;
    frame[6] = 0x02; frame[12] = 0x86; frame[13] = 0xdd;
    frame[14] = 0x60; frame[18] = (uint8_t)((8 + sizeof(youtube_a)) >> 8); frame[19] = (uint8_t)(8 + sizeof(youtube_a));
    frame[20] = IPPROTO_UDP; frame[21] = 64;
    inet_pton(AF_INET6, "fd61:bde8:2d8d::1", frame + 22);
    inet_pton(AF_INET6, "fd61:bde8:2d8d::805", frame + 38);
    frame[u] = 0; frame[u + 1] = 53; frame[u + 2] = 0xc3; frame[u + 3] = 0x55;
    frame[u + 4] = (uint8_t)((8 + sizeof(youtube_a)) >> 8); frame[u + 5] = (uint8_t)(8 + sizeof(youtube_a));
    memcpy(frame + u + 8, youtube_a, sizeof(youtube_a));
    if (parse_frame(frame, flen, &frame_cache, 1000) != 2 || frame_cache.count != 2 ||
        strcmp(frame_cache.head->client, "fd61:bde8:2d8d::805") || strcmp(frame_cache.head->mac, "04:7c:16:17:ab:ea")) {
        fprintf(stderr, "FAIL: Ethernet/IPv6 client IP/MAC extraction\n"); return 1;
    }
    if (parse_dns(youtube_a, sizeof(youtube_a), "fd61::client", "02:00:00:00:00:05", &c, 1000) != 2) return 1;
    if (parse_dns(googlevideo_cname, sizeof(googlevideo_cname), "fd61::client", "02:00:00:00:00:05", &c, 1000) != 1) return 1;
    if (parse_dns(youtube_a, sizeof(youtube_a), "fd61::client", "02:00:00:00:00:05", &c, 1005) != 2 || c.count != 3) return 1;
    if (c.count != 3 || test_cache()) { fprintf(stderr, "FAIL: cache dedupe/shared-IP/expiry tests\n"); return 1; }
    {
        char path[] = "/tmp/nightfall-dns-observer-test-XXXXXX";
        int tmpfd = mkstemp(path);
        struct cache loaded = {0};
        if (tmpfd < 0) return 1;
        FILE *legacy = fdopen(tmpfd, "w");
        if (!legacy) return 1;
        if (fputs("192.0.2.1|legacy.example|1090|192.0.2.9\r\n", legacy) < 0 || fclose(legacy)) return 1;
        cache_load(&loaded, path, 1005);
        if (loaded.count != 1 || strcmp(loaded.head->client, "192.0.2.9") ||
            strcmp(loaded.head->mac, "-")) return 1;
        cache_prune(&loaded, 1090);
        if (loaded.count || !loaded.dirty) return 1;
        if (cache_flush(&c, path, 1005) != 0) return 1;
        struct stat before, after;
        if (c.dirty || stat(path, &before) || cache_flush(&c, path, 1006) ||
            stat(path, &after) || before.st_ino != after.st_ino) return 1;
        if (unlink(path) || cache_flush(&c, path, 1006)) return 1;
        cache_load(&loaded, path, 1005);
        unlink(path);
        if (loaded.count != c.count || !loaded.head || strcmp(loaded.head->mac, "02:00:00:00:00:05")) {
            fprintf(stderr, "FAIL: atomic map persistence/restore\n"); return 1;
        }
        while (loaded.head) { struct entry *e = loaded.head; loaded.head = e->next; free(e); }
    }
    for (struct entry *e = c.head; e; e = e->next) printf("%s|%s|%llu|%s|%s\n", e->ip, e->hostname, (unsigned long long)e->expires, e->client, e->mac);
    puts("DNS Observer parser/cache tests: all passed.");
    while (c.head) { struct entry *e = c.head; c.head = e->next; free(e); }
    while (frame_cache.head) { struct entry *e = frame_cache.head; frame_cache.head = e->next; free(e); }
    return 0;
}
#else
int main(int argc, char **argv) {
    const char *iface, *map_path;
    unsigned ifindex;
    int fd;
    struct sockaddr_ll sa;
    struct cache cache = {0};
    uint8_t buf[65536];
    uint64_t last_flush, last_prune, now;
    if (argc < 2 || argc > 3) {
        fprintf(stderr, "Usage: %s <interface> [map-path]\nDefault map: /tmp/nightfall/dns-observer.map\n", argv[0]);
        return 2;
    }
    iface = argv[1]; map_path = argc == 3 ? argv[2] : "/tmp/nightfall/dns-observer.map";
    ifindex = if_nametoindex(iface);
    if (!ifindex) { fprintf(stderr, "Unknown interface: %s\n", iface); return 1; }
    signal(SIGINT, on_signal); signal(SIGTERM, on_signal);
    if (ensure_parent_dir(map_path) != 0) { perror("create map directory"); return 1; }
    now = (uint64_t)time(NULL); cache_load(&cache, map_path, now); cache_prune(&cache, now);
    cache.dirty = 1; /* Publish normalized rows once after loading older maps. */
    fd = socket(AF_PACKET, SOCK_RAW, htons(ETH_P_ALL));
    if (fd < 0) { perror("socket(AF_PACKET)"); return 1; }
    {
        int rcvbuf = 1024 * 1024;
        (void)setsockopt(fd, SOL_SOCKET, SO_RCVBUF, &rcvbuf, sizeof(rcvbuf));
    }
    if (attach_l2_filter(fd) != 0) { perror("SO_ATTACH_FILTER"); close(fd); return 1; }
    memset(&sa, 0, sizeof(sa)); sa.sll_family = AF_PACKET; sa.sll_protocol = htons(ETH_P_ALL); sa.sll_ifindex = (int)ifindex;
    if (bind(fd, (struct sockaddr *)&sa, sizeof(sa)) < 0) { perror("bind"); close(fd); return 1; }
    printf("Nightfall DNS Observer: passive capture on %s; all bridge clients; map=%s\n", iface, map_path);
    puts("Map format: IP|hostname|expires_epoch|client_ip|client_mac; UDP DNS only (53/5300).");
    fflush(stdout); /* procd reads stdout through a pipe. */
    v6_dirty = 1; /* do not inherit bindings from a previous interface */
    if (v6_flush(map_path,now)) perror("IPv6 map");
    last_flush = last_prune = now;
    while (!stopping) {
        struct pollfd pfd; int pr;
        pfd.fd = fd; pfd.events = POLLIN; pfd.revents = 0;
        pr = poll(&pfd, 1, 1000);
        now = (uint64_t)time(NULL);
        if (pr > 0 && (pfd.revents & POLLIN)) {
            ssize_t n = recv(fd, buf, sizeof(buf), 0);
            if (n > 0) {
                int got;
                packets_seen++;
                got = parse_frame(buf, (size_t)n, &cache, now);
                if (got > 0) dns_responses++;
            } else if (n < 0 && errno != EINTR) perror("recv");
        } else if (pr < 0 && errno != EINTR) { perror("poll"); break; }
        (void)prune_once(&cache, now, &last_prune);
        if (now < last_flush) last_flush = now;
        if (now >= last_flush + DEFAULT_FLUSH_SECONDS) {
            if (cache_flush(&cache, map_path, now) != 0) perror("cache flush");
            if (v6_flush(map_path,now)) perror("IPv6 map");
            last_flush = now;
        }
    }
    now = (uint64_t)time(NULL); cache_prune(&cache, now);
    if (cache_flush(&cache, map_path, now) != 0) perror("final cache flush");
    printf("Observer stopped: packets=%llu dns_responses=%llu active_records=%lu added=%llu refreshed=%llu evicted=%llu\n",
        (unsigned long long)packets_seen, (unsigned long long)dns_responses, (unsigned long)cache.count,
        (unsigned long long)records_added, (unsigned long long)records_refreshed,
        (unsigned long long)cache_evictions);
    close(fd);
    while (cache.head) { struct entry *e = cache.head; cache.head = e->next; free(e); }
    return 0;
}
#endif
