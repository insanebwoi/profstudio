"""Export the face index for the Vercel site.

    python -m profstudio.export <out_dir>

Writes <out_dir>/index.json (photos, faces, people, settings, hashed team login) and
emb_r.bin / emb_s.bin (face codes, int8 + one scale per face). Only Google Drive photos
are exported: the site shows them straight from Drive. These files are bundled with the
site's API function only and are never published as public files or committed to git.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

from . import auth
from .search import CLUSTER_SIZE, LEVELS, MIN_SEARCH_SIZE, SMALL_ANCHOR, SMALL_FACE, SMALL_SHIFT
from .store import Store

ROOT = Path(__file__).resolve().parent.parent


def quantize(m: np.ndarray) -> bytes:
    scale = np.abs(m).max(axis=1).clip(1e-6).astype(np.float32)
    q = np.round(m / scale[:, None] * 127).clip(-127, 127).astype(np.int8)
    return q.tobytes() + scale.tobytes()


def main(out: Path) -> None:
    store = Store(ROOT / "data" / "profstudio.db")
    out.mkdir(parents=True, exist_ok=True)
    photos = store.q("SELECT p.id, p.key, p.w, p.h, p.name, p.folder, p.taken, p.nfaces, p.link FROM photos p "
                     "JOIN sources s ON s.id=p.source_id WHERE s.kind='drive' AND p.status IN ('done','redo') "
                     "ORDER BY p.id")
    keep = {r["id"] for r in photos}
    faces = [f for f in store.q("SELECT id, photo_id, x1, y1, x2, y2, score, size, person_id, emb, emb_s "
                                "FROM faces ORDER BY id") if f["photo_id"] in keep and f["emb_s"]]
    n = len(faces)
    R = np.frombuffer(b"".join(f["emb"] for f in faces), np.float32).reshape(n, 512)
    Sm = np.frombuffer(b"".join(f["emb_s"] for f in faces), np.float32).reshape(n, 512)
    (out / "emb_r.bin").write_bytes(quantize(R))
    (out / "emb_s.bin").write_bytes(quantize(Sm))
    persons = [dict(r) for r in store.q("SELECT id, name, cover_face, nfaces, nphotos FROM persons ORDER BY "
                                        "(name IS NULL), nphotos DESC")]
    fid = {f["id"] for f in faces}
    persons = [p for p in persons if p["cover_face"] in fid]
    creds = auth.load_credentials(ROOT / ".env")
    idx = {
        "event": store.get("event", "Profcon"),
        "generated": time.time(),
        "cfg": {"levels": LEVELS, "min_size": MIN_SEARCH_SIZE, "small_face": SMALL_FACE,
                "cluster_size": CLUSTER_SIZE, "small_anchor": SMALL_ANCHOR, "small_shift": SMALL_SHIFT},
        "photos": [[r["id"], r["key"], r["w"], r["h"], r["name"], r["folder"], r["taken"], r["nfaces"], r["link"]]
                   for r in photos],
        "faces": {
            "id": [f["id"] for f in faces],
            "photo": [f["photo_id"] for f in faces],
            "box": [[round(f["x1"], 4), round(f["y1"], 4), round(f["x2"], 4), round(f["y2"], 4)] for f in faces],
            "score": [round(f["score"], 3) for f in faces],
            "size": [round(f["size"]) for f in faces],
            "person": [f["person_id"] or 0 for f in faces],
        },
        "persons": persons,
        "auth": {k: creds[k] for k in ("user", "salt", "iter", "hash", "secret")},
    }
    (out / "index.json").write_text(json.dumps(idx, separators=(",", ":")))
    print(f"Exported {len(photos)} photos, {n} faces, {len(persons)} people → {out}")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "build" / "data")
