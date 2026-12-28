#!/usr/bin/env python3
"""Indeling I met en zonder de basisindeling van OCD (2026-12-28).

Indeling I gebruikt naast kopjes en annotaties ook het 'pad': de categorie en subcategorie die OCD
eerder aan het artikel gaf (v2a.artikel_indeling en v2a.wro_artikel_indeling). Buiten OCD bestaat
die laag niet. Dit script meet wat I zonder die laag nog vindt, op twee manieren:

1. de benchmark (30 vragen van scope 2, en de 40 van scope 1), met en zonder pad;
2. alle artikelen achter de tegels op de testpunten: hoeveel krijgen nog een subonderwerp.

De benchmark leest van grote rijksregelingen (Bal, Bbl, Bkl) geen documentboom, dus daar ziet I de
kopjes boven het artikel niet. Met die boom erbij ('rijkboom') is de vergelijking eerlijker voor een
voorziening die de kopjes wel kent; die variant staat er daarom naast.

    python -I meet_basisindeling.py --uit runs/basisindeling --cache cache.pkl
"""
import argparse
import collections
import datetime
import json
import pickle
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import run_benchmark as rb   # noqa: E402
import indeling_i as ii      # noqa: E402

INDEEL, GROOT_RIJK = ii.indeel, rb.is_groot_rijk
KLEIN = {k["id"] for k in ii.I["klein"]}


def zonder_pad(a):
    return INDEEL(dict(a, pad=None))


def zet(met_basis, rijkboom):
    ii.indeel = INDEEL if met_basis else zonder_pad
    rb.is_groot_rijk = (lambda d: False) if rijkboom else GROOT_RIJK
    rb._PUNTEN.clear()
    rb._PUNTEN_I.clear()
    rb.KOPJEPAD.clear()   # anders blijven de kopjes uit een eerdere run met rijksbomen hangen


def benchmark(api, golden):
    uit = {}
    for c in golden:
        if not c.get("benchmark30"):
            continue
        try:
            x = rb.draai_case(api, c, met_vraag=False)
        except RuntimeError as e:
            uit[c["id"]] = {"vraag": c["vraag"], "fout": str(e)[:200]}
            continue
        uit[c["id"]] = {"vraag": c["vraag"], "eigen": x["toegang"]["eigen"], "eigen_totaal": x["toegang"]["eigen_totaal"]}
    return uit


def soort_plek(plekken):
    """sub: minstens één subonderwerp; onderwerp: alleen 'Andere regels over'; klein; geen."""
    if any(p[1] not in (None, ii.OVERIG) for p in plekken):
        return "sub"
    if any(p[1] == ii.OVERIG for p in plekken):
        return "onderwerp"
    return "geen" if plekken == [(ii.REST, None)] else "klein"


def groep_doc(d):
    if rb.is_beleid(d):
        return "beleid"
    if d["bron_type"] == "wro":
        return "bestemmingsplan"
    return "Rijk" if d.get("bestuurslaag") == "rijk" else "Ow decentraal"


def artikelen(api, goldens):
    """Alle artikelen achter de tegels (documenten totaal) op alle testpunten, elk artikel één keer."""
    punten, uit, mislukt = set(), {}, []
    for c in goldens:
        try:
            loc = rb.los_locatie(api, c["locatie"])
            if "x" not in loc or (loc["x"], loc["y"]) in punten:
                continue
            punten.add((loc["x"], loc["y"]))
            docs = api.get("/v1/viewer/regelmix?x=%d&y=%d" % (loc["x"], loc["y"])).get("documenten") or []
        except RuntimeError as e:
            mislukt.append(str(e)[:200])
            continue
        for d in docs:
            if not rb.achter_tegels_i(d, True):
                continue
            for w in [d] + rb.aanvullend_bij(docs, d):
                try:
                    an = rb.analyseer_document(api, loc, w)
                except RuntimeError as e:
                    mislukt.append(str(e)[:200])
                    continue
                for a in an["artikelen"]:
                    s = (w["bron_id"], a["wid"] or "%s|%s" % (a["nummer"], a["opschrift"]))
                    if s not in uit:
                        uit[s] = (groep_doc(w), w["regeling"], a)
    return len(punten), list(uit.values()), mislukt


