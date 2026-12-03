"""Brand-independent regional supplier discovery from Overture Maps Places."""
import json
import math
import re
from concurrent.futures import ThreadPoolExecutor
from time import time
from urllib.parse import urlsplit
from urllib.request import urlopen

from clemson import record

CATALOG = "https://stac.overturemaps.org/"
DAY = 86400


def document(url):
    with urlopen(url, timeout=12) as response:
        return json.load(response)


def shard(link):
    item = document(link)
    return item["bbox"], item["assets"]["aws"]["href"]


def manifest():
    key = "overture-supplier-manifest-v1"
    cached = record(key)
    if cached and time() - cached["time"] < DAY:
        return cached
    try:
        release = document(CATALOG + "catalog.json")["latest"]
        if not re.fullmatch(r"\d{4}-\d\d-\d\d\.\d+", release):
            raise ValueError("Unexpected release identifier")
        collection = document(f"{CATALOG}{release}/places/place/collection.json")
        links = [l["href"] for l in collection["links"] if l["rel"]=="item" and l["href"].startswith(CATALOG)]
        with ThreadPoolExecutor(max_workers=6) as pool:
            files = list(pool.map(shard,links))
        if not files:
            raise ValueError("Empty place manifest")
        value = dict(time=time(), release=release, files=files)
        record(key, value)
        return value
    except (OSError, ValueError, KeyError):
        if cached and time()-cached["time"] < 7*DAY:
            return cached
        raise


def rows(zipcode, origin, mode):
    import duckdb
    index = manifest()
    key = f"supplier-places-v1:{index['release']}:{zipcode}:{mode}"
    cached = record(key)
    if cached is not None:
        for r in cached:
            if "/#" in r["source"]:
                ident=r["source"].split("#")[-1]
                r["source"]="https://explore.overturemaps.org/?mode=inspect&feature=places.place."+ident+"#16/"+str(r["lat"])+"/"+str(r["lon"])
        return cached
    lat, lon = origin
    dy = 76/68.9
    dx = dy / math.cos(math.radians(abs(lat)+dy))
    files = [url for (west,south,east,north),url in index["files"]
             if west<=lon+dx and east>=lon-dx and south<=lat+dy and north>=lat-dy]
    if not files:
        return []
    # Screen for a supplier business function rather than unrelated contractors,
    # recycling yards, decorative metalwork, or retail hardware stores.
    concrete = r"ready[ -]?(mix|mixed)|redi[ -]?mix|readi[ -]?mix|concrete (supply|batch|plant|producer|materials)|concrete_manufactur"
    metals = r"(steel|metals?|alumin(i)?um|stainless)[ &,_-]{1,5}(supply|supplie|distribut|wholesal|service cent|sales|warehouse|supermarket)|steel_distributor|metal_supplier|metals? service center"
    pattern = metals if mode=="metals" else concrete
    with duckdb.connect(config={"threads":"4","memory_limit":"512MB"}) as db:
        db.execute("LOAD httpfs")
        db.execute("SET http_timeout=15")
        records = db.execute("""
          SELECT id,names.primary,bbox.xmin,bbox.ymin,addresses[1].locality,
                 addresses[1].region,phones,websites,taxonomy.primary
          FROM read_parquet(?) WHERE bbox.xmin BETWEEN ? AND ? AND bbox.ymin BETWEEN ? AND ?
            AND addresses[1].country='US' AND addresses[1].locality IS NOT NULL
            AND coalesce(operating_status,'open') NOT IN ('permanently_closed','temporarily_closed')
            AND (len(phones)>0 OR len(websites)>0)
            AND regexp_matches(lower(concat_ws(' ', names.primary,taxonomy.primary,basic_category)),?)
          """,[files,lon-dx,lon+dx,lat-dy,lat+dy,pattern]).fetchall()
    result=[]
    for ident,name,x,y,city,state,phones,sites,category in records:
        phone=next((p for p in phones or [] if re.fullmatch(r"(?:1)?\d{10}",re.sub(r"\D","",p))),None)
        site=next((s for s in sites or [] if urlsplit(s).scheme in ("http","https") and urlsplit(s).hostname and not urlsplit(s).username),None)
        if not state or not name or not (phone or site):
            continue
        label="Ready-mix concrete" if mode=="concrete" else ("Aluminum supplier" if "alum" in name.lower() else "Metal supplier")
        result.append(dict(name=name,lat=y,lon=x,city=city,state=state,phone=phone,website=site,
                           categories=[label],source=f"https://explore.overturemaps.org/?mode=inspect&feature=places.place.{ident}#16/{y}/{x}"))
    record(key,result)
    return result


