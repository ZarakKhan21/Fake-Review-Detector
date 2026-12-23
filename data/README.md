# Data

The dataset is not committed to git. Download it into `data/raw/`:

- **Fake Reviews Dataset**, Salminen et al. (2022), *Creating and detecting fake reviews of online products*, Journal of Retailing and Consumer Services.
- Source: https://osf.io/tyue9/ (file `fake reviews dataset.csv`, direct link https://osf.io/download/3vds7/)
- Save it as `data/raw/fake_reviews_dataset.csv`.

```bash
curl -L -o data/raw/fake_reviews_dataset.csv https://osf.io/download/3vds7/
```

| Column | Meaning |
|---|---|
| `category` | Amazon product category (10 categories) |
| `rating` | Star rating, 1–5 |
| `label` | `OR` = original, human-written · `CG` = computer-generated (GPT-2) |
| `text_` | Review text |

40,432 rows, 20,216 of each label.
