"""ProfStudio studio server (runs on the studio Mac).

Public visitors only get the face scan (Find me). The full gallery, click-a-photo
matching and People need the team username + password. Folders, sync and names can
only be changed from this computer. Drive photos are shown straight from Drive.
"""
from __future__ import annotations

import io
import os
import socket
import time
from pathlib import Path

import numpy as np
from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import auth
from .faces import FaceEngine
from .indexer import Indexer
from .search import LEVELS, MIN_SEARCH_SIZE, FaceIndex
from .sources import DriveSource, LocalSource, SourceError, make_source
from .store import Store

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(os.environ.get("PROFSTUDIO_DATA", ROOT / "data"))
MODELS = Path(os.environ.get("PROFSTUDIO_MODELS", ROOT / "models" / "buffalo_l"))
PORT = int(os.environ.get("PROFSTUDIO_PORT", "8765"))

store = Store(DATA / "profstudio.db")
engine = FaceEngine(MODELS)
index = FaceIndex(store)
indexer = Indexer(store, engine, index, DATA / "cache")
ENGINE_VERSION = "3"   # bump when detection/embedding changes: every photo is analysed again
if store.get("engine") != ENGINE_VERSION:
    store.x("UPDATE photos SET status='redo' WHERE status IN ('done','redo')")
    store.set("engine", ENGINE_VERSION)
    # v3: Drive photos are no longer kept on disk, and face crops are drawn from the photo
    import shutil
    store.x("UPDATE photos SET folder = (SELECT label FROM sources s WHERE s.id=photos.source_id) || "
            "CASE WHEN folder IS NULL OR folder='' THEN '' ELSE '/' || folder END "
            "WHERE folder IS NULL OR folder NOT LIKE (SELECT label FROM sources s WHERE s.id=photos.source_id) || '%'")
    shutil.rmtree(DATA / "cache" / "face", ignore_errors=True)
    for r in store.q("SELECT p.id FROM photos p JOIN sources s ON s.id=p.source_id WHERE s.kind='drive'"):
        indexer.thumb_path(r["id"]).unlink(missing_ok=True)
        indexer.preview_path(r["id"]).unlink(missing_ok=True)
if store.one("SELECT 1 FROM persons LIMIT 1") is None and len(index):
    index.cluster()
if store.one("SELECT 1 FROM sources LIMIT 1"):
    indexer.start()        # pick up anything added to the folders while the studio was closed

CREDS = auth.load_credentials(ROOT / ".env")
app = FastAPI(title="ProfStudio")


@app.middleware("http")
async def no_stale_app(request: Request, call_next):
    resp = await call_next(request)
    if not request.url.path.startswith(("/img/", "/fonts/", "/models/")):
        resp.headers.setdefault("Cache-Control", "no-cache")   # always revalidate the app itself
    return resp


# ---------------------------------------------------------------- access
def is_admin(req: Request) -> bool:
    host = req.client.host if req.client else ""
    return host in ("127.0.0.1", "::1", "localhost")


def is_team(req: Request) -> bool:
    return is_admin(req) or auth.check_session(req.cookies.get(auth.COOKIE), CREDS["secret"]) is not None


def need_team(req: Request):
    if not is_team(req):
        raise HTTPException(401, "Team login needed.")


def need_admin(req: Request):
    if not is_admin(req):
        raise HTTPException(403, "Only the studio computer can change this.")


def level(name: str | None) -> float:
    return LEVELS.get(name or "balanced", LEVELS["balanced"])


# ---------------------------------------------------------------- photos as the browser sees them
def photo_rows(ids) -> dict[int, dict]:
    ids = [int(i) for i in ids]
    out = {}
    for s in range(0, len(ids), 800):
        chunk = ids[s:s + 800]
        rows = store.q("SELECT p.id,p.w,p.h,p.name,p.folder,p.link,p.taken,p.nfaces,p.key,s.kind FROM photos p "
                       "JOIN sources s ON s.id=p.source_id "
                       f"WHERE p.id IN ({','.join('?' * len(chunk))})", tuple(chunk))
        for r in rows:
            out[r["id"]] = pub(r)
    return out


