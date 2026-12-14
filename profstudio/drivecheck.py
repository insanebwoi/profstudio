"""Quick check: has anything changed in the Drive folders since site-data/ was made?

    python -m profstudio.drivecheck [site-data]

Needs only httpx (no face models), so the hourly GitHub Action stays cheap when
nothing is new. Prints `changed=true|false` (also to $GITHUB_OUTPUT).
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from .sources import DriveSource

ROOT = Path(__file__).resolve().parent.parent


def main(site: Path) -> bool:
    idx = json.loads((site / "index.json").read_text())
    cols = idx["pcols"]
    have = {}
    for p in idx["photos"]:
        d = dict(zip(cols, p))
        have[d["key"]] = d["ver"]
    have.update(idx.get("errors") or {})
    seen, new, changed = set(), [], []
    for s in idx.get("sources", []):
        try:
            items = list(DriveSource(s["ref"]).list())
        except Exception as e:
            print(f"! {s['label']}: {e}")
            continue
        for it in items:
            if it.key in seen:          # the same photo in two shared folders counts once
                continue
            seen.add(it.key)
            if it.key not in have:
                new.append(it.name)
            elif have[it.key] != it.version:
                changed.append(it.name)
    gone = [k for k in have if k not in seen]
    is_changed = bool(new or changed or gone)
    print(f"{len(seen)} photos in Drive: {len(new)} new, {len(changed)} changed, {len(gone)} removed")
    print(f"changed={'true' if is_changed else 'false'}")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write(f"changed={'true' if is_changed else 'false'}\n")
    return is_changed


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "site-data")
