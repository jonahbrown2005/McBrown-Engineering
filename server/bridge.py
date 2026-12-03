import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from clemson import ask, location, record

try:
    job = json.load(sys.stdin)
    if job.get('action') == 'suppliers':
        from suppliers import directory
        data = directory(job['zip'], job['mode'], job.get('material'))
    elif "zip" in job:
        data = location(job["zip"])
        record("zip:" + job["zip"], data)
    else:
        data = ask(job["prompt"], job["payload"])
    print(json.dumps({"data": data}))
except Exception as exc:
    print(json.dumps({"error": str(exc)}))



