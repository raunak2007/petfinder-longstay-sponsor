# Long Stay Sponsors — operating cost and fundraising estimate (draft)

All figures are planning estimates. Lines marked **assumption** are not measured and should be replaced with
PetFinder.my / shelter numbers or cited benchmarks before submission.

## 1. Operating cost

| Item | How it runs | Monthly cost |
|---|---|---|
| Hosting | Static files (HTML/JS/CSS + 110 KB model JSON + listing JSON) on a free static host (GitHub Pages, Cloudflare Pages or Netlify free tier) | $0 |
| Model inference | Logistic regression scored in the visitor's browser (≈4,000-word vocabulary, <1 ms per listing) | $0 |
| Bandwidth | ≈0.3 MB per first visit (cached afterwards); 1,000 active users × ~5 visits ≈ 1.5 GB/month, within free tiers | $0 |
| Payments | Payment provider fees are taken per transaction, not a fixed cost (**assumption**: ~3% + RM 1 per charge, typical card/FPX processor pricing in Malaysia) | variable, ≈4–8% of donations |
| Retraining | Re-fit monthly on new listings on a laptop or a free Kaggle notebook (<1 min CPU) | $0 |
| Domain (optional) | Custom domain | ≈$1/month |

**Cost per 1,000 active users per month: ≈ $0–1 fixed**, plus payment fees proportional to money raised.

## 2. Fundraising estimate (per 1,000 active users per month)

| Quantity | Value | Basis |
|---|---|---|
| Active users | 1,000 | unit of the estimate |
| Visit a featured long-stay pet page | 60% → 600 | **assumption** (the gallery is the landing page) |
| Start a monthly sponsorship | 1.5% of page visitors → 9 sponsors | **assumption**; online donation page conversion is commonly quoted in the low single-digit percent range |
| Average monthly pledge | RM 20 (≈ US$4.5) | middle of the RM 10/20/40 options |
| Gross monthly recurring | 9 × RM 20 = **RM 180 / month** (≈ US$40) | |
| Payment fees (≈6%) | −RM 11 | assumption above |
| **Net to shelters / rescuers** | **≈ RM 169 / month per 1,000 active users**, recurring and growing as sponsors accumulate | |
| Monthly sponsor churn | 5% | **assumption**; after 12 months of steady traffic the sponsor base is ≈ 9 × (1−0.95¹²)/0.05 ≈ 83 sponsors ≈ RM 1,660/month |

Cost-to-raise: ≈$0–1 fixed per 1,000 users against ≈ US$40 net in the first month, so >97% of money raised reaches animal care after payment fees.

## 3. Why targeting long-stayers matters (from the model, not assumed)

- 28% of historical listings were not adopted within 100 days.
- The 20% of listings the model ranks riskiest had a 58% long-stay rate (out-of-fold), about 2× the base rate.
- Each month a pet stays in care costs food and basic vet care (**assumption**: RM 120/month per pet; replace with SPCA Selangor's figure).
  Featuring the pets most likely to stay long points sponsor money at the pets that will actually accumulate those costs.

## 4. Who pays and how money moves (to be finalised with PetFinder.my)

- **Who pays:** individual donors (monthly micro-sponsorships per pet); optional corporate sponsors could match pledges for the riskiest pets.
- **Money flow (production):** donor → payment provider (card/FPX) → the shelter's or rescuer's verified account; PetFinder.my verifies rescuers the same way it does for listings.
- **Simulated in the demo:** the entire checkout. No card details are collected and nothing is charged; sponsorships are stored only in the visitor's browser (localStorage) to show the flow.
- **When a sponsored pet is adopted:** the sponsor is notified and offered a switch to the next-riskiest pet (keeps the recurring pledge alive). Not yet built.

## 5. Abuse safeguards

In the demo (client-side): honeypot form field, minimum time-on-form before submit, per-session rate limit, email format check.
Production (server-side, future work): payment-provider fraud screening, per-card/IP rate limits, email verification, and
only verified rescuers can receive payouts.
