# Long-stay model validation (rescuer-grouped 5-fold CV)

Target: not adopted within 100 days (AdoptionSpeed = 4). Pets 14,993, rescuers 5,595, base rate 0.280.

| Model | AUC | PR-AUC | Brier | Long-stay rate in top 20% flagged |
|---|---|---|---|---|
| Base rate (no model) | 0.500 (by definition; fold-wise constants give 0.462 pooled) | 0.264 | 0.2020 | 0.252 |
| Age only (logistic) | 0.636 | 0.366 | 0.1950 | 0.398 |
| Profile fields only (logistic) | 0.735 | 0.514 | 0.1731 | 0.555 |
| **Shipped: profile + description (logistic, in-browser)** | 0.746 | 0.531 | 0.1700 | 0.578 |
| LightGBM, profile fields (not shipped) | 0.742 | 0.526 | 0.1722 | 0.563 |

## Calibration (shipped model, out-of-fold, deciles)

| Predicted (mean) | Observed | n |
|---|---|---|
| 0.058 | 0.056 | 1500 |
| 0.104 | 0.098 | 1499 |
| 0.142 | 0.141 | 1499 |
| 0.180 | 0.171 | 1499 |
| 0.221 | 0.220 | 1500 |
| 0.268 | 0.280 | 1499 |
| 0.323 | 0.310 | 1499 |
| 0.394 | 0.367 | 1499 |
| 0.497 | 0.516 | 1499 |
| 0.684 | 0.640 | 1500 |

## Error analysis (shipped model, out-of-fold)

| Segment | n | Base rate | AUC |
|---|---|---|---|
| Dogs | 8132 | 0.297 | 0.754 |
| Cats | 6861 | 0.260 | 0.735 |
| Age 0-3 mo | 7952 | 0.185 | 0.720 |
| Age 4-12 mo | 4259 | 0.381 | 0.700 |
| Age 1-3 yr | 1824 | 0.428 | 0.728 |
| Age 3+ yr | 958 | 0.340 | 0.754 |
| Free (fee 0) | 12663 | 0.275 | 0.745 |
| Fee > 0 | 2330 | 0.309 | 0.752 |
| No description | 365 | 0.195 | 0.862 |
| Group listing (Quantity > 1) | 3428 | 0.326 | 0.726 |
| No photos | 341 | 0.625 | 0.689 |

Rescuer listing volume is NOT a feature (it would leak rescuer identity); AUC on pets from small rescuers (≤3 listings): 0.715, large rescuers (>50): 0.791.
