"""Export the face index for the Vercel site.

    python -m profstudio.export [out_dir]

Writes <out_dir>/index.json (photos, faces, people, settings) and
emb_r.bin / emb_s.bin (face codes, int8 + one scale per face). Only Google Drive photos
are exported: the site shows them straight from Drive. These files are bundled with the
site's API function only (never a public file). The team password is not in them: it is a
Vercel environment variable.

The export holds everything needed to rebuild the studio's index (profstudio.update does
that on GitHub Actions), so new Drive photos can be added without the studio computer.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

from . import settings as S
from .quality import best_shots
from .search import CLUSTER_SIZE, LEVELS, MIN_SEARCH_SIZE, MINOR_AGE, SMALL_ANCHOR, SMALL_FACE, SMALL_SHIFT
from .store import Store
from .tags import TAG_NAMES, TAGS

ROOT = Path(__file__).resolve().parent.parent
PCOLS = ["id", "key", "w", "h", "name", "folder", "taken", "nfaces", "link", "src", "ver",
         "sharp", "dhash", "tags", "grp", "best", "blur", "q"]


def quantize(m: np.ndarray) -> bytes:
    if not len(m):
        return b""
    scale = np.abs(m).max(axis=1).clip(1e-6).astype(np.float32)
    q = np.round(m / scale[:, None] * 127).clip(-127, 127).astype(np.int8)
    return q.tobytes() + scale.tobytes()


def dequantize(buf: bytes, n: int) -> np.ndarray:
    q = np.frombuffer(buf[:n * 512], np.int8).reshape(n, 512).astype(np.float32)
    scale = np.frombuffer(buf[n * 512:n * 512 + n * 4], np.float32)
    m = q * (scale / 127)[:, None]
    return (m / np.linalg.norm(m, axis=1, keepdims=True).clip(1e-6)).astype(np.float32)


def photo_quality(store: Store, rows=None) -> dict[int, dict]:
    rows = rows if rows is not None else store.q(
        "SELECT id, dhash, sharp, folder, taken, nfaces, name FROM photos WHERE status IN ('done','redo')")
    fb = {r["photo_id"] for r in store.q("SELECT DISTINCT photo_id FROM faces WHERE size>=60 AND score>=0.6")}
    return best_shots([dict(r) | {"fb": r["id"] in fb} for r in rows])


def main(out: Path, store: Store | None = None) -> dict:
    store = store or Store(ROOT / "data" / "profstudio.db")
    out.mkdir(parents=True, exist_ok=True)
    photos = store.q("SELECT p.id, p.key, p.w, p.h, p.name, p.folder, p.taken, p.nfaces, p.link, p.source_id src, "
                     "p.version ver, p.sharp, p.dhash, p.tags FROM photos p "
                     "JOIN sources s ON s.id=p.source_id WHERE s.kind='drive' AND p.status IN ('done','redo') "
                     "ORDER BY p.id")
    quality = photo_quality(store, photos)
    keep = {r["id"] for r in photos}
    faces = [f for f in store.q("SELECT id, photo_id, x1, y1, x2, y2, score, size, person_id, emb, emb_s, age "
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

    def prow(r):
        q = quality.get(r["id"], {})
        tags = [int(t) for t in (r["tags"] or "").split(",") if t != ""]
        return [r["id"], r["key"], r["w"], r["h"], r["name"], r["folder"], r["taken"], r["nfaces"], r["link"],
                r["src"], r["ver"], round(r["sharp"] or 0, 1), r["dhash"], tags,
                q.get("grp", 0), q.get("best", 1), q.get("blur", 0), q.get("q", 50)]

    idx = {
        "v": 2,
        "event": store.get("event", "Profcon"),
        "generated": time.time(),
        "cfg": {"levels": LEVELS, "min_size": MIN_SEARCH_SIZE, "small_face": SMALL_FACE,
                "cluster_size": CLUSTER_SIZE, "small_anchor": SMALL_ANCHOR, "small_shift": SMALL_SHIFT,
                "minor_age": MINOR_AGE},
        "settings": S.public_settings(store),
        "tags": TAG_NAMES,
        "tag_words": [t[1] for t in TAGS],
        "sources": [dict(r) for r in store.q("SELECT id, ref, label, url FROM sources WHERE kind='drive' ORDER BY id")],
        # photos Drive has but that could not be read: not retried on every automatic update
        "errors": {r["key"]: r["version"] for r in store.q(
            "SELECT p.key, p.version FROM photos p JOIN sources s ON s.id=p.source_id "
            "WHERE s.kind='drive' AND p.status='error'")},
        "pcols": PCOLS,
        "photos": [prow(r) for r in photos],
        "faces": {
            "id": [f["id"] for f in faces],
            "photo": [f["photo_id"] for f in faces],
            "box": [[round(f["x1"], 4), round(f["y1"], 4), round(f["x2"], 4), round(f["y2"], 4)] for f in faces],
            "score": [round(f["score"], 3) for f in faces],
            "size": [round(f["size"]) for f in faces],
            "person": [f["person_id"] or 0 for f in faces],
            "age": [-1 if f["age"] is None else round(f["age"]) for f in faces],
        },
        "persons": persons,
    }
    (out / "index.json").write_text(json.dumps(idx, separators=(",", ":"), ensure_ascii=False))
    print(f"Exported {len(photos)} photos, {n} faces, {len(persons)} people → {out}")
    return idx


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "site-data")
