import json

import pytest
from fastapi.testclient import TestClient

from api.main import app


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    db_file = tmp_path_factory.mktemp("db") / "history.db"
    mp = pytest.MonkeyPatch()
    mp.setenv("HISTORY_DB", str(db_file))
    with TestClient(app) as c:
        yield c
    mp.undo()


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_model_info_has_scores(client):
    body = client.get("/api/model").json()
    assert body["test_scores"]["accuracy"] > 0.9
    assert body["thresholds"]["likely_fake_from"] == 0.65


def test_examples_are_classified_correctly(client):
    ex = client.get("/api/examples").json()
    fake = client.post("/api/predict", json={"text": ex["fake"]}).json()
    real = client.post("/api/predict", json={"text": ex["genuine"]}).json()
    assert fake["fake_probability"] > real["fake_probability"]
    assert fake["verdict"] == "likely_fake"
    assert real["verdict"] == "likely_genuine"


def test_predict_returns_explanation_with_valid_spans(client):
    text = "This is a great product. I love it and would buy it again for my kids!"
    body = client.post("/api/predict", json={"text": text}).json()
    assert 0 <= body["fake_probability"] <= 1
    assert body["verdict"] in {"likely_fake", "likely_genuine", "uncertain"}
    assert body["word_count"] == len(text.split())
    for h in body["highlights"]:
        word = text[h["start"]:h["end"]]
        assert word.isalnum() or "_" in word
    for s in body["towards_fake"]:
        assert s["weight"] > 0
    for s in body["towards_genuine"]:
        assert s["weight"] < 0


@pytest.mark.parametrize("text", ["", "too short"])
def test_predict_rejects_tiny_input(client, text):
    assert client.post("/api/predict", json={"text": text}).status_code == 422


def test_predict_rejects_huge_input(client):
    assert client.post("/api/predict", json={"text": "word " * 2000}).status_code == 422


def test_history_records_checks_and_can_be_cleared(client):
    client.post("/api/predict", json={"text": "History test review with several words in it."})
    recent = client.get("/api/history?limit=5").json()
    assert recent[0]["preview"].startswith("History test review")
    assert client.delete("/api/history").status_code == 204
    assert client.get("/api/history").json() == []


def test_batch_csv(client):
    csv = "id,Review\n1,Great quality and fast shipping. Would buy again.\n2,\n3,Terrible. It broke after two days of normal use.\n"
    res = client.post("/api/predict-batch", files={"file": ("r.csv", csv, "text/csv")})
    body = res.json()
    assert res.status_code == 200
    assert body["column"] == "Review"
    assert body["total"] == 2  # the empty row is skipped
    assert [r["row"] for r in body["results"]] == [1, 3]
    assert sum(body["counts"].values()) == 2


def test_batch_csv_without_review_column(client):
    res = client.post("/api/predict-batch", files={"file": ("r.csv", "a,b\n1,2\n", "text/csv")})
    assert res.status_code == 422
    assert "review column" in res.json()["detail"]


def test_batch_csv_too_many_rows(client):
    csv = "review\n" + "a fine product overall\n" * 2001
    res = client.post("/api/predict-batch", files={"file": ("r.csv", csv, "text/csv")})
    assert res.status_code == 413


def test_store_totals_match_reviews(client):
    body = client.get("/api/store").json()
    reviews = body["reviews"]
    assert body["totals"]["reviews"] == len(reviews) == 120
    assert body["totals"]["actual_fake"] == sum(r["is_fake"] for r in reviews)
    assert body["totals"]["flagged"] == sum(r["verdict"] == "likely_fake" for r in reviews)
    assert body["totals"]["caught"] + body["totals"]["false_alarms"] == body["totals"]["flagged"]
    json.dumps(body)  # serialisable
