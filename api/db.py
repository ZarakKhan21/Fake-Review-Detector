"""Small SQLite store for the history of single-review checks."""

from __future__ import annotations

import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

DEFAULT_PATH = Path(__file__).resolve().parent / "data" / "history.db"
PREVIEW_CHARS = 140


def db_path() -> Path:
    return Path(os.environ.get("HISTORY_DB", DEFAULT_PATH))


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(db_path())
    conn.row_factory = sqlite3.Row
    return conn


def init() -> None:
    db_path().parent.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as conn, conn:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS checks (
                   id INTEGER PRIMARY KEY AUTOINCREMENT,
                   preview TEXT NOT NULL,
                   fake_probability REAL NOT NULL,
                   verdict TEXT NOT NULL,
                   created_at TEXT NOT NULL
               )"""
        )


def add(text: str, fake_probability: float, verdict: str) -> None:
    preview = " ".join(text.split())
    if len(preview) > PREVIEW_CHARS:
        preview = preview[: PREVIEW_CHARS - 1].rstrip() + "…"
    with closing(connect()) as conn, conn:
        conn.execute(
            "INSERT INTO checks (preview, fake_probability, verdict, created_at) VALUES (?, ?, ?, ?)",
            (preview, fake_probability, verdict, datetime.now(timezone.utc).isoformat()),
        )


def recent(limit: int) -> list[dict]:
    with closing(connect()) as conn:
        rows = conn.execute(
            "SELECT id, preview, fake_probability, verdict, created_at FROM checks ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def clear() -> None:
    with closing(connect()) as conn, conn:
        conn.execute("DELETE FROM checks")
