"""Transforme outils/catalogue.txt en chansons.js (extraits de 30 s d'Apple Music).

    py outils/construire.py

Les pièges des thèmes musicaux sont calculés (même artiste, même genre, même
époque, titre ressemblant) ; ceux des œuvres viennent de outils/pieges.txt.
Les recherches déjà faites sont gardées dans outils/cache.json : seules les
lignes nouvelles ou modifiées interrogent Apple. Les lignes sans résultat sûr
sont listées à la fin et laissées de côté.
"""
import concurrent.futures, functools, hashlib, http.client, json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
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


REFUS = [tuple(nu(p) for p in l.split("|")) for l in (ICI / "refus.txt").read_text("utf-8").splitlines() if "|" in l and l[0] != "#"]
CHAMPS = ("trackId", "trackName", "artistName", "collectionName", "previewUrl", "artworkUrl100",
          "artistId", "releaseDate", "primaryGenreName", "collectionId")


def apple(service, **params):
    url = f"https://itunes.apple.com/{service}?" + urllib.parse.urlencode(dict(params, country="FR", entity="song"))
    for essai in range(8):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                res = json.load(r)["results"]
            time.sleep(1)
            return [{k: x.get(k) for k in CHAMPS} for x in res if x.get("previewUrl")]
        except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.HTTPException, ValueError):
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


# Pièges calculés à partir du thème lui-même ; les autres thèmes d'œuvres ont des pièges écrits à la main
CALCULES = re.compile(r"[dfs]\d|(tele|dessin|anime|heros|horreur|classique|enfants)$")
# Ici on ne mélange pas dessins animés et animes : les pièges écrits à la main ne servent pas
SANS_ECRITS = re.compile(r"d\d|(tele|dessin|anime|heros|horreur|classique|enfants)$")


def lire():
    theme = None
    for l in (ICI / "catalogue.txt").read_text("utf-8").splitlines():
        l = l.strip()
        if not l or l.startswith("#"):
            continue
        if m := re.match(r"\[(\w+)\]\s*(.+)", l):
            theme = m.groups()
        else:
            c = l.lstrip("?").split("|")
            # « Œuvre*3 » : les trois morceaux les plus connus de cette œuvre
            nom, _, n = c[1].partition("*") if len(c) == 4 and re.search(r"\*\d+$", c[1]) else (c[1], "", "1")
            if len(c) == 4 and re.match(r"[dfs]\d|dessin|heros|horreur", theme[0]):
                STRICTS.add(c[2])
            for k in range(int(n)):
                yield theme, [c[0], nom] + c[2:] + ([k] if len(c) == 4 else []), l.startswith("?")


def lire_pieges():
    p = {}
    for l in (ICI / "pieges.txt").read_text("utf-8").splitlines():
        if " = " in l and not l.startswith("#"):
            nom, liste = l.split(" = ", 1)
            p[nom.strip()] = [x.strip() for x in liste.split(" ; ")]
    return p

def refuse(x):
    """Vrai si ce morceau est écarté dans refus.txt : même nom qu'une œuvre, mais rien à voir avec elle."""
    t, a = nu(x["trackName"]), nu(x["artistName"])
    return any(t.startswith(rt) and a.startswith(ra) for rt, ra in REFUS)


# Thèmes par décennie : le nom d'une œuvre est souvent aussi celui d'une chanson sans rapport
STRICTS = set()
SOURCE = re.compile(r"soundtrack|sound track|bande[s]? orig|\bbof?\b|motion pic|music from|music for|songs from|theme|generique|\(from|\[from|\(de |score|\bost\b|\btv\b|televis|tele tubes"
                    r"|cast\b|season|saison|serie|\bfilm|dessins? anim|orchest|philharm|symphon|the movie|cinema|disney|the album|conte musical|musiques? de|songs of", re.I)


def fiable(x, demande):
    """Vrai si le morceau vient d'une bande originale ou d'un générique, ou si l'artiste est celui qu'on demande."""
    q = set(norm(demande).split())
    return any(len(m) > 2 and m in q and m not in ("the", "and", "les") for m in norm(x["artistName"]).split()) \
        or bool(SOURCE.search(" ".join(norm(v or "") if n else unicodedata.normalize("NFD", v or "") for n, v in enumerate((x["trackName"], x["collectionName"], x["artistName"])))))