def pub(r) -> dict:
    """`u` + a pixel size = an image URL. Drive photos load straight from Google's image
    host (nothing is stored here); local-folder photos come from this server."""
    d = {k: r[k] for k in ("id", "w", "h", "name", "folder", "link", "taken", "nfaces")}
    if r["kind"] == "drive":
        d["u"] = f"https://lh3.googleusercontent.com/d/{r['key']}=s"
        d["o"] = f"https://lh3.googleusercontent.com/d/{r['key']}=s0"
    else:
        d["u"] = f"img/r/{r['id']}?s="
        d["o"] = f"img/original/{r['id']}"
    return d


def with_photos(matches: list[dict]) -> list[dict]:
    meta = photo_rows(m["photo"] for m in matches)
    return [{**meta[m["photo"]], **m} for m in matches if m["photo"] in meta]


def face_out(r) -> dict:
    return {"id": r["id"], "box": [r["x1"], r["y1"], r["x2"], r["y2"]], "score": round(r["score"], 3),
            "size": round(r["size"]), "person": r["person_id"],
            "name": r["pname"] if "pname" in r.keys() else None,
            "usable": r["size"] >= MIN_SEARCH_SIZE and r["score"] >= 0.5}


def lan_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))   # no packet is sent; this only picks the LAN interface
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


# ---------------------------------------------------------------- status + login
@app.get("/api/status")
def status(req: Request):
    team, admin = is_team(req), is_admin(req)
    out = {"mode": "local", "team": team, "admin": admin, "event": store.get("event", "Profcon"),
           "faces": len(index)}
    c = store.one("SELECT COUNT(*) n, SUM(status IN ('done','redo')) done, SUM(status='error') err, "
                  "SUM(status IN ('pending','redo')) pend FROM photos")
    out["indexed"] = c["done"] or 0
    if team:
        out |= {"photos": c["n"] or 0, "errors": c["err"] or 0, "pending": c["pend"] or 0,
                "people": store.one("SELECT COUNT(*) n FROM persons")["n"], "job": indexer.status}
    if admin:
        out |= {"sources": [dict(r) | {"photos": store.one("SELECT COUNT(*) n FROM photos WHERE source_id=?",
                                                            (r["id"],))["n"]}
                            for r in store.q("SELECT * FROM sources ORDER BY id")],
                "lan_url": f"http://{lan_ip()}:{PORT}", "auto_minutes": indexer.auto_minutes,
                "user": CREDS["user"]}
    return out


class LoginIn(BaseModel):
    user: str
    password: str


@app.post("/api/login")
def login(body: LoginIn, resp: Response):
    if not auth.verify(body.user, body.password, CREDS):
        time.sleep(0.6)
        raise HTTPException(401, "Wrong username or password.")
    resp.set_cookie(auth.COOKIE, auth.make_session(CREDS["user"], CREDS["secret"]),
                    max_age=auth.SESSION_DAYS * 86400, httponly=True, samesite="lax")
    return {"ok": True}


@app.post("/api/logout")
def logout(resp: Response):
    resp.delete_cookie(auth.COOKIE)
    return {"ok": True}


# ---------------------------------------------------------------- public face scan
class ScanIn(BaseModel):
    emb: list[float]
    lv: str = "balanced"


@app.post("/api/scan")
def scan(body: ScanIn):
    """The phone finds the face and turns it into numbers (small model); only those
    512 numbers come here, never the selfie."""
    q = np.asarray(body.emb, np.float32)
    if q.shape != (512,) or not np.isfinite(q).all():
        raise HTTPException(400, "Bad face data.")
    q /= np.linalg.norm(q) or 1
    m = index.match(q, level(body.lv), small=True)[:400]
    return {"matches": with_photos(m)}


# ---------------------------------------------------------------- sources (studio computer only)
class SourceIn(BaseModel):
    text: str


@app.post("/api/sources")
def add_source(body: SourceIn, req: Request):
    need_admin(req)
    t = body.text.strip()
    try:
        if "drive.google" in t or (len(t) > 20 and "/" not in t and " " not in t):
            ref, label = DriveSource.parse(t)
            label = DriveSource(ref).folder_name() or label
            sid = store.add_source("drive", ref, label, t)
        else:
            ref, label = LocalSource.parse(t)
            sid = store.add_source("local", ref, label, ref)
    except SourceError as e:
        raise HTTPException(400, str(e))
    indexer.start()
    return {"id": sid}


