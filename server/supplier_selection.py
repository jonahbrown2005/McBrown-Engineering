"""Relevance and organization diversity for business-directory records."""
import re
from urllib.parse import urlsplit

STOP = {"the","inc","and","of","llc","corp","co","company"}
NON_SUPPLIER = re.compile(
    r"roofing|scrap|recycl|welding supply|ornamental|hvac|contractor association|"
    r"association|corporate office|cement terminal|metal management|metal finish|"
    r"metal spinning|metal stamping|metal works|metalworks|metallurg|sheet metal work|"
    r"steel erector|concrete (repair|cutting|pumping)|equipment rental", re.I)
METAL = re.compile(r"metal|steel|alumin[iu]|stainless|rebar|alloy|iron supply",re.I)
SUPPLY = re.compile(r"suppl|distribut|service cent|warehouse|wholesale|supermarket|sales|ready.?mix|redi.?mix|batch|concrete plant",re.I)


def organization(row):
    name = re.split(r"\s[-—|]\s",row["name"].lower())[0]
    words=[w for w in re.findall(r"[a-z0-9]+",name) if w not in STOP]
    return " ".join(words[:3])


def contact(row,mode):
    name=row["name"]
    if not row.get("phone") or NON_SUPPLIER.search(name+" "+(row.get("website") or "")):
        return None
    if mode=="metals" and not METAL.search(name):
        return None
    row=dict(row)
    if row.get("website"):
        host=(urlsplit(row["website"]).hostname or "").removeprefix("www.")
        stem=re.sub(r"[^a-z0-9]","",host.split(".")[0].lower())
        words=organization(row).split()
        # Avoid newspaper/directory domains that merely share a city or a generic
        # word with the supplier. A phone remains usable without a matching URL.
        normalized="".join(words)
        full_name="".join(re.findall(r"[a-z0-9]+",name.lower()))
        if len(stem)<4 or not (stem in full_name or normalized and normalized in stem) or "..." in row["website"]:
            row["website"]=None
    return row if row.get("phone") or row.get("website") else None


def shortlist(candidates):
    # Prefer names with explicit evidence of material supply and category matches.
    ordered=sorted(candidates,key=lambda r:(not r["match"],not bool(SUPPLY.search(r["name"])),r["distance"],r["name"]))
    selected,overflow,brands=[],[],set()
    for row in ordered:
        brand=organization(row)
        domain=urlsplit(row.get("website") or "").hostname
        aliases={brand}
        if domain:
            aliases.add(domain.removeprefix("www."))
        (overflow if brands & aliases else selected).append(row)
        brands.update(aliases)
    return sorted((selected+overflow)[:10],key=lambda r:(r["distance"],r["name"]))


