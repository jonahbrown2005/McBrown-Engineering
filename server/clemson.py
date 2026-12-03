import json
import os
import re
import sqlite3
from functools import lru_cache
from pathlib import Path
from urllib.request import urlopen
from urllib.error import HTTPError

from openai import OpenAI, APIStatusError, APIConnectionError

ROOT = Path(__file__).resolve().parent
MODEL = "qwen3.8-27b-fp8"
DB = ROOT.parent / 'estimates.sqlite3'

def record(key, value=None):
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY,v TEXT)")
        if value is not None:
            db.execute("INSERT OR REPLACE INTO cache VALUES (?,?)",(key,json.dumps(value)))
        else:
            row = db.execute("SELECT v FROM cache WHERE k=?",(key,)).fetchone()
            return json.loads(row[0]) if row else None


@lru_cache(maxsize=512)
def location(zipcode):
    if not re.fullmatch(r"[0-9]{5}", zipcode):
        raise ValueError("Enter a five-digit US ZIP code.")
    try:
        with urlopen("https://api.zippopotam.us/us/"+zipcode, timeout=10) as r:
            place = json.load(r)["places"][0]
        return place["place name"]+", "+place["state abbreviation"]
    except HTTPError as e:
        if e.code == 404:
            raise ValueError("ZIP code was not found.") from e
    except (OSError, ValueError, KeyError, IndexError):
        pass
    cached = record("zip:"+zipcode)
    if cached:
        return cached
    raise ValueError("Location lookup is unavailable. Retry when the ZIP service is reachable.")


def ask(prompt, payload):
    key = os.getenv("RCD_LLM_API_KEY")
    if not key and os.name == "nt":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as reg:
                key = winreg.QueryValueEx(reg,"RCD_LLM_API_KEY")[0]
        except OSError:
            pass
    if not key:
        raise ValueError("Server credential RCD_LLM_API_KEY is missing.")
    try:
        client = OpenAI(api_key=key, base_url="https://llm.rcd.clemson.edu/v1", timeout=120,max_retries=0)
        reply = client.chat.completions.create(model=MODEL, temperature=.2,
            messages=[{"role":"system","content":prompt+" Return only a JSON object."},
                      {"role":"user","content":json.dumps(payload)}], response_format={"type":"json_object"})
        return json.loads(reply.choices[0].message.content)
    except APIStatusError as e:
        raise ValueError(f"Clemson API returned HTTP {e.status_code}. "+{401:"Check the server credential.",403:"Access denied.",404:"Endpoint or model unavailable.",429:"Rate limit reached."}.get(e.status_code,"Request was unsuccessful.")) from e
    except APIConnectionError as e:
        raise ValueError("Clemson connection failed or timed out.") from e
    except (ValueError,TypeError,IndexError) as e:
        raise ValueError("Clemson returned unreadable estimate or analysis data.") from e




