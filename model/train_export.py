"""Shipped long-stay model: P(AdoptionSpeed == 4, i.e. not adopted within 100 days).
Browser-runnable logistic regression on: one-hot profile fields + log/standardised numerics + TF-IDF (unigrams) of
the description. Hand-rolled featuriser (mirrored exactly in site/model.js) so the export is a plain JSON file.
Validation: rescuer-grouped 5-fold CV (no rescuer in both train and valid). Outputs:
  reports/metrics.md (baselines, calibration, error analysis), site/model.json, site/pets.json, verify_sample.json"""
import json, math, re, sys, os
from collections import Counter
import numpy as np, pandas as pd, scipy.sparse as sp
from sklearn.model_selection import GroupKFold
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss
from sklearn.linear_model import LogisticRegression
import lightgbm as lgb

ROOT = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1]
df = pd.read_csv(f"{D}/train/train.csv")
breeds = pd.read_csv(f"{D}/breed_labels.csv").set_index("BreedID").BreedName.to_dict()
colors = pd.read_csv(f"{D}/color_labels.csv").set_index("ColorID").ColorName.to_dict()
states = pd.read_csv(f"{D}/state_labels.csv").set_index("StateID").StateName.to_dict()
y = (df.AdoptionSpeed == 4).astype(int).values

CAT = ["Type", "Breed1", "Gender", "Color1", "MaturitySize", "FurLength", "Vaccinated", "Dewormed", "Sterilized",
       "Health", "State", "mixed", "fee_free", "has_name", "has_video"]
NUM = ["Age", "Quantity", "Fee", "PhotoAmt", "desc_words"]
TOK = re.compile(r"[a-z0-9]{2,}")
MIN_CAT, MAX_VOCAB, MIN_DF = 30, 4000, 10


def prep(d):
    d = d.copy()
    d["mixed"] = ((d.Breed1 == 307) | (d.Breed2 > 0)).astype(int)
    d["fee_free"] = (d.Fee == 0).astype(int)
    d["has_name"] = d.Name.notna().astype(int)
    d["has_video"] = (d.VideoAmt > 0).astype(int)
    d["desc"] = d.Description.fillna("").astype(str)
    d["desc_words"] = d.desc.str.split().str.len().fillna(0)
    return d


def tokens(s):
    return TOK.findall(s.lower())


class Featuriser:
    def fit(self, d):
        self.cats = {c: sorted(str(v) for v, n in Counter(d[c].astype(str)).items() if n >= MIN_CAT) for c in CAT}
        X = np.log1p(d[NUM].astype(float).clip(lower=0))
        self.mu, self.sd = X.mean().values, X.std().values + 1e-9
        dfreq = Counter(t for s in d.desc for t in set(tokens(s)))
        vocab = [t for t, n in dfreq.most_common() if n >= MIN_DF][:MAX_VOCAB]
        self.vocab = {t: i for i, t in enumerate(vocab)}
        N = len(d)
        self.idf = np.array([math.log((1 + N) / (1 + dfreq[t])) + 1 for t in vocab])
        self.cols = [f"{c}={v}" for c in CAT for v in self.cats[c]] + [f"num:{c}" for c in NUM] + [f"w:{t}" for t in vocab]
        return self

    def transform(self, d):
        n = len(d); rows, cols, vals = [], [], []
        off = 0
        for c in CAT:
            idx = {v: i for i, v in enumerate(self.cats[c])}
            for r, v in enumerate(d[c].astype(str).values):
                if v in idx:
                    rows.append(r); cols.append(off + idx[v]); vals.append(1.0)
            off += len(self.cats[c])
        Z = (np.log1p(d[NUM].astype(float).clip(lower=0).values) - self.mu) / self.sd
        for j in range(len(NUM)):
            rows += list(range(n)); cols += [off + j] * n; vals += list(Z[:, j])
        off += len(NUM)
        for r, s in enumerate(d.desc.values):
            tf = Counter(t for t in tokens(s) if t in self.vocab)
            if not tf:
                continue
            w = {self.vocab[t]: (1 + math.log(c)) * self.idf[self.vocab[t]] for t, c in tf.items()}
            nrm = math.sqrt(sum(v * v for v in w.values()))
            for j, v in w.items():
                rows.append(r); cols.append(off + j); vals.append(v / nrm)
        return sp.csr_matrix((vals, (rows, cols)), shape=(n, len(self.cols)))


