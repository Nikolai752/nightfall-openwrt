#!/usr/bin/env python3
"""Apply conservative, human-reviewed hostname classifications to flattened rules."""
import argparse,csv,fnmatch,json
from collections import Counter
from pathlib import Path
def matches(host,pattern):
 h=host.lower().rstrip(".");p=pattern.lower().rstrip(".")
 if "*" in p:return fnmatch.fnmatchcase(h,p)
 return h==p or h.endswith("."+p)
def choose(host,rules):
 found=[]
 for r in rules:
  for p in r["match"]:
   if matches(host,p):
    score=(len(p.replace("*","")), "*" not in p, r["class"] in ("ads_telemetry","separate_product"))
    found.append((score,r,p))
 if not found:return None
 found.sort(key=lambda x:x[0],reverse=True)
 top=found[0]
 # Equal-specificity disagreement is intentionally unresolved.
 ties=[x for x in found if x[0]==top[0] and x[1]["class"]!=top[1]["class"]]
 if ties:return {"class":"ambiguous","app":"Unresolved","confidence":"low","rule_id":"classification-conflict","matched_pattern":top[2],"reason":"Conflicting manual classifications at equal specificity."}
 return {**top[1],"matched_pattern":top[2]}
def main():
 ap=argparse.ArgumentParser();ap.add_argument("--expanded",type=Path,required=True);ap.add_argument("--manual",type=Path,required=True);ap.add_argument("--out",type=Path,required=True);a=ap.parse_args()
 data=json.loads(a.expanded.read_text(encoding="utf-8"));manual=json.loads(a.manual.read_text(encoding="utf-8"));rows=[]
 for x in data["rules"]:
  if x["rule_type"] not in ("domain","full"):continue
  hit=choose(x["value"],manual["rules"])
  rows.append({"value":x["value"],"rule_type":x["rule_type"],"manual_class":hit["class"] if hit else "unreviewed","review_app":hit["app"] if hit else "Unassigned","confidence":hit["confidence"] if hit else "none","manual_rule_id":hit["id"] if hit else "","matched_pattern":hit["matched_pattern"] if hit else "","source_id":x["source_id"],"source_path":x["source_path"],"source_line":x["line"],"include_chain":x["include_chain"],"candidate_app_ids":x["candidate_app_ids"],"source_scope_ambiguous":x["source_scope_ambiguous"],"attributes":x["attributes"],"review_class_heuristic":x["review_class"],"reason":hit["reason"] if hit else "No manual ownership decision yet."})
 a.out.parent.mkdir(parents=True,exist_ok=True)
 fields=list(rows[0]) if rows else ["value"]
 with a.out.open("w",encoding="utf-8-sig",newline="") as f:
  w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
  for x in rows:w.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else v for k,v in x.items()})
 counts=Counter(x["manual_class"] for x in rows)
 summary={"rule_occurrences_reviewed":len(rows),"manual_class_counts":dict(sorted(counts.items())),"high_confidence_occurrences":sum(x["confidence"]=="high" for x in rows),"unreviewed_occurrences":counts["unreviewed"],"note":"Occurrences are not unique hostnames. Manual labels are research annotations, not runtime rules."}
 (a.out.with_suffix(".summary.json")).write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps(summary,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
