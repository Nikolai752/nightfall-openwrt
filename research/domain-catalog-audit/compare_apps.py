#!/usr/bin/env python3
"""Compare expanded candidate rules against Nightfall apps.list semantics."""
import argparse,csv,json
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
 v=r["value"].lower().rstrip("."); exact=known.get(v,[])
 parents=[]
 if not exact and r["rule_type"]=="domain":
  for d,names in known.items():
   if v.endswith("."+d):parents.extend(names)
 status="exact" if exact else "covered_by_parent_suffix" if parents else "new_candidate"
 rows.append({"value":v,"rule_type":r["rule_type"],"status":status,"existing_apps":sorted(set(exact+parents)),"candidate_apps":r["candidate_app_ids"],"source_id":r["source_id"],"source_path":r["source_path"],"attributes":r["attributes"],"review_class":r["review_class"]})
a.out.parent.mkdir(parents=True,exist_ok=True)
with a.out.open("w",encoding="utf-8-sig",newline="") as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]) if rows else ["value","status"]);w.writeheader()
 for x in rows:w.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else v for k,v in x.items()})
print(json.dumps({"compared_rules":len(rows),"exact":sum(x["status"]=="exact" for x in rows),"covered_by_parent_suffix":sum(x["status"]=="covered_by_parent_suffix" for x in rows),"new_candidates":sum(x["status"]=="new_candidate" for x in rows)},ensure_ascii=False,indent=2))
