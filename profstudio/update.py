"""Bring the website's photo index up to date with Google Drive, without the studio app.

    python -m profstudio.update [--site site-data] [--db data/profstudio.db]

Reads every Drive folder, analyses only new or changed photos, groups people again and
writes site-data/. With no studio database (as on GitHub Actions) it first rebuilds one
from site-data/, so nothing already analysed is done twice and names given to people stay.
"""
from __future__ import annotations

import argparse
import json
import os
import time
from pathlib import Path

import numpy as np

from . import export
from .faces import FaceEngine
from .indexer import Indexer
from .search import FaceIndex
from .store import Store

ROOT = Path(__file__).resolve().parent.parent


def hydrate(store: Store, site: Path) -> int:
    """Fill an empty studio database from an export."""
    idx = json.loads((site / "index.json").read_text())
    F = idx["faces"]
    n = len(F["id"])
    R = export.dequantize((site / "emb_r.bin").read_bytes(), n)
    Sm = export.dequantize((site / "emb_s.bin").read_bytes(), n)
    cols = idx["pcols"]
    now = time.time()
    for s in idx.get("sources", []):
        store.x("INSERT OR IGNORE INTO sources(id,kind,ref,label,url,added) VALUES(?,?,?,?,?,?)",
                (s["id"], "drive", s["ref"], s["label"], s["url"], now))
    rows = []
    for p in idx["photos"]:
        d = dict(zip(cols, p))
        rows.append((d["id"], d["src"], d["key"], d["name"], d["folder"], d["ver"], d["w"], d["h"], d["taken"],
                     "done", d["nfaces"], d["link"], now, d["sharp"], d["dhash"], ",".join(map(str, d["tags"]))))
    store.many("INSERT OR REPLACE INTO photos(id,source_id,key,name,folder,version,w,h,taken,status,nfaces,link,"
               "added,sharp,dhash,tags) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", rows)
    with store.lock:
        store.db.execute("BEGIN")
        for i in range(n):
            x1, y1, x2, y2 = F["box"][i]
            age = F.get("age", [-1] * n)[i]
            store.db.execute(
                "INSERT OR REPLACE INTO faces(id,photo_id,x1,y1,x2,y2,score,size,emb,emb_s,age,person_id) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                (F["id"][i], F["photo"][i], x1, y1, x2, y2, F["score"][i], F["size"][i], R[i].tobytes(),
                 Sm[i].tobytes(), None if age < 0 else age, F["person"][i] or None))
        store.db.execute("COMMIT")
    # names given to people: one anchor per named person, matched again after re-grouping
    person = np.array(F["person"])
    for p in idx.get("persons", []):
        if p.get("name"):
            rows_p = np.where(person == p["id"])[0]
            if len(rows_p):
                c = R[rows_p].mean(0)
                store.x("INSERT INTO names(name, emb) VALUES(?,?)",
                        (p["name"], (c / np.linalg.norm(c)).astype(np.float32).tobytes()))
    st = idx.get("settings", {})
    store.set("event", idx.get("event", "Profcon"))
    store.set("credits", json.dumps(st.get("credits", {})))
    store.set("schedule", st.get("schedule_text", ""))
    store.set("site_url", st.get("site_url", ""))
    store.set("hide_minors", "1" if st.get("hide_minors", True) else "0")
    store.set("links", json.dumps(st.get("links", {})))
    store.set("about", st.get("about", ""))
    store.set("highlights", json.dumps(st.get("highlights", [])))
    return len(rows)


def snapshot(store: Store) -> set:
    return {(r["key"], r["version"]) for r in store.q("SELECT key, version FROM photos WHERE status IN ('done','redo')")}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", default=str(ROOT / "site-data"))
    ap.add_argument("--db", default=str(ROOT / "data" / "profstudio.db"))
    a = ap.parse_args()
    site, db = Path(a.site), Path(a.db)
    fresh = not db.exists()
    store = Store(db)
    if fresh and (site / "index.json").exists():
        print(f"Rebuilt the index from {site}: {hydrate(store, site)} photos")
        store.set("engine", "5")
    models = ROOT / "models"
    engine = FaceEngine(models / "buffalo_l")
    tagger = None
    try:
        from .tags import ImageTagger
        tagger = ImageTagger(models / "clip")
    except Exception as e:
        print(f"Word tags off ({e})")
    index = FaceIndex(store)
    indexer = Indexer(store, engine, index, db.parent / "cache", tagger=tagger, auto=False)
    before = snapshot(store)
    t0 = time.time()
    indexer._pass()
    after = snapshot(store)
    added, removed = len(after - before), len(before - after)
    st = indexer.status
    print(f"Drive checked in {time.time() - t0:.0f}s: {added} new or changed, {removed} removed, "
          f"{st.get('errors', 0)} could not be read")
    for s in store.q("SELECT label, last_error FROM sources WHERE last_error IS NOT NULL"):
        print(f"  ! {s['label']}: {s['last_error']}")
    export.main(site, store)
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write(f"added={added}\nremoved={removed}\n")


if __name__ == "__main__":
    main()
