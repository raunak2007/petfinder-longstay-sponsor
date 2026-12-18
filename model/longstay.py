"""Long-stay model: P(not adopted within 100 days) = P(AdoptionSpeed == 4) from profile fields + description text.
Rescuer-grouped 5-fold CV (a rescuer's pets never span train/valid). Compares a tiny browser-friendly model
(logistic regression on one-hot + TF-IDF) with LightGBM, plus the trivial base rate."""
import sys, numpy as np, pandas as pd, scipy.sparse as sp
from sklearn.model_selection import GroupKFold
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss
from sklearn.linear_model import LogisticRegression
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import OneHotEncoder
import lightgbm as lgb

df = pd.read_csv(f"{sys.argv[1]}/train/train.csv")
y = (df.AdoptionSpeed == 4).astype(int).values
print("pets", len(df), "long-stay rate", y.mean().round(3), "rescuers", df.RescuerID.nunique())

num = ["Age", "Quantity", "Fee", "PhotoAmt", "VideoAmt"]
cat = ["Type", "Breed1", "Breed2", "Gender", "Color1", "MaturitySize", "FurLength", "Vaccinated", "Dewormed",
       "Sterilized", "Health", "State"]
df["desc"] = df.Description.fillna("")
df["desc_len"] = df.desc.str.split().str.len()
df["has_name"] = df.Name.notna().astype(int)
df["rescuer_n"] = df.groupby("RescuerID").PetID.transform("size")       # listing volume of the rescuer
num += ["desc_len", "has_name", "rescuer_n"]

groups = df.RescuerID.values
oof_lr, oof_gb = np.zeros(len(df)), np.zeros(len(df))
for k, (a, b) in enumerate(GroupKFold(5).split(df, y, groups)):
    oh = OneHotEncoder(handle_unknown="ignore", min_frequency=20).fit(df.iloc[a][cat].astype(str))
    tf = TfidfVectorizer(min_df=5, max_features=20000, ngram_range=(1, 2), sublinear_tf=True).fit(df.desc.iloc[a])
    nm = df[num].astype(float).apply(np.log1p)
    mu, sd = nm.iloc[a].mean(), nm.iloc[a].std() + 1e-9
    Z = lambda idx: sp.hstack([oh.transform(df.iloc[idx][cat].astype(str)), tf.transform(df.desc.iloc[idx]),
                               sp.csr_matrix(((nm.iloc[idx] - mu) / sd).values)]).tocsr()
    lr = LogisticRegression(C=0.5, max_iter=3000).fit(Z(a), y[a])
    oof_lr[b] = lr.predict_proba(Z(b))[:, 1]
    X = df[num + cat].copy()
    for c in cat:
        X[c] = X[c].astype("category")
    m = lgb.train(dict(objective="binary", learning_rate=0.03, num_leaves=31, min_child_samples=40,
                       feature_fraction=0.8, verbose=-1), lgb.Dataset(X.iloc[a], y[a]), 600)
    oof_gb[b] = m.predict(X.iloc[b])

for name, p in [("base rate", np.full(len(y), y.mean())), ("logistic+tfidf", oof_lr), ("lightgbm", oof_gb),
                ("blend", 0.5 * oof_lr + 0.5 * oof_gb)]:
    auc = roc_auc_score(y, p) if p.std() > 0 else 0.5
    top = np.argsort(-p)[: len(p) // 5]
    print(f"{name:16s} AUC {auc:.3f}  PR-AUC {average_precision_score(y, p):.3f}  Brier {brier_score_loss(y, p):.4f}  "
          f"long-stay rate in top 20%: {y[top].mean():.3f}")
pd.DataFrame({"PetID": df.PetID, "y": y, "lr": oof_lr, "gb": oof_gb}).to_csv("oof_longstay.csv", index=False)
