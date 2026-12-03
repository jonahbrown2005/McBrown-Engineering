"""Regional supplier search and recommendation category matching."""
import json
import math
import re




from urllib.request import Request, urlopen

from clemson import ask, record

from places import rows as place_rows
from supplier_selection import contact, organization, shortlist


def fetch(url):
    req = Request(url, headers={"User-Agent": "McBrown Engineering supplier directory/1.0"})
    with urlopen(req, timeout=15) as response:
        return response.read(12_000_000).decode("utf-8", errors="replace")


def center(zipcode):
    if not re.fullmatch(r"[0-9]{5}",zipcode):
        raise ValueError("Enter a five-digit ZIP code.")
    key="supplier-center:"+zipcode
    cached=record(key)
    if cached:
        return cached
    try:
        place=json.loads(fetch("https://api.zippopotam.us/us/"+zipcode))["places"][0]
        value=[float(place["latitude"]),float(place["longitude"])]
        record(key,value)
        return value
    except (ValueError,KeyError,IndexError,OSError) as exc:
        raise ValueError("Could not resolve the ZIP code for supplier search.") from exc


def miles(origin, row):
    a,b=map(math.radians,origin)
    c,d=map(math.radians,(row["lat"],row["lon"]))
    h=math.sin((c-a)/2)**2+math.cos(a)*math.cos(c)*math.sin((d-b)/2)**2
    return 7917.52*math.asin(math.sqrt(min(1,h)))


def priority(mode, material, labels):
    if not material or not labels:
        return [],None
    key="supplier-priority-v1:"+json.dumps([mode,material,labels])
    cached=record(key)
    if cached is not None:
        return cached,None
    try:
        result=ask("Choose the most relevant supplier categories for this material, considering grade and product form. Return JSON with labels: up to three exact strings from the provided categories. Never supply businesses or contact details.",dict(material=material,categories=labels))
        chosen=result["labels"]
        if not isinstance(chosen,list) or len(chosen)>3 or any(x not in labels for x in chosen):
            raise ValueError()
        record(key,chosen)
        return chosen,None
    except (ValueError,KeyError,TypeError):
        return [],"AI category matching unavailable. Showing material-mode matches by distance."


def directory(zipcode,mode,material):
    if mode not in ("metals","concrete"):
        raise ValueError("Choose a valid material mode.")
    origin=center(zipcode)
    try:
        rows=place_rows(zipcode,origin,mode)
    except ImportError as exc:
        raise ValueError("Install the server directory dependency: python -m pip install duckdb.") from exc
    except Exception as exc:
        raise ValueError("Geographic business data is unavailable. Retry the supplier search.") from exc
    nearby={}
    for source in rows:
        row=contact(source,mode)
        if row is None:
            continue
        distance=miles(origin,row)
        if distance>75:
            continue
        # Co-located records sharing a published contact are usually duplicate listings.
        key=(round(row["lat"],3),round(row["lon"],3),row.get("phone") or row.get("website"))
        nearby.setdefault(key,dict(row,distance=distance))
    local_companies={organization(r) for r in nearby.values() if r["distance"]<=50}
    radius=50 if len(local_companies)>=5 else 75
    candidates=[r for r in nearby.values() if r["distance"]<=radius]
    labels=sorted({c for r in candidates for c in r["categories"]})
    preferred,ai_warning=priority(mode,material,labels)
    for r in candidates:
        r["match"]=bool(set(r["categories"]).intersection(preferred))
    selected=shortlist(candidates)
    return dict(radius=radius,rows=selected,found=len(candidates),warnings=[ai_warning] if ai_warning else [])