C_REG = 0.3
df = prep(df)
groups = df.RescuerID.values
folds = list(GroupKFold(5).split(df, y, groups))
oof = {k: np.zeros(len(df)) for k in ["base", "age_only", "profile_only", "shipped", "lgbm"]}
for a, b in folds:
    tr, va = df.iloc[a], df.iloc[b]
    oof["base"][b] = y[a].mean()
    A = np.log1p(tr[["Age"]].values); B = np.log1p(va[["Age"]].values)
    oof["age_only"][b] = LogisticRegression().fit(A, y[a]).predict_proba(B)[:, 1]
    f = Featuriser().fit(tr)
    Xa, Xb = f.transform(tr), f.transform(va)
    nprof = len(f.cols) - len(f.vocab)
    oof["profile_only"][b] = LogisticRegression(C=C_REG, max_iter=4000).fit(Xa[:, :nprof], y[a]).predict_proba(Xb[:, :nprof])[:, 1]
    oof["shipped"][b] = LogisticRegression(C=C_REG, max_iter=4000).fit(Xa, y[a]).predict_proba(Xb)[:, 1]
    G = df[CAT + NUM].copy()
    for c in CAT:
        G[c] = G[c].astype("category")
    m = lgb.train(dict(objective="binary", learning_rate=0.03, num_leaves=31, min_child_samples=40, feature_fraction=0.8,
                       verbose=-1), lgb.Dataset(G.iloc[a], y[a]), 600)
    oof["lgbm"][b] = m.predict(G.iloc[b])

lines = ["# Long-stay model validation (rescuer-grouped 5-fold CV)", "",
         f"Target: not adopted within 100 days (AdoptionSpeed = 4). Pets {len(df):,}, rescuers {df.RescuerID.nunique():,}, "
         f"base rate {y.mean():.3f}.", "", "| Model | AUC | PR-AUC | Brier | Long-stay rate in top 20% flagged |", "|---|---|---|---|---|"]
names = {"base": "Base rate (no model)", "age_only": "Age only (logistic)", "profile_only": "Profile fields only (logistic)",
         "shipped": "**Shipped: profile + description (logistic, in-browser)**", "lgbm": "LightGBM, profile fields (not shipped)"}
