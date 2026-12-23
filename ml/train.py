"""Train the fake review classifier.

Compares a few TF-IDF + linear models, keeps the best one by F1 on a
held-out test set, and saves:
  ml/models/review_model.joblib   the fitted scikit-learn pipeline
  ml/models/metrics.json          scores for every model + the winner
  docs/confusion_matrix.png       confusion matrix of the winner

Run from the project root:
  .venv/Scripts/python ml/train.py
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "raw" / "fake_reviews_dataset.csv"
MODELS = ROOT / "ml" / "models"
DOCS = ROOT / "docs"
SEED = 42

# Label 1 = fake (computer-generated, "CG"), 0 = genuine (original, "OR").
LABELS = {"OR": 0, "CG": 1}


def load_data() -> pd.DataFrame:
    df = pd.read_csv(DATA)
    df = df.rename(columns={"text_": "text"})
    df = df.drop_duplicates(subset="text").reset_index(drop=True)
    df["y"] = df["label"].map(LABELS)
    return df


def split(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """The one train/test split used everywhere (training and demo data)."""
    train, test = train_test_split(
        df, test_size=0.2, stratify=df["y"], random_state=SEED
    )
    return train, test


def word_tfidf() -> TfidfVectorizer:
    return TfidfVectorizer(
        ngram_range=(1, 2), min_df=2, max_features=200_000, sublinear_tf=True
    )


def char_tfidf() -> TfidfVectorizer:
    return TfidfVectorizer(
        analyzer="char_wb", ngram_range=(3, 5), min_df=3, max_features=300_000,
        sublinear_tf=True,
    )


def candidates() -> dict[str, Pipeline]:
    return {
        "Logistic Regression (words)": Pipeline([
            ("features", word_tfidf()),
            ("clf", LogisticRegression(alpha=0.25, max_iter=2000)),
        ]),
        "Logistic Regression (words + characters)": Pipeline([
            ("features", FeatureUnion([("word", word_tfidf()), ("char", char_tfidf())])),
            ("clf", LogisticRegression(alpha=0.25, max_iter=3000)),
        ]),
        "Linear SVM (words + characters)": Pipeline([
            ("features", FeatureUnion([("word", word_tfidf()), ("char", char_tfidf())])),
            ("clf", LinearSVC(C=0.5)),
        ]),
    }


def scores(y_true, y_pred) -> dict[str, float]:
    return {
        "accuracy": round(accuracy_score(y_true, y_pred), 4),
        "precision": round(precision_score(y_true, y_pred), 4),
        "recall": round(recall_score(y_true, y_pred), 4),
        "f1": round(f1_score(y_true, y_pred), 4),
    }


def main() -> None:
    df = load_data()
    train, test = split(df)
    x_train, y_train = train["text"], train["y"]
    x_test, y_test = test["text"], test["y"]
    print(f"Train: {len(x_train):,}  Test: {len(x_test):,}")

    results = {}
    fitted = {}
    for name, pipe in candidates().items():
        start = time.time()
        pipe.fit(x_train, y_train)
        results[name] = scores(y_test, pipe.predict(x_test))
        results[name]["train_seconds"] = round(time.time() - start, 1)
        fitted[name] = pipe
        print(f"{name:45s} {results[name]}")

    # The API needs probabilities, so only models with predict_proba can win.
    usable = {n: r for n, r in results.items() if hasattr(fitted[n], "predict_proba")}
    best_name = max(usable, key=lambda n: usable[n]["f1"])
    best = fitted[best_name]
    print(f"\nBest model with probabilities: {best_name}")

    MODELS.mkdir(parents=True, exist_ok=True)
    DOCS.mkdir(parents=True, exist_ok=True)
    joblib.dump(best, MODELS / "review_model.joblib", compress=3)

    y_pred = best.predict(x_test)
    cm = confusion_matrix(y_test, y_pred)
    metrics = {
        "dataset": "Fake Reviews Dataset (Salminen et al., 2022)",
        "rows_after_dedup": len(df),
        "train_size": len(x_train),
        "test_size": len(x_test),
        "labels": {"0": "genuine (human-written)", "1": "fake (computer-generated)"},
        "best_model": best_name,
        "test_scores": results[best_name],
        "confusion_matrix": {"labels": ["genuine", "fake"], "matrix": cm.tolist()},
        "all_models": results,
    }
    (MODELS / "metrics.json").write_text(json.dumps(metrics, indent=2))

    fig, ax = plt.subplots(figsize=(4.6, 4))
    ConfusionMatrixDisplay(cm, display_labels=["Genuine", "Fake"]).plot(
        ax=ax, cmap="Oranges", colorbar=False, values_format=","
    )
    ax.set_title(f"Test set ({len(x_test):,} reviews)")
    fig.tight_layout()
    fig.savefig(DOCS / "confusion_matrix.png", dpi=150)
    print("Saved model, metrics.json and confusion_matrix.png")


if __name__ == "__main__":
    main()
