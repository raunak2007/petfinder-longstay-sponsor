# Long Stay Sponsors: funding the pets most likely to wait

*Writeup for the "AI Fur Good" hackathon. Only the video link is still a placeholder.*

**Live demo:** http://raunakmonda.me/petfinder-longstay-sponsor/ · **Notebook:** https://www.kaggle.com/code/raunakmondal/long-stay-sponsor-model · **Code:** https://github.com/raunak2007/petfinder-longstay-sponsor · **Video (≤3 min):** [YouTube link: TO ADD]

## The problem

Not every rescue animal waits the same amount of time. In PetFinder.my's historical listings, 28% of pets were still
unadopted after 100 days. Those long-stayers absorb the most food and vet spending, yet donation drives usually feature
the most photogenic, fastest-adopted animals. A generic "Donate" button does not tell a donor where their money matters most.

## What we built

**Long Stay Sponsors** is a small website (or an add-on section for PetFinder.my's site) that:

1. **Ranks listed pets by their predicted chance of waiting 100+ days**, so the pets who will cost the most to care for are shown first.
2. **Lets donors sponsor a pet's stay** with a small monthly amount (RM 10/20/40). Each pet page shows the estimated chance of a long stay,
   the expected care cost of that stay, and the main reasons behind the estimate.
3. **Gives rescuers a "score a listing" tool**: enter a new listing's details and description and see its long-stay risk and which details
   raise or lower it (for example missing vaccination information or a very short description), before publishing.

Everything runs in the browser: the model is a ~110 KB JSON file and the site is static, so it costs nothing to host or run.

![Gallery: pets ranked by long-stay risk](shots/gallery.png)
![Pet page: risk, expected care cost, reasons, simulated monthly sponsorship](shots/pet.png)
![Rescuer tool: score a draft listing before publishing](shots/score.png)

## Data and model

- **Data:** the public PetFinder.my Adoption Prediction dataset (14,993 labelled listings from 5,595 rescuers). Only starter-dataset rows
  are used; nothing is scraped from PetFinder.my.
- **Target:** not adopted within 100 days (AdoptionSpeed = 4).
- **Features:** species, breed (mixed or not), gender, colour, adult size, fur length, vaccination/deworming/sterilisation status,
  health, state, age, number of animals, fee, number of photos, whether it has a name or video, description length, and the words of the
  description (TF-IDF over a 4,000-word vocabulary).
- **Model:** L2-regularised logistic regression. We chose it over gradient boosting because it is as accurate here, is well calibrated,
  explains itself term by term, and can be exported as plain JSON and scored in JavaScript.

## Validation

5-fold cross-validation **grouped by rescuer**: a rescuer's listings are never split between training and testing, so the score reflects
new rescuers rather than memorised writing styles. We deliberately left out the rescuer's listing volume: it improved AUC (0.770) but
mostly by recognising rescuers.

| Model | AUC | PR-AUC | Long-stay rate among the riskiest 20% |
|---|---|---|---|
| No model (base rate) | 0.500 | 0.264 | 25% |
| Age only | 0.636 | 0.366 | 40% |
| Listing fields only | 0.735 | 0.514 | 56% |
| **Shipped: fields + description** | **0.746** | **0.531** | **58%** |
| LightGBM on listing fields | 0.742 | 0.526 | 56% |

- **Calibration:** predicted and observed long-stay rates agree within ~4 points in every decile (e.g. predicted 0.68 vs observed 0.64 in the top decile).
- **Browser parity:** the JavaScript scorer matches the Python model on 300 held-out profiles to within 1×10⁻⁵.

### Error analysis

| Segment | Listings | Long-stay rate | AUC |
|---|---|---|---|
| Dogs / Cats | 8,132 / 6,861 | 30% / 26% | 0.754 / 0.735 |
| Age 0–3 months | 7,952 | 19% | 0.720 |
| Age 4–12 months | 4,259 | 38% | 0.700 |
| Group listings (2+ animals) | 3,428 | 33% | 0.726 |
| Listings with no photos | 341 | 63% | 0.689 |
| Pets from small rescuers (≤3 listings) | — | — | 0.715 |

The model is weakest on young animals (where most are adopted regardless) and on photo-less listings (where almost everyone waits).
It is stronger for large rescuers, so we report the small-rescuer number separately.

## Who pays and how money reaches the animals

- **Donors** pay a monthly sponsorship for a specific pet. When that pet is adopted, the sponsor would be invited to move the pledge to the
  next-riskiest pet, which keeps recurring income alive (designed, not yet built in the demo).
- **In production**, payments go through a payment provider directly to the verified shelter or rescuer; PetFinder.my already verifies rescuers.
- **Simulated in this demo:** the whole checkout and the payout to the rescuer. No card is collected and no money moves; sponsorships are stored only in the visitor's browser (localStorage).
- **Real in this demo:** the model, the ranking, the explanations and the rescuer scoring tool, all computed live in the browser.

## Cost and expected funds (per 1,000 active users per month)

- **Running cost:** ≈ $0 (static hosting free tier, in-browser inference), plus payment fees of roughly 4–8% of money raised.
- **Expected funds (assumptions, to be replaced by a pilot):** 60% of users open a long-stay pet page, 1.5% of those start a RM 20/month sponsorship → ~9 sponsors,
  **≈ RM 180/month gross in month one**, accumulating to ≈ RM 1,660/month after a year at 5% monthly churn.
- Full assumptions and sources are in `economics.md`.

## Abuse safeguards

The demo uses a honeypot field, a minimum time-on-form, a per-session rate limit and email validation. In production these move
server-side, with payment-provider fraud screening and payouts only to verified rescuers.

## Limitations

- The data is historical (2018–2019) and Malaysian; adoption patterns and fees may have shifted. The model should be re-fitted on current listings.
- The shipped model reads listing fields and text, not photos. A photo-quality model (e.g. from the Pawpularity dataset) could improve both
  the ranking and the rescuer tool, at the cost of a larger browser download.
- Conversion and pledge sizes are assumptions until tested with real donors.
- Ranking pets by "risk" must be presented with care: the explanation describes the prediction, not the animal's worth.

## Why this design (what we chose not to do)

- **No image model in the shipped version.** Photo features would add a multi-megabyte download and a GPU to retrain; the text and listing fields already reach AUC 0.746, and the error table shows photo-less listings are the main gap, which the rescuer tool flags directly ("add photos").
- **No rescuer-volume feature.** It raised AUC to 0.770, but by recognising rescuers, which would not carry over to new ones.
- **Logistic regression over LightGBM.** Same accuracy (0.746 vs 0.742), better calibration and explanations that can be shown to a donor line by line.

## Reproducibility

The notebook trains and validates the model end to end from the competition data and writes `model.json` and the listing file used by the site.
