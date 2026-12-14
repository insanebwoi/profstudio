"""Studio settings that the website also needs: photographer credits, the event schedule,
and the download frame. Kept in the settings table, exported with the index."""
from __future__ import annotations

import calendar
import json
import re
import time

from .store import Store

SCHEDULE_RE = re.compile(r"^\s*(\d{4}-\d{2}-\d{2})\s+(\d{1,2}[:.]\d{2})\s*[-–]\s*(\d{1,2}[:.]\d{2})\s+(.+?)\s*$")


def credits(store: Store) -> dict[str, str]:
    """{folder label: photographer}. A folder's credit also covers its subfolders."""
    try:
        return json.loads(store.get("credits", "{}") or "{}")
    except ValueError:
        return {}


def credit_for(folder: str | None, cr: dict[str, str]) -> str | None:
    folder = folder or ""
    best = None
    for f, name in cr.items():
        if name and (folder == f or folder.startswith(f + "/")) and (best is None or len(f) > len(best[0])):
            best = (f, name)
    return best[1] if best else None


def parse_schedule(text: str) -> list[dict]:
    """Lines like `2026-11-13 09:30-11:00 Opening session` → [{start, end, title}].
    Times are wall-clock (the same as camera times), stored as if UTC."""
    out = []
    for line in (text or "").splitlines():
        m = SCHEDULE_RE.match(line)
        if not m:
            continue
        day, a, b, title = m.groups()
        t = lambda hm: calendar.timegm(time.strptime(f"{day} {hm.replace('.', ':')}", "%Y-%m-%d %H:%M"))
        start, end = t(a), t(b)
        if end <= start:
            end += 86400
        out.append({"start": start, "end": end, "title": title[:80]})
    return sorted(out, key=lambda s: s["start"])


LINK_KEYS = ("instagram", "youtube", "website", "map", "whatsapp")


def links(store: Store) -> dict[str, str]:
    """The event's own links shown on the public Programme page."""
    try:
        d = json.loads(store.get("links", "{}") or "{}")
    except ValueError:
        d = {}
    return {k: d[k] for k in LINK_KEYS if d.get(k, "").startswith(("https://", "http://"))}


def highlights(store: Store) -> list[int]:
    """Photos the team picked for the public Highlights album (never the whole gallery)."""
    try:
        return [int(i) for i in json.loads(store.get("highlights", "[]") or "[]")][:HIGHLIGHTS_MAX]
    except (ValueError, TypeError):
        return []


HIGHLIGHTS_MAX = 120


def public_settings(store: Store) -> dict:
    return {
        "links": links(store),
        "about": store.get("about", "") or "",
        "highlights": highlights(store),
        "credits": credits(store),
        "schedule": parse_schedule(store.get("schedule", "")),
        "schedule_text": store.get("schedule", "") or "",
        "site_url": store.get("site_url", "") or "",
        "hide_minors": store.get("hide_minors", "1") != "0",
    }
