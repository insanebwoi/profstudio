"""In-memory face index: matching a face against every photo, and grouping faces into people."""
from __future__ import annotations

import threading

import numpy as np

from .store import Store

# Cosine similarity of ArcFace (w600k_r50) embeddings.
LEVELS = {"strict": 0.50, "balanced": 0.40, "loose": 0.32}
MIN_SEARCH_SIZE = 24      # faces smaller than this (preview px) are too blurry to match on
SMALL_FACE = 48           # small faces need a slightly higher score to count
CLUSTER_SIZE = 40
CLUSTER_SCORE = 0.65
SMALL_ANCHOR = 0.50       # small-model score that counts as a sure match (calibrated on event photos)
SMALL_SHIFT = 0.0         # small-model score minus this ≈ accurate-model score
MINOR_AGE = 13            # faces that clearly look like young children never show up in public search
                          # (the age model reads 10-13 year olds as older: hide those with Hide from public)


class FaceIndex:
    def __init__(self, store: Store):
        self.store = store
        self.lock = threading.RLock()
        self.reload()

    def reload(self) -> None:
        ids, pids, score, size, emb, emb_s, age = self.store.all_faces()
        with self.lock:
            self.ids, self.pids, self.score, self.size, self.emb = ids, pids, score, size, emb
            self.emb_s = emb_s
            self.minor = (age >= 0) & (age < MINOR_AGE)
            self.row = {int(f): i for i, f in enumerate(ids)}
            self.usable = (size >= MIN_SEARCH_SIZE) & (score >= 0.5)
            # small or uncertain faces must clear a higher bar
            self.penalty = np.where(size < SMALL_FACE, 0.06, 0.0).astype(np.float32)

    def __len__(self) -> int:
        return len(self.ids)

    def embedding(self, face_id: int) -> np.ndarray | None:
        i = self.row.get(int(face_id))
        return None if i is None else self.emb[i]

    # ------------------------------------------------------------ matching
    def scores(self, q: np.ndarray, expand: bool = True) -> np.ndarray:
        """Similarity of every indexed face to q. With expand, the strongest matches are
        averaged into the query and searched again, which finds the same person at harder
        angles and lighting (query expansion)."""
        s = self.emb @ q
        if expand and len(s):
            strong = np.where((s >= 0.55) & self.usable)[0]
            if len(strong) >= 2:
                top = strong[np.argsort(-s[strong])[:24]]
                q2 = q + self.emb[top].mean(0)
                q2 /= np.linalg.norm(q2)
                s = np.maximum(s, self.emb @ q2 * 0.97)
        return s

    def scores_small(self, q: np.ndarray) -> np.ndarray:
        """A phone selfie (small model): find the strongest small-model matches, then
        continue in the accurate space from those faces."""
        s = self.emb_s @ q
        if not len(s):
            return s
        strong = np.where((s >= SMALL_ANCHOR) & self.usable)[0]
        strong = strong[np.argsort(-s[strong])[:12]]
        # map the small-model score onto the accurate scale for thresholds and display
        out = (s - SMALL_SHIFT).astype(np.float32)
        if len(strong):
            q2 = self.emb[strong].mean(0)
            q2 /= np.linalg.norm(q2)
            out = np.maximum(out, self.emb @ q2 * 0.95)
        return out

    def match(self, q: np.ndarray, threshold: float, exclude_photo: int | None = None,
              exclude_face: int | None = None, small: bool = False, public: bool = False) -> list[dict]:
        """Best-matching face per photo, strongest first. `public` leaves out children."""
        with self.lock:
            if not len(self.ids):
                return []
            s = self.scores_small(q) if small else self.scores(q)
            ok = self.usable & (s >= threshold + self.penalty)
            if public:
                ok &= ~self.minor
            if exclude_face is not None and int(exclude_face) in self.row:
                ok[self.row[int(exclude_face)]] = False
            idx = np.where(ok)[0]
            idx = idx[np.argsort(-s[idx])]
            seen, out = set(), []
            for i in idx:
                p = int(self.pids[i])
                if p in seen or p == exclude_photo:
                    continue
                seen.add(p)
                out.append({"photo": p, "face": int(self.ids[i]), "score": round(float(s[i]), 3)})
            return out

    def match_all(self, qs: list[np.ndarray], threshold: float, exclude_photo: int | None = None,
                  small: bool = False, public: bool = False) -> list[dict]:
        """Photos in which every one of the query faces appears (people together)."""
        sets = []
        best: dict[int, float] = {}
        for q in qs:
            m = self.match(q, threshold, exclude_photo, small=small, public=public)
            sets.append({r["photo"] for r in m})
            for r in m:
                best[r["photo"]] = min(best.get(r["photo"], 1.0), r["score"])
        if not sets:
            return []
        common = set.intersection(*sets)
        return sorted(({"photo": p, "score": best[p]} for p in common), key=lambda r: -r["score"])

    # ------------------------------------------------------------ people
    def cluster(self) -> int:
        """Group faces into people. Returns the number of people found (2+ photos)."""
        with self.lock:
            n = len(self.ids)
            person = np.full(n, -1, np.int64)
            if n == 0:
                self._save_people(person, np.zeros((0, 512), np.float32))
                return 0
            good = np.where((self.size >= CLUSTER_SIZE) & (self.score >= CLUSTER_SCORE))[0]
            good = good[np.argsort(-(self.size[good] * self.score[good]))]
            sums = np.zeros((len(good) + 1, 512), np.float32)
            cent = np.zeros_like(sums)
            k = 0
            for i in good:
                e = self.emb[i]
                if k:
                    sims = cent[:k] @ e
                    j = int(sims.argmax())
                    if sims[j] >= 0.50:
                        person[i] = j
                        sums[j] += e
                        cent[j] = sums[j] / np.linalg.norm(sums[j])
                        continue
                person[i] = k
                sums[k] = e
                cent[k] = e
                k += 1
            cent = cent[:k]
            # merge people whose average faces are clearly the same person
            parent = list(range(k))

            def find(a):
                while parent[a] != a:
                    parent[a] = parent[parent[a]]
                    a = parent[a]
                return a
            if k > 1:
                for a in range(0, k, 512):
                    sim = cent[a:a + 512] @ cent.T
                    for x, y in zip(*np.where(sim >= 0.58)):
                        x += a
                        if x < y:
                            ra, rb = find(x), find(int(y))
                            if ra != rb:
                                parent[rb] = ra
            remap = np.array([find(j) for j in range(k)], np.int64) if k else np.zeros(0, np.int64)
            has = person >= 0
            person[has] = remap[person[has]]
            # recompute centroids, then attach the smaller / blurrier faces to them
            roots = np.unique(person[has])
            cmap = {int(r): c for c, r in enumerate(roots)}
            C = np.zeros((len(roots), 512), np.float32)
            for i in np.where(has)[0]:
                C[cmap[int(person[i])]] += self.emb[i]
            if len(roots):
                C /= np.linalg.norm(C, axis=1, keepdims=True)
                person[has] = np.array([cmap[int(p)] for p in person[has]])
                rest = np.where(~has & self.usable)[0]
                if len(rest):
                    sims = self.emb[rest] @ C.T
                    j = sims.argmax(1)
                    ok = sims[np.arange(len(rest)), j] >= 0.45 + self.penalty[rest]
                    person[rest[ok]] = j[ok]
            return self._save_people(person, C)

    def _save_people(self, person: np.ndarray, C: np.ndarray) -> int:
        st = self.store
        # people seen in a single photo are not worth listing
        keep = {}
        for c in range(len(C)):
            rows = np.where(person == c)[0]
            photos = np.unique(self.pids[rows])
            if len(photos) >= 2:
                q = self.size[rows] * self.score[rows]
                keep[c] = (rows, len(photos), int(self.ids[rows[int(q.argmax())]]))
        order = sorted(keep, key=lambda c: -keep[c][1])
        names = st.q("SELECT name, emb FROM names")
        anchors = [(r["name"], np.frombuffer(r["emb"], np.float32)) for r in names]
        with st.lock:
            st.db.execute("BEGIN")
            st.db.execute("DELETE FROM persons")
            st.db.execute("UPDATE faces SET person_id=NULL")
            used = set()
            for rank, c in enumerate(order, 1):
                rows, nph, cover = keep[c]
                name = None
                for ai, (nm, ae) in enumerate(anchors):
                    if ai not in used and float(C[c] @ ae) >= 0.55:
                        name = nm
                        used.add(ai)
                        break
                st.db.execute("INSERT INTO persons(id,name,cover_face,nfaces,nphotos) VALUES(?,?,?,?,?)",
                              (rank, name, cover, len(rows), nph))
                st.db.executemany("UPDATE faces SET person_id=? WHERE id=?",
                                  [(rank, int(self.ids[i])) for i in rows])
            st.db.execute("COMMIT")
        self.centroids = {rank: C[c] for rank, c in enumerate(order, 1)}
        return len(order)

    def person_centroid(self, pid: int) -> np.ndarray | None:
        c = getattr(self, "centroids", {}).get(int(pid))
        if c is not None:
            return c
        rows = self.store.q("SELECT id FROM faces WHERE person_id=?", (pid,))
        es = [self.embedding(r["id"]) for r in rows]
        es = [e for e in es if e is not None]
        if not es:
            return None
        m = np.mean(es, 0)
        return m / np.linalg.norm(m)