for k, p in oof.items():
    auc = roc_auc_score(y, p) if np.std(p) > 0 else 0.5
    top = np.argsort(-p)[: len(p) // 5]
    lines.append(f"| {names[k]} | {auc:.3f} | {average_precision_score(y, p):.3f} | {brier_score_loss(y, p):.4f} | {y[top].mean():.3f} |")
p = oof["shipped"]
lines += ["", "## Calibration (shipped model, out-of-fold, deciles)", "", "| Predicted (mean) | Observed | n |", "|---|---|---|"]
q = pd.qcut(p, 10, labels=False, duplicates="drop")
for g in range(int(q.max()) + 1):
    m_ = q == g
    lines.append(f"| {p[m_].mean():.3f} | {y[m_].mean():.3f} | {m_.sum()} |")
lines += ["", "## Error analysis (shipped model, out-of-fold)", "", "| Segment | n | Base rate | AUC |", "|---|---|---|---|"]
age_b = pd.cut(df.Age, [-1, 3, 12, 36, 1000], labels=["0-3 mo", "4-12 mo", "1-3 yr", "3+ yr"])
segs = [("Dogs", df.Type == 1), ("Cats", df.Type == 2)] + [(f"Age {l}", age_b == l) for l in age_b.cat.categories] + \
       [("Free (fee 0)", df.Fee == 0), ("Fee > 0", df.Fee > 0), ("No description", df.desc_words < 3),
        ("Group listing (Quantity > 1)", df.Quantity > 1), ("No photos", df.PhotoAmt == 0)]
for name, m_ in segs:
    m_ = np.asarray(m_)
    auc = roc_auc_score(y[m_], p[m_]) if 0 < y[m_].mean() < 1 and m_.sum() > 50 else float("nan")
    lines.append(f"| {name} | {m_.sum()} | {y[m_].mean():.3f} | {auc:.3f} |")
rc = df.groupby("RescuerID").PetID.transform("size")
lines += ["", f"Rescuer listing volume is NOT a feature (it would leak rescuer identity); "
          f"AUC on pets from small rescuers (≤3 listings): {roc_auc_score(y[rc <= 3], p[rc <= 3]):.3f}, "
          f"large rescuers (>50): {roc_auc_score(y[rc > 50], p[rc > 50]):.3f}."]
os.makedirs(f"{ROOT}/reports", exist_ok=True)
open(f"{ROOT}/reports/metrics.md", "w").write("\n".join(lines) + "\n")
print("\n".join(lines))

# ---- final fit on all data + export
f = Featuriser().fit(df)
X = f.transform(df)
lr = LogisticRegression(C=C_REG, max_iter=4000).fit(X, y)
coef = lr.coef_[0]
nc = sum(len(v) for v in f.cats.values())
model = {"version": 1, "target": "P(not adopted within 100 days)", "intercept": float(lr.intercept_[0]),
         "cats": {c: {v: round(float(coef[i]), 5) for i, v in
                      zip(range(sum(len(f.cats[k]) for k in CAT[:CAT.index(c)]), 10**9), f.cats[c])} for c in CAT},
         "num": [{"name": c, "mu": float(f.mu[j]), "sd": float(f.sd[j]), "w": round(float(coef[nc + j]), 5)} for j, c in enumerate(NUM)],
         "vocab": {t: [round(float(f.idf[i]), 5), round(float(coef[nc + len(NUM) + i]), 5)] for t, i in f.vocab.items()},
         "token_regex": TOK.pattern, "cv_auc": round(float(roc_auc_score(y, oof["shipped"])), 4)}
os.makedirs(f"{ROOT}/site", exist_ok=True)
json.dump(model, open(f"{ROOT}/site/model.json", "w"), separators=(",", ":"))
risk = lr.predict_proba(X)[:, 1]

# pets.json: starter-dataset rows only, still-listed-style subset (single animals), with OOF risk (not in-sample)
d2 = df.assign(risk=oof["shipped"], breed=df.Breed1.map(breeds).fillna("Mixed"), color=df.Color1.map(colors),
               state=df.State.map(states), type=np.where(df.Type == 1, "Dog", "Cat"))
d2 = d2[(d2.Quantity == 1) & (d2.desc_words >= 15)].sample(240, random_state=7)
pets = [dict(id=r.PetID, name=(r.Name if isinstance(r.Name, str) and len(r.Name) < 25 else "Unnamed"), type=r.type,
             breed=r.breed, color=r.color, age=int(r.Age), gender=int(r.Gender), state=r.state, fee=int(r.Fee),
             photos=int(r.PhotoAmt), desc=r.desc[:600], risk=round(float(r.risk), 4),
             raw={c: (int(getattr(r, c)) if c not in ("desc",) else None) for c in
                  ["Type", "Breed1", "Breed2", "Gender", "Color1", "MaturitySize", "FurLength", "Vaccinated", "Dewormed",
                   "Sterilized", "Health", "State", "Quantity", "Fee", "PhotoAmt", "VideoAmt", "Age"]})
        for r in d2.itertuples()]
json.dump(pets, open(f"{ROOT}/site/pets.json", "w"), separators=(",", ":"))

# verification sample: raw fields + Python probability, scored by the JS model in verify.mjs
s = df.sample(300, random_state=1)
ver = [dict(raw={c: int(getattr(r, c)) for c in ["Type", "Breed1", "Breed2", "Gender", "Color1", "MaturitySize",
                                                  "FurLength", "Vaccinated", "Dewormed", "Sterilized", "Health", "State",
                                                  "Quantity", "Fee", "PhotoAmt", "VideoAmt", "Age"]},
            name=(r.Name if isinstance(r.Name, str) else None), desc=r.desc, p=float(pr))
       for r, pr in zip(s.itertuples(), lr.predict_proba(f.transform(s))[:, 1])]
json.dump(ver, open(f"{ROOT}/verify_sample.json", "w"))
print("model.json", os.path.getsize(f"{ROOT}/site/model.json") // 1024, "KB; vocab", len(f.vocab), "; pets", len(pets))