@app.delete("/api/sources/{sid}")
def del_source(sid: int, req: Request):
    need_admin(req)
    if indexer.busy():
        raise HTTPException(409, "Wait for the current sync to finish.")
    indexer.remove_source(sid)
    return {"ok": True}


@app.post("/api/sync")
def sync(req: Request):
    need_admin(req)
    indexer.start()
    return {"ok": True}


class SettingsIn(BaseModel):
    auto_minutes: float | None = None
    event: str | None = None


@app.post("/api/settings")
def settings(body: SettingsIn, req: Request):
    need_admin(req)
    if body.auto_minutes is not None:
        indexer.auto_minutes = max(0.0, body.auto_minutes)
        store.set("auto_minutes", indexer.auto_minutes)
    if body.event is not None:
        store.set("event", body.event.strip()[:80] or "Profcon")
    return {"ok": True}


# ---------------------------------------------------------------- gallery (team)
@app.get("/api/photos")
def photos(req: Request, offset: int = 0, limit: int = Query(120, le=500), folder: str | None = None,
           faces: str | None = None, sort: str = "taken"):
    need_team(req)
    where, args = ["p.status IN ('done','redo')"], []
    if folder:
        where.append("p.folder=?")
        args.append(folder)
    if faces == "with":
        where.append("p.nfaces>0")
    elif faces == "group":
        where.append("p.nfaces>=4")
    order = {"taken": "COALESCE(p.taken, p.added) DESC, p.id DESC", "name": "p.name, p.id",
             "added": "p.id DESC"}.get(sort, "p.id DESC")
    w = " AND ".join(where)
    total = store.one(f"SELECT COUNT(*) n FROM photos p WHERE {w}", tuple(args))["n"]
    rows = store.q(f"SELECT p.id,p.w,p.h,p.name,p.folder,p.link,p.taken,p.nfaces,p.key,s.kind FROM photos p "
                   f"JOIN sources s ON s.id=p.source_id WHERE {w} ORDER BY {order} LIMIT ? OFFSET ?",
                   tuple(args) + (limit, offset))
    return {"total": total, "items": [pub(r) for r in rows]}


@app.get("/api/folders")
def folders(req: Request):
    need_team(req)
    # a folder label = Drive folder name (+ subfolder), so Day 1 / Day 2 / Day 3 become filters
    rows = store.q("SELECT p.folder, COUNT(*) n FROM photos p WHERE p.status IN ('done','redo') "
                   "GROUP BY p.folder ORDER BY p.folder")
    return [dict(r) for r in rows]


@app.get("/api/photo/{pid}")
def photo(pid: int, req: Request):
    need_team(req)
    meta = photo_rows([pid]).get(pid)
    if not meta:
        raise HTTPException(404)
    fs = store.q("SELECT f.*, pe.name pname FROM faces f LEFT JOIN persons pe ON pe.id=f.person_id "
                 "WHERE photo_id=? ORDER BY (x2-x1)*(y2-y1) DESC", (pid,))
    return meta | {"faces": [face_out(f) for f in fs]}


@app.get("/api/match/photo/{pid}")
def match_photo(pid: int, req: Request, lv: str = "balanced", limit_faces: int = 16):
    """Click a photo: every person in it, and every other photo each of them is in."""
    need_team(req)
    if not store.one("SELECT 1 FROM photos WHERE id=?", (pid,)):
        raise HTTPException(404)
    t = level(lv)
    fs = store.q("SELECT f.*, pe.name pname FROM faces f LEFT JOIN persons pe ON pe.id=f.person_id "
                 "WHERE photo_id=? ORDER BY size DESC", (pid,))
    people, qs = [], []
    for f in fs:
        fo = face_out(f)
        if not fo["usable"] or len(people) >= limit_faces:
            continue
        e = index.embedding(f["id"])
        if e is None:
            continue
        m = index.match(e, t, exclude_photo=pid, exclude_face=f["id"])
        people.append(fo | {"count": len(m), "matches": with_photos(m)})
        if len(qs) < 6 and fo["size"] >= 40:
            qs.append(e)
    together = with_photos(index.match_all(qs, t, exclude_photo=pid)) if len(qs) >= 2 else []
    return {"photo": pid, "people": people, "together": together,
            "together_count": len(qs), "all_faces": len(fs)}


