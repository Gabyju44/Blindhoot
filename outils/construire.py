"""Transforme outils/catalogue.txt en chansons.js (extraits de 30 s d'Apple Music).

    py outils/construire.py

Les recherches déjà faites sont gardées dans outils/cache.json : seules les
lignes nouvelles ou modifiées interrogent Apple. Les lignes sans résultat sûr
sont listées à la fin et laissées de côté.
"""
import json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ICI = Path(__file__).parent
CACHE = ICI / "cache.json"
sys.stdout.reconfigure(encoding="utf-8")
# Versions qui ne sont pas l'enregistrement attendu
REJET = re.compile(r"karaok|tribute|made famous|in the style|originally performed|cover|instrumental|lullab|\barr\.|variation|suoneria|extended mix|"
                   r"\blive\b|en concert|remix|\bmix\b|sped up|slowed|8.?bit|workout|ringtone|music box|piano version|"
                   r"\bpiano\b|a cappella|acoustic|acoustique|orchestral version|lofi|lo-fi|reprise|parod|medley|speed up|hommage", re.I)


def norm(s):
    s = unicodedata.normalize("NFD", s.lower().replace("œ", "oe").replace("’", "'"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9' ]", " ", s)).strip()


def nu(s):
    return re.sub(r"[^a-z0-9]", "", norm(s))


def cherche(q):
    url = "https://itunes.apple.com/search?" + urllib.parse.urlencode(
        dict(term=q, country="FR", media="music", entity="song", limit=25))
    for essai in range(8):
        try:
            with urllib.request.urlopen(url, timeout=20) as r:
                res = json.load(r)["results"]
            time.sleep(1)
            return [{k: x.get(k) for k in ("trackId", "trackName", "artistName", "collectionName", "previewUrl",
                                           "artworkUrl100")} for x in res if x.get("previewUrl")]
        except (urllib.error.URLError, TimeoutError, ValueError):
            time.sleep(15 * (essai + 1))
    raise SystemExit("Apple ne répond plus, relance le script plus tard.")


def lire():
    theme = None
    for l in (ICI / "catalogue.txt").read_text("utf-8").splitlines():
        l = l.strip()
        if not l or l.startswith("#"):
            continue
        if m := re.match(r"\[(\w+)\]\s*(.+)", l):
            theme = m.groups()
        else:
            yield theme, l.split("|")


def choisir(res, champs):
    """Le premier résultat qui correspond, en écartant reprises et remix."""
    if len(champs) == 3:
        titre, artiste = nu(re.sub(r"\(.*?\)", "", champs[1])), nu(champs[2])
        base = lambda x: nu(re.split(r"[(\[]| - | feat", x["trackName"])[0])
        ok = lambda x: (base(x) == titre or len(titre) > 13 and base(x).startswith(titre)) and artiste in nu(x["artistName"] + x["trackName"])
        permis = champs[1] + champs[2]
    else:
        dans_titre = [nu(m) for m in champs[3].split(",") if m.startswith("=")]
        mots = [nu(m) for m in champs[3].split(",")]
        ok = lambda x: all(m in nu(x["trackName"]) for m in dans_titre) and all(m in nu(x["trackName"] + " " + x["artistName"] + " " + (x["collectionName"] or "")) for m in mots)
        permis = champs[2]
    for x in res:
        texte = " ".join((x["trackName"], x["artistName"], x["collectionName"] or ""))
        if ok(x) and not (REJET.search(texte) and not REJET.search(permis)):
            return x


def main():
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    themes, manque = {}, []
    for (cle, nom), c in lire():
        q = f"{c[1]} {c[2]}" if len(c) == 3 else c[2]
        if q not in cache:
            cache[q] = cherche(q)
            CACHE.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")
        x = choisir(cache[q], c)
        if not x:
            manque.append((cle, c[1], [f'{r["trackName"]} / {r["artistName"]}' for r in cache[q][:4]]))
            continue
        t = themes.setdefault(cle, {"n": nom, "l": []})
        detail = c[2] if len(c) == 3 else f'{x["trackName"]} – {x["artistName"]}'
        t["l"].append([x["trackId"], c[1], detail, c[0], x["previewUrl"].split("/itunes-assets/")[-1],
                       x["artworkUrl100"].replace("100x100bb", "600x600bb"), 1 if len(c) == 3 else 0])
        print(f'{cle:8} {c[1][:34]:34} <- {x["trackName"][:50]} / {x["artistName"][:30]} / {(x["collectionName"] or "")[:40]}')
    js = "/* Fichier généré par outils/construire.py : ne pas modifier à la main.\n" \
         "   [id Apple, réponse, détail, groupe, extrait, pochette, 1 = titre + artiste] */\nconst THEMES={\n"
    js += ",\n".join(f'"{k}":{{n:{json.dumps(t["n"], ensure_ascii=False)},l:[\n' +
                     ",\n".join(json.dumps(s, ensure_ascii=False, separators=(",", ":")) for s in t["l"]) + "]}"
                     for k, t in themes.items()) + "\n};\n"
    (ICI.parent / "chansons.js").write_text(js, "utf-8")
    print("\n=== Sans résultat sûr")
    for m in manque:
        print(*m, sep=" | ")
    print("\n===", {k: len(t["l"]) for k, t in themes.items()})


main()
