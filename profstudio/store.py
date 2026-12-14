"""SQLite storage for sources, photos, faces and people."""
from __future__ import annotations

import sqlite3
import threading
import time
from pathlib import Path

import numpy as np

SCHEMA = """
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,          -- local | drive
  ref TEXT NOT NULL,           -- folder path or Drive folder id
  label TEXT,
  url TEXT,
  added REAL,
  last_sync REAL,
  last_error TEXT,
  UNIQUE(kind, ref)
);
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY,
  source_id INTEGER NOT NULL,
  key TEXT NOT NULL,           -- path or Drive file id
  name TEXT,
  folder TEXT,
  version TEXT,
  w INTEGER, h INTEGER,
  taken REAL,
  status TEXT DEFAULT 'pending',   -- pending | done | error
  error TEXT,
  nfaces INTEGER DEFAULT 0,
  link TEXT,
  added REAL,
  UNIQUE(source_id, key)
);
CREATE INDEX IF NOT EXISTS photos_status ON photos(status);
CREATE TABLE IF NOT EXISTS faces (
  id INTEGER PRIMARY KEY,
  photo_id INTEGER NOT NULL,
  x1 REAL, y1 REAL, x2 REAL, y2 REAL,   -- 0..1 of the oriented photo
  score REAL,
  size REAL,                            -- face side in preview pixels
  emb BLOB NOT NULL,
  person_id INTEGER
);
CREATE INDEX IF NOT EXISTS faces_photo ON faces(photo_id);
CREATE INDEX IF NOT EXISTS faces_person ON faces(person_id);
CREATE TABLE IF NOT EXISTS persons (
  id INTEGER PRIMARY KEY,
  name TEXT,
  cover_face INTEGER,
  nfaces INTEGER,
  nphotos INTEGER
);
CREATE TABLE IF NOT EXISTS names (      -- names people gave to a person, kept across re-clustering
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  emb BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT);
"""


class Store:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(str(self.path), check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=NORMAL")
        self.db.executescript(SCHEMA)
        cols = {r[1] for r in self.db.execute("PRAGMA table_info(faces)")}
        if "emb_s" not in cols:      # small-model embedding (what phones compute for Find me)
            self.db.execute("ALTER TABLE faces ADD COLUMN emb_s BLOB")
        if "age" not in cols:        # estimated age (children are kept out of public search)
            self.db.execute("ALTER TABLE faces ADD COLUMN age REAL")
        pcols = {r[1] for r in self.db.execute("PRAGMA table_info(photos)")}
        for col, typ in (("sharp", "REAL"), ("dhash", "TEXT"), ("tags", "TEXT")):
            if col not in pcols:     # best shots (sharpness, near-copies) and word search
                self.db.execute(f"ALTER TABLE photos ADD COLUMN {col} {typ}")
        self.lock = threading.RLock()

    def q(self, sql: str, args: tuple = ()) -> list[sqlite3.Row]:
        with self.lock:
            return self.db.execute(sql, args).fetchall()

    def one(self, sql: str, args: tuple = ()):
        with self.lock:
            return self.db.execute(sql, args).fetchone()

    def x(self, sql: str, args: tuple = ()) -> int:
        with self.lock:
            cur = self.db.execute(sql, args)
            return cur.lastrowid

    def many(self, sql: str, rows: list[tuple]) -> None:
        with self.lock:
            self.db.execute("BEGIN")
            self.db.executemany(sql, rows)
            self.db.execute("COMMIT")

    # ---------- settings ----------
    def get(self, k: str, default=None):
        r = self.one("SELECT v FROM settings WHERE k=?", (k,))
        return r["v"] if r else default

    def set(self, k: str, v) -> None:
        self.x("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, str(v)))

    # ---------- sources ----------
    def add_source(self, kind: str, ref: str, label: str, url: str) -> int:
        r = self.one("SELECT id FROM sources WHERE kind=? AND ref=?", (kind, ref))
        if r:
            return r["id"]
        return self.x("INSERT INTO sources(kind,ref,label,url,added) VALUES(?,?,?,?,?)",
                      (kind, ref, label, url, time.time()))

    # ---------- faces ----------
    def add_faces(self, photo_id: int, rows: list[tuple]) -> list[int]:
        ids = []
        with self.lock:
            self.db.execute("BEGIN")
            self.db.execute("DELETE FROM faces WHERE photo_id=?", (photo_id,))
            for x1, y1, x2, y2, score, size, emb, emb_s, *rest in rows:
                age = rest[0] if rest else None
                fid = rest[1] if len(rest) > 1 else None      # kept when the index is rebuilt from site-data
                cur = self.db.execute(
                    "INSERT INTO faces(id,photo_id,x1,y1,x2,y2,score,size,emb,emb_s,age) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                    (fid, photo_id, x1, y1, x2, y2, score, size, emb.astype(np.float32).tobytes(),
                     None if emb_s is None else emb_s.astype(np.float32).tobytes(), age))
                ids.append(cur.lastrowid)
            self.db.execute("COMMIT")
        return ids

    def all_faces(self):
        rows = self.q("SELECT f.id, f.photo_id, f.score, f.size, f.emb, f.emb_s, f.age FROM faces f "
                      "JOIN photos p ON p.id=f.photo_id WHERE p.status IN ('done','redo') ORDER BY f.id")
        n = len(rows)
        ids = np.fromiter((r["id"] for r in rows), dtype=np.int64, count=n)
        pids = np.fromiter((r["photo_id"] for r in rows), dtype=np.int64, count=n)
        score = np.fromiter((r["score"] for r in rows), dtype=np.float32, count=n)
        size = np.fromiter((r["size"] for r in rows), dtype=np.float32, count=n)
        emb = (np.frombuffer(b"".join(r["emb"] for r in rows), dtype=np.float32).reshape(n, 512)
               if n else np.zeros((0, 512), np.float32))
        zero = bytes(512 * 4)
        emb_s = (np.frombuffer(b"".join(r["emb_s"] or zero for r in rows), dtype=np.float32).reshape(n, 512)
                 if n else np.zeros((0, 512), np.float32))
        age = np.fromiter((-1.0 if r["age"] is None else r["age"] for r in rows), dtype=np.float32, count=n)
        return ids, pids, score, size, emb, emb_s, age
