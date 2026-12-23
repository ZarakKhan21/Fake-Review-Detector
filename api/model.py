"""Loads the trained pipeline and turns its output into app-friendly results."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

import joblib
import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "ml" / "models" / "review_model.joblib"
METRICS_PATH = ROOT / "ml" / "models" / "metrics.json"

# Probability bands for the verdict shown to users.
FAKE_FROM = 0.65
GENUINE_UNTIL = 0.35

# Same token rule scikit-learn's TfidfVectorizer uses by default.
TOKEN = re.compile(r"(?u)\b\w\w+\b")


def verdict(p_fake: float) -> str:
    if p_fake >= FAKE_FROM:
        return "likely_fake"
    if p_fake <= GENUINE_UNTIL:
        return "likely_genuine"
    return "uncertain"


@dataclass
class Signal:
    phrase: str
    weight: float  # > 0 pushes towards fake, < 0 towards genuine


class ReviewModel:
    def __init__(self, model_path: Path = MODEL_PATH, metrics_path: Path = METRICS_PATH):
        self.pipeline = joblib.load(model_path)
        self.metrics = json.loads(metrics_path.read_text())

        union = self.pipeline.named_steps["features"]
        self.word_vec = dict(union.transformer_list)["word"]
        coef = self.pipeline.named_steps["clf"].coef_[0]
        n_words = len(self.word_vec.vocabulary_)
        # FeatureUnion stacks word features first, so the first n_words
        # coefficients belong to the word vectorizer.
        self.word_coef = coef[:n_words]
        self.vocab = self.word_vec.vocabulary_
        self.names = self.word_vec.get_feature_names_out()

    def probabilities(self, texts: list[str]) -> np.ndarray:
        """Probability that each review is fake."""
        return self.pipeline.predict_proba(texts)[:, 1]

    def explain(self, text: str, top: int = 6) -> dict:
        """Word-level reasons for one prediction.

        Each word/phrase contributes tfidf_value * coefficient to the score.
        Character patterns (spelling, punctuation) also count but are not
        listed, so these are the main *word* signals, not the full sum.
        """
        x = self.word_vec.transform([text]).tocoo()
        contrib = {int(j): float(v * self.word_coef[j]) for j, v in zip(x.col, x.data)}

        # Single filler words ("the", "is") are left out of the lists because
        # they tell a reader nothing; they still count in the highlights.
        ranked = sorted(
            ((j, w) for j, w in contrib.items() if self.names[j] not in ENGLISH_STOP_WORDS),
            key=lambda kv: kv[1],
        )
        towards_fake = [Signal(self.names[j], w) for j, w in reversed(ranked) if w > 0][:top]
        towards_genuine = [Signal(self.names[j], w) for j, w in ranked if w < 0][:top]

        # Per-word weights for highlighting: the word's own weight plus half
        # of each two-word phrase it is part of.
        matches = list(TOKEN.finditer(text))
        tokens = [m.group().lower() for m in matches]
        word_w = [contrib.get(self.vocab.get(t, -1), 0.0) for t in tokens]
        for i in range(len(tokens) - 1):
            j = self.vocab.get(f"{tokens[i]} {tokens[i + 1]}")
            if j is not None and j in contrib:
                word_w[i] += contrib[j] / 2
                word_w[i + 1] += contrib[j] / 2

        highlights = [
            {"start": m.start(), "end": m.end(), "weight": round(w, 4)}
            for m, w in zip(matches, word_w)
            if abs(w) >= 0.02
        ]
        return {
            "towards_fake": [s.__dict__ | {"weight": round(s.weight, 4)} for s in towards_fake],
            "towards_genuine": [s.__dict__ | {"weight": round(s.weight, 4)} for s in towards_genuine],
            "highlights": highlights,
        }