def choisir(res, champs):
    """Le premier résultat qui correspond, en écartant reprises et remix."""
    if len(champs) == 3:
        titre, artiste = nu(re.sub(r"\(.*?\)", "", champs[1])), nu(champs[2])
        debut = lambda x: nu(re.split(r"[(\[]| - | feat|\bft\.", x["trackName"])[0])
        ok = lambda x: (debut(x) == titre or len(titre) > 13 and debut(x).startswith(titre)) and artiste in nu(x["artistName"] + x["trackName"])
        permis = champs[1] + champs[2]
    else:
        dans_titre = [[nu(o) for o in m.split("/")] for m in champs[3].split(",") if m.startswith("=")]
        mots = [[nu(o) for o in m.split("/")] for m in champs[3].split(",")]  # « a/b » : l'un ou l'autre
        ok = lambda x: all(any(o in nu(x["trackName"]) for o in m) for m in dans_titre) and all(any(o in nu(x["trackName"] + " " + x["artistName"] + " " + (x["collectionName"] or "")) for o in m) for m in mots)
        permis = champs[2]
    rang, deja = champs[4] if len(champs) == 5 else 0, set()
    for x in res:
        texte = " ".join((x["trackName"], x["artistName"], x["collectionName"] or ""))
        if ok(x) and not (len(champs) > 3 and (refuse(x) or champs[2] in STRICTS and not fiable(x, champs[2] + " " + re.sub(r"[,/=]", " ", champs[3])))) and not (REJET.search(texte) and not REJET.search(permis)):
            t = base(propre(x["trackName"]))
            if len(champs) == 5 and (t in deja or re.search(r"[\u3040-\u9fff]|commentary|interview|dialogue|chapitre", x["trackName"], re.I)):
                continue
            if len(deja) == rang:
                return x
            deja.add(t)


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


def partager(*x):
    global PARTAGE
    PARTAGE = x


def piege(x):
    return grilles(*x, *PARTAGE)


def page(u):
    for _ in range(3):
        try:
            r = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "fr"})
            return urllib.request.urlopen(r, timeout=20).read().decode()
        except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.HTTPException):
            time.sleep(3)
    return ""


def pages(q):
    """La page de recherche publique : numéros des chansons et des artistes trouvés."""
    h = page("https://music.apple.com/fr/search?term=" + urllib.parse.quote(q))
    ids = [int(a or b) for a, b in re.findall(r'music\.apple\.com/fr/(?:song/[^/"\\ ]+/(\d+)|album/[^/"\\ ]+/\d+\?i=(\d+))', h)]
    arts = re.findall(r'music\.apple\.com/fr/artist/([^/"\\ ]+)/(\d+)', h)
    albums = re.findall(r'music\.apple\.com/fr/album/[^/"\\ ]+/(\d+)', h)
    return list(dict.fromkeys(ids))[:20], [(urllib.parse.unquote(n), int(i)) for n, i in arts], list(dict.fromkeys(map(int, albums)))[:3]


