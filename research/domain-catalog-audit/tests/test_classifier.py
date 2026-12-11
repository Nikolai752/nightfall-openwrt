import importlib.util,unittest
from pathlib import Path
s=importlib.util.spec_from_file_location("c",Path(__file__).parents[1]/"classify_review.py");m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class T(unittest.TestCase):
 def test_suffix(self):self.assertTrue(m.matches("r1.googlevideo.com","googlevideo.com"))
 def test_not_false_suffix(self):self.assertFalse(m.matches("notgooglevideo.com","googlevideo.com"))
 def test_wildcard(self):self.assertTrue(m.matches("youtube.ru","youtube.*"))
 def test_specific_ads_wins(self):
  rules=[{"id":"core","app":"VK","match":["vk.com"],"class":"service_domain","confidence":"high","reason":"core"},{"id":"ads","app":"VK ads","match":["analytics.vk.com"],"class":"ads_telemetry","confidence":"high","reason":"ads"}]
  self.assertEqual(m.choose("analytics.vk.com",rules)["class"],"ads_telemetry")
if __name__=="__main__":unittest.main()
