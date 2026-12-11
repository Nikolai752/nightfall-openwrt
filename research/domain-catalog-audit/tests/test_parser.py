import importlib.util,unittest,tempfile
from pathlib import Path
s=importlib.util.spec_from_file_location("c",Path(__file__).parents[1]/"build_catalog.py");m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class T(unittest.TestCase):
 def test_selective_include(self):
  x=m.parse("include:child @cn @-ads","v2fly-domain-list-community");self.assertEqual(x["filters"],["-ads","cn"]);self.assertTrue(m.allowed(["cn"],x["filters"]));self.assertFalse(m.allowed(["cn","ads"],x["filters"]))
 def test_attributes_affiliations(self):
  x=m.parse("domain:example.org @cn &google # c","v2fly-domain-list-community");self.assertEqual(x["attributes"],["cn"]);self.assertEqual(x["affiliations"],["google"])
 def test_untyped_ru_retained(self):self.assertEqual(m.parse("example.org","ru-routing-dat")["rule_type"],"untyped")
 def test_nested_include_chain_and_filters(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);(p/"data").mkdir();(p/"data/a").write_text("include:b @cn\n");(p/"data/b").write_text("include:c\n");(p/"data/c").write_text("domain:x.test @cn\ndomain:y.test @ads\n")
   rows,miss=m.expand(p,"v2fly-domain-list-community","a");self.assertEqual([x["value"] for x in rows],["x.test"]);self.assertEqual(rows[0]["include_chain"],["a","b","c"]);self.assertEqual(miss,[])
 def test_cycle_and_missing(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);(p/"data").mkdir();(p/"data/a").write_text("include:b\n");(p/"data/b").write_text("include:a\n")
   with self.assertRaises(RuntimeError):m.expand(p,"v2fly-domain-list-community","a")
if __name__=="__main__":unittest.main()