def secours(c):
    """Titres absents de la recherche d'Apple : on lit leur page publique sur music.apple.com."""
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
    def chercher(liste, quoi):
        """Les pages donnent les numéros, Apple donne ensuite les fiches par lots."""
        liste = [q for q in dict.fromkeys(liste) if q not in cache]
        for d in range(0, len(liste), 200):
            lot = liste[d:d + 200]
            with concurrent.futures.ThreadPoolExecutor(6) as ex:
                res = dict(zip(lot, ex.map(pages, lot)))
            ids = list(dict.fromkeys(i for r, *_ in res.values() for i in r))
            fiches = {x["trackId"]: x for n in range(0, len(ids), 150) for x in apple("lookup", id=",".join(map(str, ids[n:n + 150])))}
            for q, (r, _, albums) in res.items():
                cache[q] = [fiches[i] for i in r if i in fiches]
                cache["albums:" + q] = albums
            garder(cache)
            print(f"  {quoi} {d + len(lot)}/{len(liste)}", flush=True)
    # Une page par artiste inconnu ; ses titres viennent ensuite de sa fiche
    premiers = {}
    for _, c, _ in lignes:
        if len(c) == 3:
            k = nu(c[2])
            if k not in connus and cache.get("nom:" + k):
                connus[k] = cache["nom:" + k]
            if k not in connus and "nom:" + k not in cache:
                premiers.setdefault(k, c[2])
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        for n, (k, (_, arts, _)) in enumerate(zip(premiers, ex.map(pages, premiers.values())), 1):
            cache["nom:" + k] = next((i for nom, i in arts if nu(nom) == k), None)
            if cache["nom:" + k]:
                connus[k] = cache["nom:" + k]
            if n % 100 == 0:
                garder(cache)
                print(f"  noms d'artistes {n}/{len(premiers)}", flush=True)
    garder(cache)
    artistes(cache, connus.values())
    # Un homonyme se trahit : aucun de nos titres dans sa fiche. On l'oublie, la recherche du titre donnera le bon.
    ok = {nu(c[2]) for _, c, _ in lignes if len(c) == 3 and choisir(cache.get(f"artiste:{connus.get(nu(c[2]))}", []), c)}
    for k in [k for k in connus if cache.get("nom:" + k) == connus[k] and k not in ok]:
        cache["nom:" + k] = None
        del connus[k]
    fiche_de = lambda c: choisir(cache.get(f"artiste:{connus.get(nu(c[2]))}", []), c) if len(c) == 3 else None
    # On ne cherche un par un que ce qui manque pour atteindre la cible de chaque thème
    CIBLE, reste, eu = 125, [], {}
    for (cle, _), c, _ in lignes:
        eu[cle] = eu.get(cle, 0) + bool(choisir(cache[demande(c)], c) if demande(c) in cache else fiche_de(c))
    print("  déjà trouvés", eu, flush=True)
    for (cle, _), c, _ in lignes:
        if demande(c) not in cache and not fiche_de(c) and (len(c) > 3 or eu[cle] < CIBLE):
            reste.append(demande(c))
            eu[cle] += .85
    chercher(reste, "titres")
    # Œuvres à plusieurs morceaux : si la page n'en donne pas assez, on complète avec la liste de leurs albums
    courts = {}
    for _, c, _ in lignes:
        if len(c) == 5 and c[4] and not choisir(cache[c[2]], c) and "plus:" + c[2] not in cache:
            courts[c[2]] = cache.get("albums:" + c[2], [])
    alb = list(dict.fromkeys(i for a in courts.values() for i in a))
    par_album = {}
    for n in range(0, len(alb), 8):
        for x in apple("lookup", id=",".join(map(str, alb[n:n + 8])), limit=200):
            par_album.setdefault(x["collectionId"], []).append(x)
        print(f"  albums {n}/{len(alb)}", flush=True)
    for q, a in courts.items():
        vus = {x["trackId"] for x in cache[q]}
        cache[q] += [x for i in a for x in par_album.get(i, []) if x["trackId"] not in vus]
        cache["plus:" + q] = 1
    garder(cache)
    for n, (_, c, _) in enumerate(lignes):
        x = choisir(cache[demande(c)], c) if demande(c) in cache else fiche_de(c)
        noter(c, x)
        trouve[n] = x and fiche(x)
    # Dernier recours pour les titres musicaux introuvables
    rates = [n for n, (_, c, seule) in enumerate(lignes) if not trouve[n] and len(c) == 3 and not seule and demande(c) in cache]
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

    # Dans les chansons françaises par époque : six titres par artiste au plus, les autres servent de pièges
    par_artiste = {}
    for n, ((cle, nom), c, seule) in enumerate(lignes):
        if trouve[n] and re.match(r"fr\d", cle):
            k = (cle, nu(c[2]))
            par_artiste[k] = par_artiste.get(k, 0) + 1
            if par_artiste[k] > 6:
                lignes[n] = ((cle, nom), c, True)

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

    # Pièges des œuvres : même genre, même époque, même compositeur ou titre voisin
    oeuvres = {}
    for n, ((cle, _), c, _) in enumerate(lignes):
        if len(c) == 5 and trouve[n]:
            o = oeuvres.setdefault(cle, {}).setdefault(c[1], {"g": c[0], "airs": set(), "art": set()})
            o["airs"].add(base(propre(trouve[n]["trackName"]))); o["art"].add(trouve[n].get("artistId"))
    saga = lambda t: "" if "Experts" in t else nu(re.sub(r"^(les?|la|the|l')\s*", "", t.lower()))[:7]
    def voisines(cle, c):
        moi, tous = oeuvres[cle][c[1]], oeuvres[cle]
        if not CALCULES.match(cle):
            return []
        libres = [t for t, o in tous.items() if t != c[1] and (cle in ("classique", "enfants") or not (saga(t) and saga(t) == saga(c[1]))) and not o["airs"] & moi["airs"]]
        note = lambda t: ressemble(c[1], t) + .5 * bool(tous[t]["art"] & moi["art"]) + (tous[t]["g"] == c[0])
        tri = sorted(libres, key=lambda t: -note(t))
        genre = [t for t in tri if tous[t]["g"] == c[0]]
        return [g for g in (tri[:5], genre[5:12]) if len(g) >= 4]
    taches = [n for n, (_, c, seule) in enumerate(lignes) if len(c) == 3 and trouve[n] and not seule]
    print(len(taches), "chansons à piéger", flush=True)
    # Les pièges déjà calculés resservent tant que la liste des titres n'a pas changé
    tri = lambda l: [dict(f, themes=sorted(f["themes"])) for f in l]
    empreinte = hashlib.sha1(json.dumps([tri(fiches), tri(seules)], sort_keys=True).encode()).hexdigest()
    if cache.get("pieges", {}).get("empreinte") != empreinte:
        cache["pieges"] = {"empreinte": empreinte, "jeux": {}}
    faits, clef = cache["pieges"]["jeux"], lambda n: "|".join((lignes[n][0][0], *lignes[n][1][1:3]))
    a_faire = [n for n in taches if clef(n) not in faits]
    print(len(a_faire), "pièges à calculer", flush=True)
    if a_faire:
        with concurrent.futures.ProcessPoolExecutor(4, initializer=partager, initargs=(fiches, seules)) as ex:
            faits.update(zip(map(clef, a_faire), ex.map(piege, [(cache_ref[n], lignes[n][0][0]) for n in a_faire], chunksize=40)))
        garder(cache)
    jeux = {n: faits[clef(n)] for n in taches}

    # Un film et sa suite : un même morceau ne reste qu'au titre le plus précis (« Dune : Deuxième Partie » plutôt que « Dune »)
    vague = re.compile(r"theme|title|titre|generique|overture|ouverture|opening|end credits|prologue|finale|suite", re.I)
    air = lambda n: (lignes[n][0][0], trouve[n]["trackId"] if vague.search(norm(trouve[n]["trackName"])) else nu(trouve[n]["trackName"]), trouve[n].get("artistId"))
    pris = {}
    for n, (_, c, _) in enumerate(lignes):
        if len(c) == 5 and trouve[n]:
            pris[air(n)] = max(pris.get(air(n), ""), c[1], key=len)
    for n, (_, c, _) in enumerate(lignes):
        if len(c) == 5 and trouve[n] and pris[air(n)] != c[1]:
            trouve[n] = None
            c[4] = c[4] or 1  # pas un manque

    themes, sans, mis = {}, [], set()
    for n, ((cle, nom), c, seule) in enumerate(lignes):
        x = trouve[n]
        if seule:
            continue
        if len(c) == 5 and x:
            k = (cle, c[1], base(propre(x["trackName"])))
            if k in mis:
                continue
            mis.add(k)
        if not x:
            if len(c) == 5 and c[4]:
                continue
            manque.append((cle, c[1], [f'{r["trackName"]} / {r["artistName"]}' for r in cache.get(demande(c), [])[:4]]))
            continue
        t = themes.setdefault(cle, {"n": nom, "l": []})
        if len(c) == 3:
            detail, g = c[2], jeux[n]
        else:
            detail, g = f'{propre(x["trackName"])} – {x["artistName"]}', ([ecrits[c[1]]] if len(ecrits.get(c[1], [])) >= 3 and not SANS_ECRITS.match(cle) else []) + voisines(cle, c)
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


if __name__ == "__main__":
    main()