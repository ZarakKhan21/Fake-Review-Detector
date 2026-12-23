"""Build the demo data shipped with the app, from the TEST split only.

Writes:
  api/data/demo_store.json     reviews for the store dashboard (with true labels)
  api/data/examples.json       one genuine and one fake example for the checker
  web/public/sample-reviews.csv  a small CSV for trying the bulk checker

Using test reviews only means the dashboard shows the model on reviews it
never saw during training.

Run from the project root:
  .venv/Scripts/python ml/make_demo_data.py
"""

from __future__ import annotations

import json
import random

import joblib
import pandas as pd

from train import ROOT, load_data, split

SEED = 7
CATEGORIES = 6
API_DATA = ROOT / "api" / "data"
SAMPLE_CSV = ROOT / "web" / "public" / "sample-reviews.csv"


def pretty_category(raw: str) -> str:
    # "Clothing_Shoes_and_Jewelry_5" -> "Clothing, Shoes & Jewelry"
    words = raw.removesuffix("_5").split("_")
    name = " ".join(words).replace(" and ", " & ")
    return name.replace("Clothing Shoes", "Clothing, Shoes")


def readable(text: str) -> bool:
    return 12 <= len(text.split()) <= 90


def main() -> None:
    _, test = split(load_data())
    test = test[test["text"].map(readable)]
    rng = random.Random(SEED)

    # A real store has mostly genuine reviews, so each category gets a
    # different, smaller share of fakes.
    categories = sorted(test["category"].unique())
    chosen = rng.sample(categories, CATEGORIES)
    reviews = []
    for i, cat in enumerate(chosen):
        rows = test[test["category"] == cat]
        n_total = 20
        n_fake = rng.choice([2, 3, 4, 6, 8, 10])
        fake = rows[rows["y"] == 1].sample(n_fake, random_state=SEED + i)
        real = rows[rows["y"] == 0].sample(n_total - n_fake, random_state=SEED + i)
        for _, r in pd.concat([fake, real]).sample(frac=1, random_state=SEED + i).iterrows():
            reviews.append({
                "id": len(reviews) + 1,
                "category": pretty_category(cat),
                "rating": int(r["rating"]),
                "text": r["text"],
                "is_fake": bool(r["y"]),
            })

    API_DATA.mkdir(parents=True, exist_ok=True)
    (API_DATA / "demo_store.json").write_text(
        json.dumps({"reviews": reviews}, indent=1, ensure_ascii=False), encoding="utf-8"
    )

    # Examples for the "try an example" buttons: readable cases the model
    # classifies clearly. (Its mistakes are shown openly on the dashboard.)
    model = joblib.load(ROOT / "ml" / "models" / "review_model.joblib")
    short = test[test["text"].str.split().str.len().between(25, 60)].sample(
        frac=1, random_state=3
    )
    p_fake = model.predict_proba(short["text"])[:, 1]
    genuine = short[(short["y"] == 0) & (p_fake < 0.15)]
    fake = short[(short["y"] == 1) & (p_fake > 0.85)]
    examples = {"genuine": genuine["text"].iloc[0], "fake": fake["text"].iloc[0]}
    (API_DATA / "examples.json").write_text(
        json.dumps(examples, indent=1, ensure_ascii=False), encoding="utf-8"
    )

    sample = test.sample(30, random_state=11)[["text"]].rename(columns={"text": "review"})
    sample.insert(0, "id", range(1, len(sample) + 1))
    SAMPLE_CSV.parent.mkdir(parents=True, exist_ok=True)
    sample.to_csv(SAMPLE_CSV, index=False, encoding="utf-8")

    fakes = sum(r["is_fake"] for r in reviews)
    print(f"demo_store.json: {len(reviews)} reviews ({fakes} fake) in {CATEGORIES} categories")
    print(f"examples.json and {SAMPLE_CSV.name} written")


if __name__ == "__main__":
    main()
