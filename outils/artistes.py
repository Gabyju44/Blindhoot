"""Écrit artistes.json : nom d'artiste -> numéro Apple, à partir de outils/cache.json.
Le créateur de thèmes s'en sert pour demander des répertoires entiers à Apple au lieu de chercher titre par titre."""
import collections
import json
import re
import unicodedata
from pathlib import Path

ICI = Path(__file__).parent


def nu(s):  # la même règle que nu() dans atelier.js
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.category(c).startswith("M"))
    s = s.replace("œ", "oe").replace("&", "et")
    return "".join(c for c in s if unicodedata.category(c)[0] in "LN") or s


vus = collections.defaultdict(collections.Counter)
for liste in json.loads((ICI / "cache.json").read_text("utf-8")).values():
    for x in liste if isinstance(liste, list) else []:
        if isinstance(x, dict) and x.get("artistId") and not re.search(r"karaok|tribute|made famous|various|, | & .* & ", x["artistName"], re.I):
            vus[nu(x["artistName"])][x["artistId"]] += 1
an = {n: c.most_common(1)[0][0] for n, c in sorted(vus.items()) if sum(c.values()) > 1 and len(n) < 40}
(ICI.parent / "artistes.json").write_text(json.dumps(an, ensure_ascii=False, separators=(",", ":")), "utf-8")
print(len(an), "artistes")
