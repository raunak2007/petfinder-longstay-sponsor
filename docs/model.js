// Long-stay risk model: logistic regression exported from train_export.py (no dependencies, runs in the browser).
// featurise() mirrors the Python Featuriser exactly: one-hot fields, log1p+standardised numerics, sublinear TF-IDF (L2).
export async function loadModel(url = "model.json") { return await (await fetch(url)).json(); }

export function derive(raw, name, desc) {
  const words = (desc || "").trim().split(/\s+/).filter(Boolean).length;
  return {
    ...raw,
    mixed: (raw.Breed1 === 307 || raw.Breed2 > 0) ? 1 : 0,
    fee_free: raw.Fee === 0 ? 1 : 0,
    has_name: name ? 1 : 0,
    has_video: raw.VideoAmt > 0 ? 1 : 0,
    desc_words: words,
  };
}

export function score(model, raw, name, desc) {
  const f = derive(raw, name, desc);
  let z = model.intercept;
  const contrib = [];
  for (const [c, table] of Object.entries(model.cats)) {
    const w = table[String(f[c])];
    if (w !== undefined) { z += w; contrib.push([`${c}=${f[c]}`, w]); }
  }
  for (const n of model.num) {
    const v = (Math.log1p(Math.max(0, f[n.name])) - n.mu) / n.sd;
    z += n.w * v; contrib.push([n.name, n.w * v]);
  }
  const re = new RegExp(model.token_regex, "g");
  const toks = ((desc || "").toLowerCase().match(re) || []).filter(t => t in model.vocab);
  if (toks.length) {
    const tf = {};
    for (const t of toks) tf[t] = (tf[t] || 0) + 1;
    const w = {};
    let nrm = 0;
    for (const [t, c] of Object.entries(tf)) { w[t] = (1 + Math.log(c)) * model.vocab[t][0]; nrm += w[t] * w[t]; }
    nrm = Math.sqrt(nrm);
    let txt = 0;
    for (const [t, v] of Object.entries(w)) { const c = model.vocab[t][1] * v / nrm; txt += c; contrib.push([`word "${t}"`, c]); }
    z += txt;
  }
  const p = 1 / (1 + Math.exp(-z));
  contrib.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  return { p, top: contrib.slice(0, 6) };
}
