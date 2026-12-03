import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))
import clemson


class BridgeTests(unittest.TestCase):
    def test_missing_key(self):
        with patch.dict(clemson.os.environ, {}, clear=True), patch.object(clemson.os, "name", "posix"):
            with self.assertRaisesRegex(ValueError, "credential.*missing"):
                clemson.ask("test", {})

    def test_unresolved_zip(self):
        with patch.object(clemson, "urlopen", side_effect=HTTPError("", 404, "", {}, None)):
            with self.assertRaisesRegex(ValueError, "not found"):
                clemson.location("00000")

    def test_no_invented_region_on_outage(self):
        with patch.object(clemson, "urlopen", side_effect=OSError), patch.object(clemson, "record", return_value=None):
            with self.assertRaisesRegex(ValueError, "lookup is unavailable"):
                clemson.location("00001")


if __name__ == "__main__":
    unittest.main()

