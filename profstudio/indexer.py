"""Background sync + analysis of every photo in every source."""
from __future__ import annotations

import io
import shutil
import threading
import calendar
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from .faces import FaceEngine
from .quality import dhash, sharpness
from .search import FaceIndex
from .sources import SourceError, make_source
from .store import Store

try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:  # HEIC support is optional
    pass

Image.MAX_IMAGE_PIXELS = 250_000_000
PREVIEW = 2048
THUMB = 520


def exif_time(img: Image.Image) -> float | None:
    try:
        ex = img.getexif()
        v = ex.get_ifd(0x8769).get(36867) or ex.get(306)
        if v:
            return calendar.timegm(time.strptime(str(v).strip()[:19], "%Y:%m:%d %H:%M:%S"))
    except Exception:
        pass
    return None


class Indexer:
    def __init__(self, store: Store, engine: FaceEngine, index: FaceIndex, cache: Path, tagger=None,
                 auto: bool = True):
        self.store, self.engine, self.index = store, engine, index
        self.tagger = tagger          # optional: word tags (stage, crowd, …) for search
        self.cache = Path(cache)
        for d in ("thumb", "preview"):
            (self.cache / d).mkdir(parents=True, exist_ok=True)
        self.status = {"state": "idle", "phase": "", "total": 0, "done": 0, "errors": 0,
                       "current": "", "started": None, "finished": None, "message": ""}
        self._lock = threading.Lock()
        self._again = False
        self._thread: threading.Thread | None = None
        self._stop = False
        self.auto_minutes = float(store.get("auto_minutes", 0) or 0)
        if auto:
            threading.Thread(target=self._auto_loop, daemon=True).start()

    # ------------------------------------------------------------ paths
    def thumb_path(self, pid): return self.cache / "thumb" / f"{pid}.jpg"
    def preview_path(self, pid): return self.cache / "preview" / f"{pid}.jpg"

    # ------------------------------------------------------------ control
    def busy(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def start(self) -> None:
        with self._lock:
            if self.busy():
                self._again = True      # run once more when the current pass ends
                return
            self._thread = threading.Thread(target=self._run, daemon=True)
            self._thread.start()

    def _auto_loop(self):
        while True:
            time.sleep(30)
            m = self.auto_minutes
            if m and not self.busy():
                last = self.status.get("finished") or 0
                if time.time() - last >= m * 60:
                    self.start()

    def _set(self, **kw):
        self.status.update(kw)

    # ------------------------------------------------------------ main loop
    def _run(self):
        while True:
            self._again = False
            try:
                self._pass()
            except Exception as e:  # never let the worker die silently
                traceback.print_exc()
                self._set(message=f"Sync failed: {e}")
            if not self._again:
                break
        self._set(state="idle", phase="", current="", finished=time.time())

    def _pass(self):
        self._set(state="syncing", phase="Checking folders", started=time.time(),
                  done=0, total=0, errors=0, message="")
        for src in self.store.q("SELECT * FROM sources"):
            self._sync_source(src)
        pending = self.store.q("SELECT p.id, p.key, p.name, s.kind, s.ref FROM photos p "
                               "JOIN sources s ON s.id=p.source_id WHERE p.status IN ('pending','redo') ORDER BY p.status, p.id")
        self._set(state="indexing", phase="Finding faces", total=len(pending), done=0)
        if pending:
            sources = {}

            def load(row):
                key = (row["kind"], row["ref"])
                if key not in sources:
                    sources[key] = make_source(*key)
                try:
                    src = sources[key]
                    data = src.fetch(row["key"])
                    # Drive's resized copies have no camera time: read it from the original's header
                    taken = src.exif_taken(row["key"]) if hasattr(src, "exif_taken") else None
                    return row, (data, taken), None
                except Exception as e:
                    return row, None, e

            # downloads run ahead of the face model in a small pool
            with ThreadPoolExecutor(max_workers=4) as pool:
                for k, (row, data, err) in enumerate(pool.map(load, pending)):
                    self._set(current=row["name"])
                    if err is None:
                        try:
                            self._process(row["id"], data[0], keep=row["kind"] == "local", taken=data[1])
                        except Exception as e:
                            err = e
                    if err is not None:
                        self.store.x("UPDATE photos SET status='error', error=? WHERE id=?",
                                     (str(err)[:300], row["id"]))
                        self.status["errors"] += 1
                    self.status["done"] = k + 1
                    if (k + 1) % 25 == 0:
                        self.index.reload()     # new photos become searchable while indexing runs
        self._set(phase="Grouping people", current="")
        self.index.reload()
        self.index.cluster()

    def _sync_source(self, src):
        self._set(current=src["label"] or src["ref"])
        try:
            source = make_source(src["kind"], src["ref"])
            items = list(source.list())
        except (SourceError, OSError, Exception) as e:
            self.store.x("UPDATE sources SET last_error=? WHERE id=?", (str(e)[:300], src["id"]))
            return
        have = {r["key"]: r for r in self.store.q(
            "SELECT id, key, version, status FROM photos WHERE source_id=?", (src["id"],))}
        # The same Drive file can sit in two shared folders (e.g. Day 2 inside Day 1):
        # keep one copy, owned by whichever folder was added first.
        elsewhere = {r["key"] for r in self.store.q(
            "SELECT key FROM photos WHERE source_id<>? AND source_id<?", (src["id"], src["id"]))}
        items = [it for it in items if it.key not in elsewhere]
        now = time.time()
        new, changed = [], []
        seen = set()
        for it in items:
            seen.add(it.key)
            old = have.get(it.key)
            # the folder filter shows "Drive folder name / subfolder" (Day 1, Day 2, …)
            folder = "/".join(x for x in (src["label"], it.folder) if x)
            if old is None:
                new.append((src["id"], it.key, it.name, folder, it.version, it.taken, it.link, now))
            elif old["version"] != it.version or old["status"] == "error":
                changed.append((it.name, folder, it.version, it.link, old["id"]))
        if new:
            self.store.many("INSERT OR IGNORE INTO photos(source_id,key,name,folder,version,taken,link,added,status) "
                            "VALUES(?,?,?,?,?,?,?,?,'pending')", new)
        if changed:
            self.store.many("UPDATE photos SET name=?, folder=?, version=?, link=?, status=CASE WHEN status='done' THEN 'redo' ELSE 'pending' END, error=NULL "
                            "WHERE id=?", changed)
        gone = [r["id"] for k, r in have.items() if k not in seen]
        for pid in gone:
            self.remove_photo(pid)
        self.store.x("UPDATE sources SET last_sync=?, last_error=NULL WHERE id=?", (now, src["id"]))

    def remove_photo(self, pid: int):
        self.store.x("DELETE FROM faces WHERE photo_id=?", (pid,))
        self.store.x("DELETE FROM photos WHERE id=?", (pid,))
        self.thumb_path(pid).unlink(missing_ok=True)
        self.preview_path(pid).unlink(missing_ok=True)

    def remove_source(self, sid: int):
        for r in self.store.q("SELECT id FROM photos WHERE source_id=?", (sid,)):
            self.remove_photo(r["id"])
        self.store.x("DELETE FROM sources WHERE id=?", (sid,))
        self.index.reload()
        self.index.cluster()

    # ------------------------------------------------------------ one photo
    def _process(self, pid: int, data: bytes, keep: bool, taken: float | None = None):
        """Find faces in one photo. Drive photos are analysed in memory and never stored:
        the studio shows them straight from Drive. Only photos from a folder on this
        computer keep a preview + thumbnail here (a browser can't open local files)."""
        img = Image.open(io.BytesIO(data))
        taken = exif_time(img) or taken
        img = ImageOps.exif_transpose(img).convert("RGB")
        W, H = img.size
        prev = img
        if max(W, H) > PREVIEW:
            prev = img.copy()
            prev.thumbnail((PREVIEW, PREVIEW), Image.LANCZOS)
        if keep:
            prev.save(self.preview_path(pid), "JPEG", quality=86, optimize=True)
            th = prev.copy()
            th.thumbnail((THUMB, THUMB), Image.LANCZOS)
            th.save(self.thumb_path(pid), "JPEG", quality=80, optimize=True)

        bgr = np.ascontiguousarray(np.asarray(prev)[:, :, ::-1])
        faces = self.engine.analyse(bgr)
        pw, ph = prev.size
        rows = [(float(f.box[0] / pw), float(f.box[1] / ph), float(f.box[2] / pw), float(f.box[3] / ph),
                 f.score, f.size, f.embedding, f.embedding_s, f.age) for f in faces if f.embedding is not None]
        sharp = sharpness(bgr, [f.box for f in faces if f.score >= 0.6])
        tags = None
        if self.tagger is not None:
            try:
                tags = ",".join(str(t) for t in self.tagger.tags(prev))
            except Exception:
                traceback.print_exc()
        ids = self.store.add_faces(pid, rows)
        self.store.x("UPDATE photos SET status='done', error=NULL, w=?, h=?, nfaces=?, sharp=?, dhash=?, tags=?, "
                     "taken=COALESCE(taken, ?) WHERE id=?", (W, H, len(ids), sharp, dhash(bgr), tags, taken, pid))

    # ------------------------------------------------------------ selfies
    def analyse_upload(self, data: bytes):
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
        img.thumbnail((PREVIEW, PREVIEW), Image.LANCZOS)
        bgr = np.ascontiguousarray(np.asarray(img)[:, :, ::-1])
        faces = self.engine.analyse(bgr, min_size=24)
        return img, faces

    def wipe_cache(self):
        shutil.rmtree(self.cache, ignore_errors=True)
