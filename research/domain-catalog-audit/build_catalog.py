#!/usr/bin/env python3
"""Nightfall research-only domain source flattener. Python stdlib only."""
import argparse,csv,hashlib,json,subprocess,tempfile
from pathlib import Path
REPOS={"v2fly-domain-list-community":("https://github.com/v2fly/domain-list-community.git","master"),"ru-routing-dat":("https://github.com/GrimbirdUsers/ru-routing-dat.git","main")}
def parse(line,rid):
 raw=line.rstrip(); s=raw.split("#",1)[0].strip()
 if not s:return None
 if s.startswith("include:"):
  t,a,_=tokens(s[8:]);return {"kind":"include","target":t,"filters":a}
 core,attrs,aff=tokens(s); typ="domain"
 for p in ("domain:","full:","regexp:","keyword:"):
  if core.startswith(p):typ=p[:-1];core=core[len(p):];break
 else:
  if rid!="v2fly-domain-list-community":typ="untyped"
 return {"kind":"rule","rule_type":typ,"value":core,"attributes":attrs,"affiliations":aff,"raw":raw} if core else None
def tokens(s):
 c=[];a=[];f=[]
 for x in s.split():
  if x.startswith("@"):a.append(x[1:])
  elif x.startswith("&"):f.append(x[1:])
  else:c.append(x)
 return " ".join(c),sorted(set(a)),sorted(set(f))
def allowed(attrs,filters):
 a=set(attrs)
 return all((x[1:] not in a) if x.startswith("-") else (x in a) for x in filters)
def expand(repo,rid,root):
 rows=[];missing=[];stack=[];base=repo/("data" if rid.startswith("v2fly") else "data-geosite")
 def walk(name,chain,filters):
  if name in stack:raise RuntimeError("include cycle: "+" -> ".join(stack+[name]))
  p=base/name
  if not p.is_file():missing.append({"path":str(p.relative_to(repo)),"chain":chain+[name]});return
  stack.append(name)
  for n,line in enumerate(p.read_text(encoding="utf-8").splitlines(),1):
   x=parse(line,rid)
   if not x:continue
   if x["kind"]=="include":walk(x["target"],chain+[name],filters+x["filters"])
   elif allowed(x["attributes"],filters):rows.append({**x,"source_id":rid,"source_path":str(p.relative_to(repo)),"line":n,"include_chain":chain+[name],"include_filters":filters[:]})
  stack.pop()
 walk(root,[],[]);return rows,missing
def main():
 ap=argparse.ArgumentParser();ap.add_argument("--sources",type=Path,required=True);ap.add_argument("--out",type=Path,required=True);a=ap.parse_args()
 src=json.loads(a.sources.read_text());work=Path(tempfile.mkdtemp());repos={};commits={}
 for rid,(url,ref) in REPOS.items():
  p=work/rid;subprocess.run(["git","clone","--depth","1","--branch",ref,url,str(p)],check=True,stdout=subprocess.DEVNULL);repos[rid]=p;commits[rid]=subprocess.check_output(["git","-C",str(p),"rev-parse","HEAD"],text=True).strip()
 grouped={}
 for app in src["applications"]:grouped.setdefault((app["source"]["id"],app["source"]["path"]),[]).append(app["app_id"])
 rows=[];missing=[]
 for (rid,path),apps in sorted(grouped.items()):
  root=path.removeprefix("data/").removeprefix("data-geosite/")
  rr,mm=expand(repos[rid],rid,root);missing += [{"source_id":rid,"root":path,**x} for x in mm]
  for x in rr:
   x["candidate_app_ids"]=apps;x["source_scope_ambiguous"]=len(apps)>1
   v=x["value"].lower();attrs=x["attributes"]
   x["review_class"]="tracking_telemetry_review" if any(k in v for k in ("analytics","adservice","doubleclick","telemetry","sentry","metrica")) or "ads" in attrs else "cdn_infrastructure_review" if any(k in v for k in ("cdn","cloudfront","akamai","fastly","cloudflare","ngenix","azureedge","imgix")) else "manual_semantics_review" if x["rule_type"] in ("regexp","keyword","untyped") else "app_domain_candidate_unverified"
   rows.append(x)
 idx={}
 for i,x in enumerate(rows):idx.setdefault((x["rule_type"],x["value"].lower(),tuple(x["attributes"])),[]).append(i)
 for ids in idx.values():
  for i in ids:rows[i]["exact_overlap_count"]=len(ids)
 a.out.mkdir(parents=True,exist_ok=True)
 files={"expanded.json":json.dumps({"source_commits":commits,"rules":rows},ensure_ascii=False,indent=2)+"\n","missing-includes.json":json.dumps(missing,ensure_ascii=False,indent=2)+"\n"}
 with (a.out/"expanded.csv").open("w",encoding="utf-8-sig",newline="") as f:
  w=csv.DictWriter(f,fieldnames=["source_id","source_path","line","rule_type","value","attributes","affiliations","include_filters","include_chain","candidate_app_ids","source_scope_ambiguous","review_class","exact_overlap_count","raw"]);w.writeheader()
  for x in rows:w.writerow({k:json.dumps(x.get(k),ensure_ascii=False) if isinstance(x.get(k),(list,dict)) else x.get(k) for k in w.fieldnames})
 summary={"source_commits":commits,"candidate_applications":len(src["applications"]),"root_sources":len(grouped),"rule_occurrences":len(rows),"unique_exact_rules":len(idx),"overlap_keys":sum(len(v)>1 for v in idx.values()),"missing_includes":len(missing),"review_classes":{k:sum(x["review_class"]==k for x in rows) for k in sorted(set(x["review_class"] for x in rows))}}
 files["summary.json"]=json.dumps(summary,ensure_ascii=False,indent=2)+"\n"
 for name,content in files.items():(a.out/name).write_text(content,encoding="utf-8")
 print(json.dumps(summary,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