def tel(arts):
    T = collections.defaultdict(lambda: collections.Counter())
    verloren, wijzig = collections.Counter(), []
    for groep, titel, a in arts:
        met, zonder = INDEEL(a), zonder_pad(a)
        sm, sz = soort_plek(met), soort_plek(zonder)
        for g in (groep, "alles"):
            T[g]["n"] += 1
            T[g]["met_" + sm] += 1
            T[g]["zonder_" + sz] += 1
            T[g]["gelijk"] += set(met) == set(zonder)
            T[g]["met_pad"] += bool(a.get("pad"))
            T[g]["sub_kwijt"] += sm == "sub" and sz != "sub"
        for p in set(met) - set(zonder):
            verloren["%s/%s" % p] += 1
        if set(met) != set(zonder):
            wijzig.append({"groep": groep, "doc": titel, "nr": a["nummer"], "kop": a["opschrift"], "kopjes": a["kopjepad"],
                           "pad": a["pad"], "bestemming": (a.get("wro") or {}).get("bestemming"),
                           "met": ["%s/%s" % p for p in met], "zonder": ["%s/%s" % p for p in zonder]})
    return {g: dict(t) for g, t in T.items()}, verloren, wijzig


def som(b, veld, v="score"):
    """Zoals het rapport 'haalbaar' telt: een negatieve vraag die terecht leeg is telt als goed."""
    t = [x.get(veld) or {} for x in b.values()]
    if v == "streng":
        return sum(bool(x.get("streng")) for x in t)
    return round(sum(1.0 if x.get("terecht_leeg") else x.get("score", 0.0) for x in t), 1)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--api", default="https://omgevingsdocumentenregister.nl/api")
    ap.add_argument("--uit", default=str(HIER / "runs" / "basisindeling"))
    ap.add_argument("--cache")
    a = ap.parse_args()
    api = rb.Api(a.api)
    if a.cache and Path(a.cache).exists():
        api.cache = pickle.load(open(a.cache, "rb"))
    g2 = json.load(open(HIER / "golden_scope2.json", encoding="utf-8"))
    g1 = json.load(open(HIER / "golden.json", encoding="utf-8"))
    start = datetime.datetime.now()
    B = {}
    for scope, golden, bomen in (("scope2", g2, (False, True)), ("scope1", g1, (False,))):
        for boom in bomen:
            for basis in (True, False):
                naam = "%s_%s%s" % (scope, "met" if basis else "zonder", "_rijkboom" if boom else "")
                zet(basis, boom)
                B[naam] = benchmark(api, golden)
                print("%-28s lokaal %5.1f  totaal %5.1f  streng %d  fouten %d  (n=%d)" % (
                    naam, som(B[naam], "eigen"), som(B[naam], "eigen_totaal"), som(B[naam], "eigen", "streng"),
                    sum("fout" in x for x in B[naam].values()), len(B[naam])), flush=True)
                if a.cache:
                    pickle.dump(api.cache, open(a.cache, "wb"))
    A = {}
    for boom in (False, True):
        zet(True, boom)
        n, arts, mislukt = artikelen(api, g2 + g1)
        t, verloren, wijzig = tel(arts)
        A["rijkboom" if boom else "gewoon"] = {"punten": n, "mislukt": mislukt, "telling": t,
                                               "verloren": verloren.most_common(), "wijzig": wijzig}
        print("artikelen%s: %d punten, %d mislukt" % (" rijkboom" if boom else "", n, len(mislukt)))
        for g, x in t.items():
            print("  %-16s %s" % (g, x), flush=True)
    if a.cache:
        pickle.dump(api.cache, open(a.cache, "wb"))
    doel = Path(a.uit) / start.strftime("%Y-%m-%d_%H%M%S")
    doel.mkdir(parents=True, exist_ok=False)
    meta = {"start": start.strftime("%Y-%m-%d %H:%M"), "api": a.api, "duur": (datetime.datetime.now() - start).total_seconds()}
    W = {k: v.pop("wijzig") for k, v in A.items()}
    json.dump({"meta": meta, "benchmark": B, "artikelen": A}, open(doel / "resultaten.json", "w", encoding="utf-8"),
              ensure_ascii=False, indent=1, default=list)
    json.dump(W, open(doel / "wijzigingen.json", "w", encoding="utf-8"), ensure_ascii=False, default=list)
    print("\nResultaat: %s" % doel)


if __name__ == "__main__":
    main()
