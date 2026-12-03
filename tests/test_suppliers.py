import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"server"))
import suppliers


class DirectoryTests(unittest.TestCase):
    def run_search(self, distances, labels=None):
        labels=labels or []
        rows=[dict(name="Steel "+str(d),city="City",state="SC",lat=0,lon=d/69.0934,
                   categories=["Aluminum" if d==10 else "Metal distributor"],phone="864-555-0100")
              for d in distances]
        with patch.object(suppliers,"center",return_value=[0,0]),patch.object(suppliers,"place_rows",return_value=rows),patch.object(suppliers,"priority",return_value=(labels,None)):
            return suppliers.directory("29631","metals","plate")

    def test_expand_filter_sort_and_contact(self):
        data=self.run_search([74,51,76,15,10])
        self.assertEqual(data["radius"],75)
        self.assertEqual([r["name"] for r in data["rows"]],["Steel 10","Steel 15","Steel 51","Steel 74"])

    def test_keep_inner_circle_and_prefer_material(self):
        data=self.run_search(list(range(1,13))+[60],["Aluminum"])
        self.assertEqual(data["radius"],50)
        self.assertEqual(data["found"],12)
        self.assertEqual(len(data["rows"]),10)
        self.assertTrue(next(r for r in data["rows"] if r["name"]=="Steel 10")["match"])
        self.assertEqual(data["rows"],sorted(data["rows"],key=lambda r:r["distance"]))

    def test_outer_circle_excludes_missing_contacts(self):
        with patch.object(suppliers,"center",return_value=[0,0]),patch.object(suppliers,"place_rows",return_value=[dict(name="Steel Incomplete",lat=0,lon=0)]):
            self.assertEqual(suppliers.directory("29631","metals",None)["rows"],[])


if __name__=="__main__":
    unittest.main()

