"""Transforme outils/catalogue.txt en chansons.js (extraits de 30 s d'Apple Music).

    py outils/construire.py

Les pièges des thèmes musicaux sont calculés (même artiste, même genre, même
époque, titre ressemblant) ; ceux des œuvres viennent de outils/pieges.txt.
Les recherches déjà faites sont gardées dans outils/cache.json : seules les
lignes nouvelles ou modifiées interrogent Apple. Les lignes sans résultat sûr
sont listées à la fin et laissées de côté.
"""
import concurrent.futures, functools, json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ICI = Path(__file__).parent
CACHE = ICI / "cache.json"
sys.stdout.reconfigure(encoding="utf-8")
# Versions qui ne sont pas l'enregistrement attendu
REJET = re.compile(r"karaok|tribute|made famous|in the style|originally performed|cover|instrumental|lullab|\barr\.|variation|suoneria|extended mix|"
                   r"\blive\b|en concert|readaptation|réadaptation|a cap+ell?a|john gallagher|remix|\bmix\b|sped up|slowed|8.?bit|workout|ringtone|music box|piano version|"
                   r"\bpiano\b|a cappella|acapell|disney mambo|acoustic|acoustique|orchestral version|lofi|lo-fi|reprise|parod|medley|speed up|hommage", re.I)


