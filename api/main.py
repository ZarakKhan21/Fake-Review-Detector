"""Fake Review Detector API.

Run from the project root:
  .venv/Scripts/uvicorn api.main:app --reload
Docs: http://127.0.0.1:8000/docs
"""

from __future__ import annotations

import csv
import io
import json
import os
from collections import defaultdict
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import db
from .model import FAKE_FROM, GENUINE_UNTIL, ReviewModel, verdict

DATA = Path(__file__).resolve().parent / "data"
WEB_DIST = Path(__file__).resolve().parent.parent / "web" / "dist"

MAX_TEXT_CHARS = 5000
MAX_UPLOAD_BYTES = 2 * 1024 * 1024
MAX_ROWS = 2000
TEXT_COLUMNS = ("review", "text", "review_text", "text_", "body", "content", "comment")

state: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    model = ReviewModel()
    store = json.loads((DATA / "demo_store.json").read_text(encoding="utf-8"))["reviews"]
    probs = model.probabilities([r["text"] for r in store])
    for r, p in zip(store, probs):
        r["fake_probability"] = round(float(p), 4)
        r["verdict"] = verdict(float(p))
    state.update(
        model=model,
        store=store,
        examples=json.loads((DATA / "examples.json").read_text(encoding="utf-8")),
    )
    yield
    state.clear()


app = FastAPI(title="Fake Review Detector API", version="1.0.0", lifespan=lifespan)

origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
if origins:
    app.add_middleware(
        CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"]
    )


class ReviewIn(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT_CHARS)


def clean(text: str) -> str:
    text = text.strip()
    if len(text.split()) < 3:
        raise HTTPException(422, "Please enter at least 3 words so there is something to analyse.")
    return text


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/model")
def model_info():
    m = state["model"].metrics
    return {
        **m,
        "thresholds": {"likely_fake_from": FAKE_FROM, "likely_genuine_until": GENUINE_UNTIL},
    }


@app.get("/api/examples")
def examples():
    return state["examples"]


@app.post("/api/predict")
def predict(review: ReviewIn):
    text = clean(review.text)
    model: ReviewModel = state["model"]
    p = float(model.probabilities([text])[0])
    v = verdict(p)
    db.add(text, p, v)
    return {
        "fake_probability": round(p, 4),
        "verdict": v,
        "word_count": len(text.split()),
        **model.explain(text),
    }


@app.post("/api/predict-batch")
async def predict_batch(file: UploadFile):
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File is larger than 2 MB.")
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        content = raw.decode("latin-1")

    reader = csv.DictReader(io.StringIO(content))
    if not reader.fieldnames:
        raise HTTPException(422, "The file is empty or is not a CSV.")
    lower = {f.lower().strip(): f for f in reader.fieldnames if f}
    column = next((lower[c] for c in TEXT_COLUMNS if c in lower), None)
    if column is None:
        raise HTTPException(
            422,
            f"Could not find a review column. Name it one of: {', '.join(TEXT_COLUMNS)}.",
        )

    rows = []
    for i, row in enumerate(reader, start=1):
        if i > MAX_ROWS:
            raise HTTPException(413, f"Please upload at most {MAX_ROWS:,} reviews at a time.")
        text = (row.get(column) or "").strip()
        if text:
            rows.append({"row": i, "text": text[:MAX_TEXT_CHARS]})
    if not rows:
        raise HTTPException(422, f"The column '{column}' has no reviews in it.")

    probs = state["model"].probabilities([r["text"] for r in rows])
    for r, p in zip(rows, probs):
        r["fake_probability"] = round(float(p), 4)
        r["verdict"] = verdict(float(p))

    counts = defaultdict(int)
    for r in rows:
        counts[r["verdict"]] += 1
    return {"column": column, "total": len(rows), "counts": counts, "results": rows}


@app.get("/api/store")
def store():
    reviews = state["store"]
    by_cat: dict[str, dict] = {}
    for r in reviews:
        c = by_cat.setdefault(
            r["category"],
            {"category": r["category"], "reviews": 0, "flagged": 0, "actual_fake": 0,
             "caught": 0, "false_alarms": 0},
        )
        flagged = r["verdict"] == "likely_fake"
        c["reviews"] += 1
        c["flagged"] += flagged
        c["actual_fake"] += r["is_fake"]
        c["caught"] += flagged and r["is_fake"]
        c["false_alarms"] += flagged and not r["is_fake"]

    categories = sorted(by_cat.values(), key=lambda c: c["flagged"] / c["reviews"], reverse=True)
    for c in categories:
        c["flagged_share"] = round(c["flagged"] / c["reviews"], 4)

    totals = {k: sum(c[k] for c in categories) for k in
              ("reviews", "flagged", "actual_fake", "caught", "false_alarms")}
    return {"totals": totals, "categories": categories, "reviews": reviews}


@app.get("/api/history")
def history(limit: int = Query(10, ge=1, le=50)):
    return db.recent(limit)


@app.delete("/api/history", status_code=204)
def clear_history():
    db.clear()


# In production the built React app is served from the same server.
if WEB_DIST.is_dir():
    app.mount("/", StaticFiles(directory=WEB_DIST, html=True), name="web")