# ---------------------------------------------------------------- people (team)
def cover_of(face_id):
    r = store.one("SELECT f.photo_id, f.x1, f.y1, f.x2, f.y2 FROM faces f WHERE f.id=?", (face_id,))
    if not r:
        return None
    meta = photo_rows([r["photo_id"]]).get(r["photo_id"])
    return meta and {"u": meta["u"], "w": meta["w"], "h": meta["h"], "box": [r["x1"], r["y1"], r["x2"], r["y2"]]}


@app.get("/api/people")
def people(req: Request, limit: int = 600):
    need_team(req)
    rows = store.q("SELECT * FROM persons ORDER BY (name IS NULL), nphotos DESC LIMIT ?", (limit,))
    return [dict(r) | {"cover": cover_of(r["cover_face"])} for r in rows]


@app.get("/api/people/{pid}")
def person(pid: int, req: Request):
    need_team(req)
    p = store.one("SELECT * FROM persons WHERE id=?", (pid,))
    if not p:
        raise HTTPException(404)
    rows = store.q("SELECT photo_id, MAX(score) s, id FROM faces WHERE person_id=? GROUP BY photo_id "
                   "ORDER BY s DESC", (pid,))
    matches = [{"photo": r["photo_id"], "face": r["id"], "score": 1.0} for r in rows]
    return dict(p) | {"cover": cover_of(p["cover_face"]), "matches": with_photos(matches)}


class NameIn(BaseModel):
    name: str


@app.post("/api/people/{pid}/name")
def name_person(pid: int, body: NameIn, req: Request):
    need_admin(req)
    c = index.person_centroid(pid)
    if c is None:
        raise HTTPException(404)
    name = body.name.strip()[:80]
    for r in store.q("SELECT id, emb FROM names"):       # forget an earlier name for this person
        if float(np.frombuffer(r["emb"], np.float32) @ c) >= 0.55:
            store.x("DELETE FROM names WHERE id=?", (r["id"],))
    if name:
        store.x("INSERT INTO names(name, emb) VALUES(?,?)", (name, c.astype(np.float32).tobytes()))
    store.x("UPDATE persons SET name=? WHERE id=?", (name or None, pid))
    return {"ok": True}


# ---------------------------------------------------------------- local-folder images
CACHE_HDR = {"Cache-Control": "public, max-age=604800"}


@app.get("/img/r/{pid}")
def img_resized(pid: int, s: int = 520):
    p = indexer.thumb_path(pid) if s <= 520 else indexer.preview_path(pid)
    if not p.exists():
        p = indexer.preview_path(pid)
    if not p.exists():
        raise HTTPException(404)
    return FileResponse(p, media_type="image/jpeg", headers=CACHE_HDR)


@app.get("/img/original/{pid}")
def img_original(pid: int):
    r = store.one("SELECT p.key, p.name, s.kind, s.ref FROM photos p JOIN sources s ON s.id=p.source_id "
                  "WHERE p.id=?", (pid,))
    if not r:
        raise HTTPException(404)
    kind, val = make_source(r["kind"], r["ref"]).original(r["key"])
    if kind == "file" and Path(val).exists():
        return FileResponse(val, filename=r["name"])
    return RedirectResponse(val)


@app.get("/api/qr.svg")
def qr(url: str | None = None):
    import qrcode
    import qrcode.image.svg
    img = qrcode.make(url or f"http://{lan_ip()}:{PORT}", image_factory=qrcode.image.svg.SvgPathImage,
                      box_size=12, border=2)
    buf = io.BytesIO()
    img.save(buf)
    return Response(buf.getvalue(), media_type="image/svg+xml")


app.mount("/models", StaticFiles(directory=ROOT / "models" / "buffalo_s"), name="models")
app.mount("/", StaticFiles(directory=ROOT / "web", html=True), name="web")