def norm(s):
    s = unicodedata.normalize("NFD", s.lower().replace("œ", "oe").replace("’", "'"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9' ]", " ", s)).strip()


def nu(s):
    return re.sub(r"[^a-z0-9]", "", norm(s))


CHAMPS = ("trackId", "trackName", "artistName", "collectionName", "previewUrl", "artworkUrl100",
          "artistId", "releaseDate", "primaryGenreName")


def apple(service, **params):
    url = f"https://itunes.apple.com/{service}?" + urllib.parse.urlencode(dict(params, country="FR", entity="song"))
    for essai in range(8):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                res = json.load(r)["results"]
            time.sleep(1)
            return [{k: x.get(k) for k in CHAMPS} for x in res if x.get("previewUrl")]
        except (urllib.error.URLError, TimeoutError, ValueError):
            print("  pause demandée par Apple", flush=True)
            time.sleep(15 * (essai + 1))
    raise SystemExit("Apple ne répond plus, relance le script plus tard.")


def garder(cache):
    CACHE.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")


def artistes(cache, ids):
    """Les titres les plus connus de chaque artiste, dix artistes par demande."""
    ids = sorted({i for i in ids if i and f"artiste:{i}" not in cache})
    for n in range(0, len(ids), 10):
        lot = ids[n:n + 10]
        res = apple("lookup", id=",".join(map(str, lot)), limit=60)
        for i in lot:
            cache[f"artiste:{i}"] = [x for x in res if x["artistId"] == i]
        print(f"  artistes {n + len(lot)}/{len(ids)}", flush=True)
    if ids:
        garder(cache)


def lire():
    theme = None
    for l in (ICI / "catalogue.txt").read_text("utf-8").splitlines():
        l = l.strip()
        if not l or l.startswith("#"):
            continue
        if m := re.match(r"\[(\w+)\]\s*(.+)", l):
            theme = m.groups()
        else:
            yield theme, l.lstrip("?").split("|"), l.startswith("?")


def lire_pieges():
    p = {}
    for l in (ICI / "pieges.txt").read_text("utf-8").splitlines():
        if " = " in l and not l.startswith("#"):
            nom, liste = l.split(" = ", 1)
            p[nom.strip()] = [x.strip() for x in liste.split(" ; ")]
    return p

def choisir(res, champs):
    """Le premier résultat qui correspond, en écartant reprises et remix."""
    if len(champs) == 3:
        titre, artiste = nu(re.sub(r"\(.*?\)", "", champs[1])), nu(champs[2])
        base = lambda x: nu(re.split(r"[(\[]| - | feat|\bft\.", x["trackName"])[0])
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


# ---------- Pièges : les mauvaises réponses qui ressemblent à la bonne ----------
PETITS = set("the a an of to in on is it i you me my your and le la les l un une des de du d et a au en je tu il on que qui "
             "ne pas mon ma mes ton ta el los y mi".split())
BANNIS = {"liberatedlady"}  # même chanson dans une autre langue
FERMES = {"noel", "eurovision"}  # les pièges doivent rester dans le thème


def propre(t):
    """Titre affichable : sans « feat. », « Remastered », « Single Version »…"""
    t = re.sub(r"\s*[(\[][^)\]]*(feat|ft\.|with |avec |remaster|version|edit|mono|stereo|from |extrait|bande|live|bonus|mix)[^)\]]*[)\]]", "", t, flags=re.I)
    return re.sub(r"\s+-\s+.*$", "", t).strip()


@functools.cache
def base(t):
    return nu(re.sub(r"[(\[].*?[)\]]", "", t)) or nu(t)


@functools.cache
def morceaux(t):
    """Texte simplifié, mots, mots importants, groupes de trois lettres."""
    s = norm(t).replace("'", " ")
    m = s.split()
    return s, m, set(m) - PETITS, {f" {s} "[i:i + 3] for i in range(len(s))}


def ressemble(a, b):
    """0 à 1 : mots en commun, même début, même fin, même longueur."""
    (a, ma, fa, ta), (b, mb, fb, tb) = morceaux(a), morceaux(b)
    if not ma or not mb:
        return 0
    s = .5 * 2 * len(ta & tb) / (len(ta) + len(tb))
    s += .3 * (len(fa & fb) / max(1, min(len(fa), len(fb))))
    s += .12 * (ma[0] == mb[0]) + .08 * (a[-3:] == b[-3:]) + .12 * (1 - min(1, abs(len(a) - len(b)) / 12))
    return s


@functools.cache
def nus(t):
    return base(t), morceaux(re.sub(r"[(\[].*?[)\]]", "", t) or t)[3]


@functools.cache
def colle(t):
    return nu(t)


def meme(a, b):
    """Vrai si les deux titres désignent sans doute la même chanson."""
    (na, ta), (nb, tb) = nus(a), nus(b)
    return na == nb or len(ta & tb) / max(1, min(len(ta), len(tb))) > .8 and abs(len(ta) - len(tb)) < 6


def grilles(cible, theme, fiches, seules):
    """Jusqu'à quatre jeux de pièges ; le jeu en tire un au hasard à chaque passage."""
    c, vus = cible, {base(cible["t"])}
    trop_proche = lambda x: meme(x["t"], c["t"]) or base(c["t"]) in colle(x["t"]) and x["id"] == c["id"] or len(base(c["t"])) > 5 and (base(c["t"]) in base(x["t"]) or base(x["t"]) in base(c["t"]) and len(base(x["t"])) > 5)
    mc = morceaux(c["t"])[2]
    variante = lambda x: x["id"] == c["id"] and len(mc) > 1 and len(mc & morceaux(x["t"])[2]) >= .66 * min(len(mc), max(2, len(morceaux(x["t"])[2])))
    def note(x, nom=1.0):
        s = nom * ressemble(c["t"], x["t"])
        if c["an"] and x["an"]:
            s += .3 * (1 - min(1, abs(c["an"] - x["an"]) / 12))
        s += .3 * (c["genre"] == x["genre"]) + .25 * (c["lang"] == x["lang"]) - .004 * x["rang"]
        return s + (.2 if theme in x["themes"] else 0)
    ferme = theme in FERMES
    pool = [x for x in (seules if ferme else fiches) if not trop_proche(x) and not variante(x) and (theme in x["themes"] if ferme else x["lang"] == c["lang"])]
    def prendre(liste, n, pris=(), artiste=False):
        out, noms, arts = [], {base(p["t"]) for p in pris}, {p["id"] for p in pris} | {c["id"]}
        for x in liste:
            if len(out) == n:
                break
            if any(meme(x["t"], p["t"]) for p in out + list(pris)) or artiste and x["id"] in arts:
                continue
            out.append(x); noms.add(base(x["t"])); arts.add(x["id"])
        return out
    notes = {id(x): note(x) for x in pool}
    res = []
    if ferme:
        tri = sorted(pool, key=lambda x: -notes[id(x)])
        res = [prendre(tri, 5, artiste=True)]
    else:
        siens = sorted((x for x in pool if x["id"] == c["id"]), key=lambda x: -note(x, .7))
        autres = sorted((x for x in pool if x["id"] != c["id"]), key=lambda x: -notes[id(x)])
        # 1. trois autres titres du même artiste
        g1 = prendre(siens, 4)
        # 2. un titre du même artiste + deux d'un artiste voisin (même genre, même époque)
        voisins = {}
        for x in autres:
            if x["genre"] == c["genre"] and theme in x["themes"]:
                voisins.setdefault(x["id"], []).append(x)
        duos = sorted((prendre(v, 2) for v in voisins.values()), key=lambda d: -sum(notes[id(x)] for x in d) if len(d) == 2 else 9)
        # 3. trois titres qui sonnent pareil, d'artistes différents
        g3 = prendre(autres, 5, artiste=True)
        if len(g1) >= 3:
            res.append(g1)
        if g1 and duos and len(duos[0]) == 2:
            res.append(prendre([g1[0]] + duos[0], 3))
        if len(g3) >= 3:
            res.append(g3)
    return [[f'{x["t"]}|{x["a"]}' for x in g] for g in res if len(g) >= 3]


def secours(c):
    """Titres absents de la recherche d'Apple : on lit leur page publique sur music.apple.com."""
    def page(u):
        for _ in range(2):
            try:
                r = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "fr"})
                return urllib.request.urlopen(r, timeout=15).read().decode()
            except (urllib.error.URLError, TimeoutError):
                time.sleep(2)
        return ""
    titre, artiste, vus = nu(re.sub(r"\(.*?\)", "", c[1])), nu(c[2]), []
    h = page("https://music.apple.com/fr/search?term=" + urllib.parse.quote(re.sub(r"\(.*?\)|\w\. ", "", c[1]).strip() + " " + c[2]))
    for album, i1, i2 in re.findall(r'https://music\.apple\.com/fr/(?:song|album)/([^/"\\ ]+)/(\d+)(?:\?i=(\d+))?', h):
        slug, i = urllib.parse.unquote(album), i2 or i1
        if i in vus or not nu(slug).startswith(titre) or len(vus) > 5 or nu(slug)[len(titre):][:1].isdigit() or re.search(r"live|remix|mixed|karaok|instrumental|version|sped|slowed", slug):
            continue
        vus.append(i)
        p = page("https://music.apple.com/fr/song/" + i)
        son = re.search(r'https://audio-ssl[^"\\ ]+', p)
        for ld in map(json.loads, re.findall(r"<script[^>]*ld\+json[^>]*>(.*?)</script>", p, re.S)):
            if ld.get("@type") != "MusicComposition" or not son:
                continue
            a = ld.get("audio", {}).get("byArtist", [])
            a = a if isinstance(a, list) else [a]
            x = {"trackId": int(i), "trackName": ld["name"], "artistName": ", ".join(y["name"] for y in a),
                 "collectionName": (ld["audio"].get("inAlbum") or {}).get("name"), "previewUrl": son[0],
                 "artworkUrl100": ld["image"].rsplit("/", 1)[0] + "/100x100bb.jpg",
                 "artistId": next((int(m[1]) for y in a if artiste in nu(y["name"]) and (m := re.search(r"/(\d+)$", y.get("url", "")))), None),
                 "releaseDate": ld["audio"].get("datePublished") or ld.get("datePublished"),
                 "primaryGenreName": (ld["audio"].get("genre") or [None])[0]}
            if choisir([x], c):
                return [x]
    return []


