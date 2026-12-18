# Long-Stay Sponsor — PetFinder.my AI Fur Good

A static fundraising site that predicts which shelter pets are likely to wait more than 100 days for adoption and lets supporters sponsor their stay with small monthly pledges (checkout is simulated — no real payments).

- **Live demo:** http://raunakmonda.me/petfinder-longstay-sponsor/ (also https://raunak2007.github.io/petfinder-longstay-sponsor/)
- **Model:** logistic regression on listing fields + description text (TF-IDF), rescuer-grouped 5-fold CV, AUC 0.746; exported to JSON and scored in the browser (`docs/model.js`). See `reports/metrics.md`.
- **Data:** PetFinder.my Adoption Prediction starter data from the Kaggle competition; no scraping of PetFinder.my.
- **Cost:** static hosting + client-side inference ≈ $0 per 1,000 users (see `economics.md`).

Reproduce: download the competition data, then `python model/train_export.py <path-to>/petfinder-adoption-prediction`.

License: MIT
