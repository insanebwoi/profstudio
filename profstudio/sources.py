"""Photo sources: a local folder, or a shared Google Drive folder.

Google Drive works in two ways:
  * With GOOGLE_API_KEY set (Drive API v3, recommended, no file limits).
  * Without a key, by reading Drive's public "embedded folder view" page.
In both cases the folder must be shared as "Anyone with the link can view".
"""
from __future__ import annotations

import html
import os
import re
import calendar
import time
from dataclasses import dataclass, field
from pathlib import Path

import httpx

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".tif", ".tiff", ".bmp"}
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/130.0 Safari/537.36"}


@dataclass
class Item:
    key: str
    name: str
    folder: str = ""
    version: str = ""
    link: str = ""
    taken: float | None = None
    extra: dict = field(default_factory=dict)


class SourceError(Exception):
    pass


# ---------------------------------------------------------------- local
class LocalSource:
    kind = "local"

    def __init__(self, ref: str):
        self.root = Path(ref).expanduser()

    @staticmethod
    def parse(text: str) -> tuple[str, str]:
        p = Path(text.strip().strip('"').strip("'")).expanduser()
        if not p.is_dir():
            raise SourceError(f"Folder not found: {p}")
        return str(p.resolve()), p.name

    def list(self):
        if not self.root.is_dir():
            raise SourceError(f"Folder not found: {self.root}")
        for dirpath, dirnames, filenames in os.walk(self.root):
            dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
            for fn in sorted(filenames):
                if fn.startswith(".") or Path(fn).suffix.lower() not in IMAGE_EXT:
                    continue
                p = Path(dirpath) / fn
                try:
                    st = p.stat()
                except OSError:
                    continue
                rel = str(Path(dirpath).relative_to(self.root))
                yield Item(key=str(p), name=fn, folder="" if rel == "." else rel,
                           version=f"{int(st.st_mtime)}-{st.st_size}")

    def fetch(self, key: str) -> bytes:
        return Path(key).read_bytes()

    def original(self, key: str):
        return ("file", key)


# ---------------------------------------------------------------- drive
FOLDER_RE = [
    re.compile(r"/folders/([A-Za-z0-9_-]{10,})"),
    re.compile(r"[?&]id=([A-Za-z0-9_-]{10,})"),
    re.compile(r"^([A-Za-z0-9_-]{20,})$"),
]


