"""Best shots: how sharp a photo is, and which photos are near-copies of each other
(bursts, the same pose shot twice). Used for the team's "Best shots" view."""
from __future__ import annotations

import cv2
import numpy as np


def sharpness(bgr: np.ndarray, boxes: list) -> float:
    """Variance of the Laplacian (higher = sharper). Measured on the biggest face when there
    is a clear one (that is what has to be in focus), else on the whole photo."""
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    big = max(boxes, key=lambda b: (b[2] - b[0]) * (b[3] - b[1]), default=None)
    if big is not None and min(big[2] - big[0], big[3] - big[1]) >= 60:
        x1, y1, x2, y2 = (int(v) for v in big)
        crop = cv2.resize(gray[max(0, y1):y2, max(0, x1):x2], (160, 160), interpolation=cv2.INTER_AREA)
    else:
        k = 1024 / max(gray.shape)
        crop = cv2.resize(gray, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else gray
    return float(cv2.Laplacian(crop, cv2.CV_64F).var())


def dhash(bgr: np.ndarray) -> str:
    """64-bit difference hash: near-identical photos differ in only a few bits."""
    g = cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY), (9, 8), interpolation=cv2.INTER_AREA)
    bits = (g[:, 1:] > g[:, :-1]).flatten()
    return f"{int(''.join('1' if b else '0' for b in bits), 2):016x}"


def _ham(a: int, b: int) -> int:
    return bin(a ^ b).count("1")


def best_shots(photos: list[dict]) -> dict[int, dict]:
    """photos: dicts with id, dhash, sharp, folder, taken, nfaces.
    Returns id -> {grp, best, blur, q}: near-copies share a group, the sharpest is `best`,
    `blur` marks photos whose main face is far softer than usual (only measured when there is a
    clear face: dark crowd and stage shots score low without being blurry), q is a 0-100 score."""
    out: dict[int, dict] = {}
    ok = [p for p in photos if p.get("dhash")]
    sharp = np.array([max(1.0, p.get("sharp") or 1.0) for p in ok])
    if len(ok):
        logs = np.log(sharp)
        fb = np.array([bool(p.get("fb", True)) for p in ok])
        med = float(np.median(logs[fb])) if fb.any() else float(np.median(logs))
        rank = logs.argsort().argsort() / max(1, len(ok) - 1)
    parent = list(range(len(ok)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    hs = [int(p["dhash"], 16) for p in ok]
    # compare photos of the same folder, close in time (or in file order when no time is known)
    order = sorted(range(len(ok)), key=lambda i: (ok[i].get("folder") or "", ok[i].get("taken") or 0, _natural(ok[i])))
    for a_i, a in enumerate(order):
        for b in order[a_i + 1:a_i + 25]:
            pa, pb = ok[a], ok[b]
            if (pa.get("folder") or "") != (pb.get("folder") or ""):
                break
            if pa.get("taken") and pb.get("taken") and abs(pa["taken"] - pb["taken"]) > 180:
                continue
            if _ham(hs[a], hs[b]) <= 10:
                ra, rb = find(a), find(b)
                if ra != rb:
                    parent[rb] = ra
    groups: dict[int, list[int]] = {}
    for i in range(len(ok)):
        groups.setdefault(find(i), []).append(i)
    for g, members in groups.items():
        best = max(members, key=lambda i: sharp[i])
        for i in members:
            p = ok[i]
            out[p["id"]] = {
                "grp": ok[g]["id"] if len(members) > 1 else 0,
                "best": 1 if i == best else 0,
                "blur": 1 if fb[i] and np.log(sharp[i]) < med - 2.5 else 0,
                "q": int(round(rank[i] * 100)),
            }
    return out


def _natural(p) -> tuple:
    import re
    name = p.get("name") or ""
    return tuple(int(t) if t.isdigit() else t for t in re.split(r"(\d+)", name))
