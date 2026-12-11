#!/usr/bin/env python3
"""Compare expanded candidate rules against Nightfall apps.list semantics."""
import argparse,csv,fnmatch,json
from collections import Counter
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument("--expanded",type=Path,required=True);p.add_argument("--apps-list",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
data=json.loads(a.expanded.read_text(encoding="utf-8")); known={}
for line in a.apps_list.read_text(encoding="utf-8").splitlines():
 if not line.strip() or line.lstrip().startswith("#"):continue
 parts=line.split("|")
 if len(parts)>1:
  for d in parts[1].split():known.setdefault(d.lower(),[]).append(parts[0])
rows=[]
for r in data["rules"]:
 if r["rule_type"] not in ("domain","full"):continue
 v=r["value"].lower().rstrip("."); exact=known.get(v,[]); wildcard=[]
 for d,names in known.items():
  if "*" in d and fnmatch.fnmatchcase(v,d):wildcard.extend(names)
 parents=[]
 if not exact and not wildcard and r["rule_type"]=="domain":
  for d,names in known.items():
   if "*" not in d and v.endswith("."+d):parents.extend(names)
 status="exact" if exact else "covered_by_apps_list_wildcard" if wildcard else "covered_by_parent_suffix" if parents else "new_candidate"
 apps=sorted(set(exact+wildcard+parents))
 rows.append({"value":v,"rule_type":r["rule_type"],"status":status,"existing_apps":apps,"candidate_apps":r["candidate_app_ids"],"source_scope_ambiguous":r["source_scope_ambiguous"],"source_id":r["source_id"],"source_path":r["source_path"],"attributes":r["attributes"],"review_class":r["review_class"]})
a.out.parent.mkdir(parents=True,exist_ok=True)
with a.out.open("w",encoding="utf-8-sig",newline="") as f:
 fields=["value","rule_type","status","existing_apps","candidate_apps","source_scope_ambiguous","source_id","source_path","attributes","review_class"]
 w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
 for x in rows:w.writerow({k:json.dumps(x.get(k),ensure_ascii=False) if isinstance(x.get(k),(list,dict)) else x.get(k) for k in fields})
counts=Counter(x["status"] for x in rows)
unique={(x["rule_type"],x["value"]) for x in rows}
print(json.dumps({"compared_rule_occurrences":len(rows),"unique_type_value_pairs":len(unique),"status_occurrences":dict(counts),"ambiguous_source_occurrences":sum(x["source_scope_ambiguous"] for x in rows),"unique_new_type_value_pairs":len({(x["rule_type"],x["value"]) for x in rows if x["status"]=="new_candidate"})},ensure_ascii=False,indent=2))
