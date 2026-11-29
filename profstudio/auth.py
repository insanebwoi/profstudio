"""Team login: one username + password, kept in .env (never in git).

The password is stored only as a salted PBKDF2 hash in the cloud export; sessions are
signed cookies (HMAC), so the Vercel functions need no database.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
import time
from pathlib import Path

COOKIE = "ps_session"
SESSION_DAYS = 30
ITER = 120_000


def _read_env(path: Path) -> dict:
    env = {}
    if path.exists():
        for line in path.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def load_credentials(env_path: Path) -> dict:
    """Username/password from .env; created with a random password on first run."""
    env = _read_env(env_path)
    changed = False
    if not env.get("PROFSTUDIO_USER"):
        env["PROFSTUDIO_USER"] = "profcon"
        changed = True
    if not env.get("PROFSTUDIO_PASS"):
        env["PROFSTUDIO_PASS"] = secrets.token_urlsafe(9)
        changed = True
    if not env.get("PROFSTUDIO_SECRET"):
        env["PROFSTUDIO_SECRET"] = secrets.token_hex(32)
        changed = True
    if changed:
        lines = [l for l in (env_path.read_text().splitlines() if env_path.exists() else [])
                 if l.split("=", 1)[0].strip() not in ("PROFSTUDIO_USER", "PROFSTUDIO_PASS", "PROFSTUDIO_SECRET")]
        lines += [f"PROFSTUDIO_USER={env['PROFSTUDIO_USER']}", f"PROFSTUDIO_PASS={env['PROFSTUDIO_PASS']}",
                  f"PROFSTUDIO_SECRET={env['PROFSTUDIO_SECRET']}"]
        env_path.write_text("\n".join(lines) + "\n")
        os.chmod(env_path, 0o600)
    salt = hashlib.sha256(env["PROFSTUDIO_SECRET"].encode()).hexdigest()[:32]
    return {
        "user": env["PROFSTUDIO_USER"],
        "salt": salt,
        "iter": ITER,
        "hash": hash_password(env["PROFSTUDIO_PASS"], salt),
        "secret": env["PROFSTUDIO_SECRET"],
    }


def hash_password(password: str, salt: str, iterations: int = ITER) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), iterations).hex()


def verify(user: str, password: str, creds: dict) -> bool:
    ok_user = hmac.compare_digest(user.strip().lower(), creds["user"].lower())
    ok_pass = hmac.compare_digest(hash_password(password, creds["salt"], creds["iter"]), creds["hash"])
    return ok_user and ok_pass


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def make_session(user: str, secret: str) -> str:
    body = f"{user}|{int(time.time()) + SESSION_DAYS * 86400}"
    sig = hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()
    return f"{_b64(body.encode())}.{_b64(sig)}"


def check_session(token: str | None, secret: str) -> str | None:
    if not token or "." not in token:
        return None
    try:
        b, s = token.split(".", 1)
        body = base64.urlsafe_b64decode(b + "=" * (-len(b) % 4)).decode()
        sig = base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
    except Exception:
        return None
    good = hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(sig, good):
        return None
    user, exp = body.rsplit("|", 1)
    return user if int(exp) > time.time() else None