def main():
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    lignes, ecrits, manque, trouve = list(lire()), lire_pieges(), [], {}
    demande = lambda c: f"{c[1]} {c[2]}" if len(c) == 3 else c[2]
    # Compléter les anciennes recherches : genre, année, artiste
    vieux = {}
    for _, c, _ in lignes:
        x = choisir(cache.get(demande(c), []), c)
        if x and len(c) == 3 and "artistId" not in x and f'id:{x["trackId"]}' not in cache:
            vieux[x["trackId"]] = 1
    vieux = list(vieux)
    for n in range(0, len(vieux), 100):
        for x in apple("lookup", id=",".join(map(str, vieux[n:n + 100]))):
            cache[f'id:{x["trackId"]}'] = x
    fiche = lambda x: x if "artistId" in x else {**x, **{k: v for k, v in cache.get(f'id:{x["trackId"]}', {}).items() if k in CHAMPS[6:]}}
    # Les artistes déjà connus évitent beaucoup de recherches
    connus = {}
    def noter(c, x):
        if x and len(c) == 3 and fiche(x).get("artistId"):
            connus.setdefault(nu(c[2]), fiche(x)["artistId"])
    for _, c, _ in lignes:
        noter(c, choisir(cache.get(demande(c), []), c))
    artistes(cache, connus.values())
    faites = 0
    # Une seule recherche par artiste inconnu ; ses autres titres viennent ensuite de sa fiche
    premiers = {}
    for n, (_, c, _) in enumerate(lignes):
        if len(c) == 3 and nu(c[2]) not in connus:
            premiers.setdefault(nu(c[2]), n)
    premiers = sorted(premiers.values())
    for tour, n in [(1, n) for n in premiers] + [(2, n) for n in range(len(lignes))]:
        if tour == 2 and n == 0:
            artistes(cache, connus.values())
        c = lignes[n][1]
        q, x = demande(c), None
        if q not in cache:
            if len(c) == 3 and nu(c[2]) in connus:
                x = choisir(cache.get(f"artiste:{connus[nu(c[2])]}", []), c)
            if not x:
                cache[q] = apple("search", term=q, media="music", limit=25)
                faites += 1
                if faites % 20 == 0:
                    garder(cache)
                    print(f"  tour {tour}, ligne {n}/{len(lignes)}, {faites} recherches", flush=True)
        x = x or choisir(cache[q], c)
        noter(c, x)
        trouve[n] = x and fiche(x)
    # Dernier recours pour les titres musicaux introuvables
    rates = [n for n, (_, c, seule) in enumerate(lignes) if not trouve[n] and len(c) == 3 and not seule]
    neufs = [n for n in rates if "page:" + demande(lignes[n][1]) not in cache]
    with concurrent.futures.ThreadPoolExecutor(5) as ex:
        for n, r in zip(neufs, ex.map(lambda n: secours(lignes[n][1]), neufs)):
            cache["page:" + demande(lignes[n][1])] = r
    for n in rates:
        trouve[n] = next(iter(cache["page:" + demande(lignes[n][1])]), None)
        noter(lignes[n][1], trouve[n])
    print(len(rates), "titres cherchés sur les pages, trouvés :", sum(bool(trouve[n]) for n in rates), flush=True)
    garder(cache)
    artistes(cache, connus.values())

    # Fiches des titres pouvant servir de piège
    fiches, par_titre, seules = [], {}, []
    an = lambda x: int(x["releaseDate"][:4]) if x.get("releaseDate") else 0
    themes_de, langue_de, nom_de = {}, {}, {}
    for n, ((cle, _), c, _) in enumerate(lignes):
        i = connus.get(nu(c[2])) if len(c) == 3 else None
        if i:
            themes_de.setdefault(i, set()).add(cle)
            langue_de.setdefault(i, {}).setdefault(c[0], 0)
            langue_de[i][c[0]] += 1
            nom_de.setdefault(i, c[2])
    cache_ref = {}
    for n, ((cle, _), c, seule) in enumerate(lignes):
        if len(c) == 3:
            x = trouve[n] or {}
            f = dict(t=c[1], a=c[2], id=x.get("artistId") or nu(c[2]), an=an(x), genre=x.get("primaryGenreName"), lang=c[0], rang=0, themes={cle})
            cache_ref[n] = f
            seules.append(f)
            k = (f["id"], base(f["t"]))
            if k in par_titre:
                par_titre[k]["themes"].add(cle)
            elif trouve[n]:
                par_titre[k] = dict(f, themes={cle}); fiches.append(par_titre[k])
    for i, nom in nom_de.items():
        if themes_de[i] <= FERMES:
            continue
        lang = max(langue_de[i], key=langue_de[i].get)
        if len(langue_de[i]) > 1:
            lang = None
        for rang, x in enumerate(cache.get(f"artiste:{i}", [])[:45]):
            t = propre(x["trackName"])
            k = (i, base(t))
            if k in par_titre or len(t) > 42 or REJET.search(x["trackName"]) or not re.search(r"[a-z]{2}", norm(t)) or re.search(r"[^\x00-\u024f\u2010-\u2026]", t):
                continue
            if base(t) in BANNIS or re.search(r"\b(rape|nigga\w*|bitch\w*|fuck\w*|pute\w*|suce\w*|baise\w*|dick|pussy)\b", norm(t)):
                continue
            if re.search(r"\b(intro|outro|interlude|skit|christmas|noel|xmas|santa)\b", norm(t)):
                continue
            l = lang or ("fr" if re.search(r"\b(le|la|les|un|une|je|tu|de|du|mon|ma|pas|est|et|dans|pour)\b", norm(t)) else "en")
            par_titre[k] = dict(t=t, a=nom, id=i, an=an(x), genre=x["primaryGenreName"], lang=l, rang=rang, themes=themes_de[i] - FERMES)
            fiches.append(par_titre[k])
    print(len(fiches), "titres utilisables comme pièges", flush=True)

    themes, sans = {}, []
    for n, ((cle, nom), c, seule) in enumerate(lignes):
        x = trouve[n]
        if seule:
            continue
        if not x:
            manque.append((cle, c[1], [f'{r["trackName"]} / {r["artistName"]}' for r in cache.get(demande(c), [])[:4]]))
            continue
        t = themes.setdefault(cle, {"n": nom, "l": []})
        if len(c) == 3:
            detail, g = c[2], grilles(cache_ref[n], cle, fiches, seules)
        else:
            detail, g = f'{propre(x["trackName"])} – {x["artistName"]}', [ecrits[c[1]]] if len(ecrits.get(c[1], [])) >= 3 else []
        if not g:
            sans.append((cle, c[1]))
        t["l"].append([x["trackId"], c[1], detail, c[0], x["previewUrl"].split("/itunes-assets/")[-1],
                       x["artworkUrl100"].replace("100x100bb", "600x600bb"), 1 if len(c) == 3 else 0, g])
        print(f'{cle:8} {c[1][:34]:34} <- {x["trackName"][:50]} / {x["artistName"][:30]} / {(x["collectionName"] or "")[:40]}')
    js = "/* Fichier généré par outils/construire.py : ne pas modifier à la main.\n" \
         "   [id Apple, réponse, détail, groupe, extrait, pochette, 1 = titre + artiste, jeux de pièges] */\nconst THEMES={\n"
    js += ",\n".join(f'"{k}":{{n:{json.dumps(t["n"], ensure_ascii=False)},l:[\n' +
                     ",\n".join(json.dumps(s, ensure_ascii=False, separators=(",", ":")) for s in t["l"]) + "]}"
                     for k, t in themes.items()) + "\n};\n"
    (ICI.parent / "chansons.js").write_text(js, "utf-8")
    print("\n=== Sans résultat sûr")
    for m in manque:
        print(*m, sep=" | ")
    print("\n=== Sans piège :", sans)
    print("\n===", {k: len(t["l"]) for k, t in themes.items()}, sum(len(t["l"]) for t in themes.values()))


main()