class DriveSource:
    kind = "drive"

    def __init__(self, ref: str):
        self.folder_id = ref
        self.key = os.environ.get("GOOGLE_API_KEY", "").strip()
        self.http = httpx.Client(headers=UA, timeout=60, follow_redirects=True)

    @staticmethod
    def parse(text: str) -> tuple[str, str]:
        text = text.strip()
        for rx in FOLDER_RE:
            m = rx.search(text)
            if m:
                return m.group(1), "Google Drive folder"
        raise SourceError("That doesn't look like a Google Drive folder link.")

    # ----- listing
    def list(self):
        if self.key:
            yield from self._list_api(self.folder_id, "")
        else:
            yield from self._list_embedded(self.folder_id, "", set())

    def folder_name(self) -> str | None:
        try:
            if self.key:
                r = self.http.get(f"https://www.googleapis.com/drive/v3/files/{self.folder_id}",
                                  params={"key": self.key, "fields": "name", "supportsAllDrives": "true"})
                if r.status_code == 200:
                    return r.json().get("name")
            r = self.http.get("https://drive.google.com/embeddedfolderview", params={"id": self.folder_id})
            m = re.search(r"<title>(.*?)</title>", r.text, re.S)
            if m:
                t = html.unescape(m.group(1)).strip()
                return re.sub(r"\s*[-–]\s*Google Drive\s*$", "", t) or None
        except httpx.HTTPError:
            pass
        return None

    def _list_api(self, folder_id: str, path: str):
        token = None
        while True:
            params = {
                "key": self.key,
                "q": f"'{folder_id}' in parents and trashed=false",
                "fields": "nextPageToken,files(id,name,mimeType,md5Checksum,modifiedTime,"
                          "imageMediaMetadata(time),size)",
                "pageSize": 1000,
                "supportsAllDrives": "true",
                "includeItemsFromAllDrives": "true",
            }
            if token:
                params["pageToken"] = token
            r = self.http.get("https://www.googleapis.com/drive/v3/files", params=params)
            if r.status_code != 200:
                raise SourceError(f"Drive API error {r.status_code}: {r.text[:200]}")
            data = r.json()
            for f in data.get("files", []):
                if f["mimeType"] == "application/vnd.google-apps.folder":
                    yield from self._list_api(f["id"], f"{path}/{f['name']}".strip("/"))
                elif f["mimeType"].startswith("image/") or Path(f["name"]).suffix.lower() in IMAGE_EXT:
                    taken = None
                    t = (f.get("imageMediaMetadata") or {}).get("time")
                    if t:
                        try:
                            taken = calendar.timegm(time.strptime(t, "%Y:%m:%d %H:%M:%S"))
                        except ValueError:
                            pass
                    yield Item(key=f["id"], name=f["name"], folder=path,
                               version=f.get("md5Checksum") or f.get("modifiedTime", ""),
                               link=f"https://drive.google.com/file/d/{f['id']}/view", taken=taken)
            token = data.get("nextPageToken")
            if not token:
                break


    def _list_embedded(self, folder_id: str, path: str, seen: set):
        if folder_id in seen:
            return
        seen.add(folder_id)
        r = self.http.get("https://drive.google.com/embeddedfolderview", params={"id": folder_id})
        if r.status_code != 200 or "flip-entry" not in r.text and "flip-entries" not in r.text:
            raise SourceError("Couldn't open the Drive folder. Share it as "
                              "\"Anyone with the link can view\" (or set GOOGLE_API_KEY).")
        for chunk in r.text.split('<div class="flip-entry" id="entry-')[1:]:
            m = re.match(r"([A-Za-z0-9_-]+)\"", chunk)
            if not m:
                continue
            fid = m.group(1)
            t = re.search(r'class="flip-entry-title">(.*?)</div>', chunk, re.S)
            name = html.unescape(t.group(1)).strip() if t else fid
            href = re.search(r'href="([^"]+)"', chunk)
            href = html.unescape(href.group(1)) if href else ""
            mod = re.search(r'flip-entry-last-modified"><div>(.*?)</div>', chunk)
            is_image = "/type/image/" in chunk[:3000] or Path(name).suffix.lower() in IMAGE_EXT
            if "/folders/" in href:
                yield from self._list_embedded(fid, f"{path}/{name}".strip("/"), seen)
            elif is_image:
                # No checksum in this view: name + modified date stand in for the version.
                yield Item(key=fid, name=name, folder=path,
                           version=f"{name}|{mod.group(1) if mod else ''}",
                           link=f"https://drive.google.com/file/d/{fid}/view")

    # ----- content
    def fetch(self, key: str) -> bytes:
        """A large rendition (2048 px) is plenty for faces and previews."""
        urls = [f"https://drive.google.com/thumbnail?id={key}&sz=w2048-h2048",
                f"https://lh3.googleusercontent.com/d/{key}=s2048"]
        last = None
        for u in urls:
            try:
                r = self.http.get(u)
                if r.status_code == 200 and r.headers.get("content-type", "").startswith("image/"):
                    return r.content
                last = f"HTTP {r.status_code}"
            except httpx.HTTPError as e:
                last = str(e)
        data = self.download(key)
        if data:
            return data
        raise SourceError(f"Couldn't download from Drive ({last})")

    def download(self, key: str) -> bytes | None:
        if self.key:
            r = self.http.get(f"https://www.googleapis.com/drive/v3/files/{key}",
                              params={"alt": "media", "key": self.key, "supportsAllDrives": "true"})
            if r.status_code == 200:
                return r.content
        r = self.http.get("https://drive.usercontent.google.com/download",
                          params={"id": key, "export": "download", "confirm": "t"})
        if r.status_code == 200 and not r.headers.get("content-type", "").startswith("text/html"):
            return r.content
        return None

    def original(self, key: str):
        return ("url", f"https://drive.usercontent.google.com/download?id={key}&export=download&confirm=t")

    def exif_taken(self, key: str) -> float | None:
        """Camera time from the start of the original file (only the first 128 KB is read)."""
        try:
            r = self.http.get(f"https://lh3.googleusercontent.com/d/{key}=s0", headers={"Range": "bytes=0-131071"})
            if r.status_code not in (200, 206):
                return None
            from PIL import Image
            import io
            ex = Image.open(io.BytesIO(r.content)).getexif()
            v = ex.get_ifd(0x8769).get(36867) or ex.get(306)
            return calendar.timegm(time.strptime(str(v).strip()[:19], "%Y:%m:%d %H:%M:%S")) if v else None
        except Exception:
            return None


def make_source(kind: str, ref: str):
    if kind == "local":
        return LocalSource(ref)
    if kind == "drive":
        return DriveSource(ref)
    raise SourceError(f"Unknown source kind {kind}")
