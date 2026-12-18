// Long Stay Sponsors: static single-page app. No backend; the model runs in the browser (model.js).
import { loadModel, score } from "./model.js";

const app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ageTxt = m => m < 12 ? `${m} mo` : `${Math.floor(m / 12)} yr${m >= 24 ? "s" : ""}${m % 12 ? ` ${m % 12} mo` : ""}`;
const pct = p => `${Math.round(p * 100)}%`;
const emoji = t => t === "Dog" ? "🐶" : "🐱";
const GENDER = { 1: "Male", 2: "Female", 3: "Group" };
const YN = { 1: "yes", 2: "no", 3: "not sure" };
const LABEL = {
  Type: v => v === "1" ? "Species: dog" : "Species: cat",
  Breed1: v => v === "307" ? "Mixed breed" : "Breed",
  Gender: v => `Gender: ${(GENDER[v] || "").toLowerCase()}`,
  Color1: () => "Main colour",
  MaturitySize: v => `Adult size: ${({ 1: "small", 2: "medium", 3: "large", 4: "extra large" })[v] || v}`,
  FurLength: v => `Fur: ${({ 1: "short", 2: "medium", 3: "long" })[v] || v}`,
  Vaccinated: v => `Vaccinated: ${YN[v]}`, Dewormed: v => `Dewormed: ${YN[v]}`, Sterilized: v => `Sterilised: ${YN[v]}`,
  Health: v => `Health: ${({ 1: "healthy", 2: "minor injury", 3: "serious injury" })[v]}`,
  State: () => "Location (state)", mixed: v => v === "1" ? "Mixed or cross breed" : "Single breed",
  fee_free: v => v === "1" ? "Free adoption" : "Adoption fee charged", has_name: v => v === "1" ? "Has a name" : "No name",
  has_video: v => v === "1" ? "Has a video" : "No video",
  Age: () => "Age", Quantity: () => "Number of animals", Fee: () => "Fee amount", PhotoAmt: () => "Number of photos",
  desc_words: () => "Description length",
};
const nice = k => { if (k.startsWith("word ")) return `Description mentions ${k.slice(5)}`;
  const [f, v] = k.split("="); return LABEL[f] ? LABEL[f](v) : k; };
const COST_PER_MONTH_MYR = 120;      // assumption: food + basic vet for one pet in Malaysia (see economics.md)
const SPONSOR_KEY = "lss_sponsorships";

let MODEL, PETS;
const store = {
  get() { try { return JSON.parse(localStorage.getItem(SPONSOR_KEY)) || {}; } catch { return {}; } },
  add(id, amt) { const s = store.get(); s[id] = (s[id] || 0) + amt; localStorage.setItem(SPONSOR_KEY, JSON.stringify(s)); },
};

function riskBar(p) {
  return `<div class="risk"><div class="bar" aria-hidden="true"><span style="width:${Math.round(p * 100)}%"></span></div>
          <span>${pct(p)} chance of waiting 100+ days</span></div>`;
}

function gallery() {
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  const type = q.get("type") || "all", sort = q.get("sort") || "risk";
  let list = PETS.filter(p => type === "all" || p.type === type);
  list = list.sort((a, b) => sort === "risk" ? b.risk - a.risk : a.risk - b.risk);
  const funded = store.get();
  app.innerHTML = `
    <h1>Pets most likely to wait the longest</h1>
    <p class="muted">Our model estimates each pet's chance of still being unadopted after 100 days. Long stays cost shelters the most,
    so sponsorships here go first to the pets who need them longest. Risk scores are out-of-sample predictions.</p>
    <div class="controls">
      <label>Species <select id="f-type">
        ${["all", "Dog", "Cat"].map(v => `<option value="${v}" ${v === type ? "selected" : ""}>${v === "all" ? "Dogs and cats" : v + "s"}</option>`).join("")}
      </select></label>
      <label>Order <select id="f-sort">
        <option value="risk" ${sort === "risk" ? "selected" : ""}>Longest expected wait first</option>
        <option value="low" ${sort === "low" ? "selected" : ""}>Shortest expected wait first</option>
      </select></label>
      <span class="muted">${list.length} pets</span>
    </div>
    <div class="grid">${list.slice(0, 60).map(p => `
      <a class="card" href="#/pet/${esc(p.id)}">
        <div class="ph" role="img" aria-label="${esc(p.type)} photo placeholder">${emoji(p.type)}</div>
        <div class="body">
          <span class="name">${esc(p.name)}</span>
          <span class="muted">${esc(p.type)} · ${esc(p.breed)} · ${ageTxt(p.age)} · ${esc(p.state)}</span>
          ${riskBar(p.risk)}
          ${funded[p.id] ? `<span class="pill">Sponsored: RM ${funded[p.id]}/mo (demo)</span>` : ""}
        </div>
      </a>`).join("")}</div>`;
  const upd = () => { location.hash = `#/?type=${document.getElementById("f-type").value}&sort=${document.getElementById("f-sort").value}`; };
  document.getElementById("f-type").onchange = upd;
  document.getElementById("f-sort").onchange = upd;
}

function petPage(id) {
  const p = PETS.find(x => x.id === id);
  if (!p) { app.innerHTML = `<p>Pet not found. <a href="#/">Back to the list</a></p>`; return; }
  const s = score(MODEL, p.raw, p.name !== "Unnamed" ? p.name : null, p.desc);
  const months = Math.max(1, Math.round(p.risk * 6));
  const funded = store.get()[p.id] || 0;
  app.innerHTML = `
    <p><a href="#/">← All pets</a></p>
    <div class="two">
      <div>
        <div class="ph panel" role="img" aria-label="${esc(p.type)} photo placeholder" style="font-size:5rem">${emoji(p.type)}</div>
        <h1>${esc(p.name)}</h1>
        <p class="muted">${esc(p.type)} · ${esc(p.breed)} · ${esc(p.color)} · ${GENDER[p.raw.Gender] || ""} · ${ageTxt(p.age)} · ${esc(p.state)} · ${p.fee ? `fee RM ${p.fee}` : "free adoption"}</p>
        <div class="panel"><p>${esc(p.desc)}</p></div>
        <h2>Why the model expects a long wait</h2>
        <ul class="why">${s.top.map(([k, v]) => `<li>${esc(nice(k))}: ${v > 0 ? `<span class="warn">raises</span>` : `<span class="ok">lowers</span>`} risk</li>`).join("")}</ul>
        <p class="muted">Explanations are the largest terms of a simple logistic model. They describe the prediction, not the pet's worth.</p>
      </div>
      <div>
        <div class="panel">
          <div class="big">${pct(p.risk)}</div>
          <div>chance ${esc(p.name)} is still waiting after 100 days</div>
          <p class="muted">Expected extra time in care if not adopted soon: about ${months} month${months > 1 ? "s" : ""}, roughly RM ${months * COST_PER_MONTH_MYR} of food and vet care (assumed RM ${COST_PER_MONTH_MYR}/month).</p>
          <h2>Sponsor ${esc(p.name)}'s stay</h2>
          <form id="sponsor" novalidate>
            <div class="amounts" role="group" aria-label="Monthly amount">
              ${[10, 20, 40].map((a, i) => `<button type="button" data-amt="${a}" aria-pressed="${i === 1}">RM ${a}/mo</button>`).join("")}
            </div>
            <label>Your email (for the receipt)<input type="email" name="email" required autocomplete="email" placeholder="you@example.com"></label>
            <div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
            <p class="muted">Simulated sandbox checkout. No card is collected and no money moves in this demo.</p>
            <button class="btn" type="submit">Sponsor monthly (demo)</button>
            <p id="msg" role="status"></p>
          </form>
          ${funded ? `<p class="ok">This browser has sponsored RM ${funded}/month (demo).</p>` : ""}
        </div>
      </div>
    </div>`;
  let amt = 20;
  app.querySelectorAll(".amounts button").forEach(b => b.onclick = () => {
    amt = +b.dataset.amt; app.querySelectorAll(".amounts button").forEach(x => x.setAttribute("aria-pressed", x === b));
  });
  const form = document.getElementById("sponsor"), msg = document.getElementById("msg");
  const opened = Date.now();
  form.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(form);
    // Abuse safeguards (client-side demo; production needs server-side checks + payment-provider fraud tools):
    if (fd.get("website")) { msg.textContent = "Submission blocked."; return; }               // honeypot field filled by bots
    if (Date.now() - opened < 1500) { msg.textContent = "Please take a moment before submitting."; return; }  // too-fast submit
    const last = +sessionStorage.getItem("lss_last") || 0;
    if (Date.now() - last < 10000) { msg.textContent = "Please wait a few seconds between sponsorships."; return; } // rate limit
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fd.get("email") || "")) { msg.textContent = "Please enter a valid email."; return; }
    sessionStorage.setItem("lss_last", Date.now());
    store.add(p.id, amt);
    msg.innerHTML = `<span class="ok">Thank you! Simulated sponsorship of RM ${amt}/month recorded in this browser only.</span>`;
  };
}

const FIELDS = [
  ["Type", "Species", [[1, "Dog"], [2, "Cat"]]],
  ["Gender", "Gender", [[1, "Male"], [2, "Female"]]],
  ["MaturitySize", "Adult size", [[1, "Small"], [2, "Medium"], [3, "Large"], [4, "Extra large"]]],
  ["FurLength", "Fur", [[1, "Short"], [2, "Medium"], [3, "Long"]]],
  ["Vaccinated", "Vaccinated", [[1, "Yes"], [2, "No"], [3, "Not sure"]]],
  ["Dewormed", "Dewormed", [[1, "Yes"], [2, "No"], [3, "Not sure"]]],
  ["Sterilized", "Sterilised", [[1, "Yes"], [2, "No"], [3, "Not sure"]]],
  ["Health", "Health", [[1, "Healthy"], [2, "Minor injury"], [3, "Serious injury"]]],
];

function scorePage() {
  app.innerHTML = `
    <h1>Score a new listing</h1>
    <p class="muted">For rescuers: see how likely a listing is to wait 100+ days, and which details move the estimate. Runs in your browser; nothing is sent anywhere.</p>
    <form id="sf" class="panel">
      <div class="formgrid">
        ${FIELDS.map(([k, l, opts]) => `<label>${l}<select name="${k}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>`).join("")}
        <label>Age (months)<input name="Age" type="number" min="0" max="250" value="6"></label>
        <label>Adoption fee (RM)<input name="Fee" type="number" min="0" max="3000" value="0"></label>
        <label>Number of photos<input name="PhotoAmt" type="number" min="0" max="30" value="3"></label>
        <label>Has a name<select name="hasname"><option value="1">Yes</option><option value="0">No</option></select></label>
        <label>Mixed breed<select name="mixed"><option value="1">Yes</option><option value="0">No</option></select></label>
      </div>
      <label style="margin-top:.75rem">Description<textarea name="desc" maxlength="3000" placeholder="Friendly, playful puppy rescued from the street, vaccinated and dewormed…"></textarea></label>
      <p><button class="btn" type="submit">Estimate</button></p>
      <div id="out" role="status"></div>
    </form>`;
  const f = document.getElementById("sf");
  f.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(f), num = k => Math.max(0, Math.min(3000, Number(fd.get(k)) || 0));
    const raw = { Quantity: 1, VideoAmt: 0, Color1: 1, State: 41326, Breed2: 0,
                  Breed1: fd.get("mixed") === "1" ? 307 : (fd.get("Type") === "1" ? 109 : 266) };
    for (const [k] of FIELDS) raw[k] = Number(fd.get(k));
    raw.Age = num("Age"); raw.Fee = num("Fee"); raw.PhotoAmt = num("PhotoAmt");
    const desc = String(fd.get("desc") || "").slice(0, 3000);
    const s = score(MODEL, raw, fd.get("hasname") === "1" ? "x" : null, desc);
    document.getElementById("out").innerHTML = `<p class="big">${pct(s.p)}</p><p>estimated chance of waiting 100+ days
      (average listing: 28%).</p><ul class="why">${s.top.map(([k, v]) => `<li>${esc(nice(k))}: ${v > 0 ? `<span class="warn">raises</span>` : `<span class="ok">lowers</span>`} the estimate</li>`).join("")}</ul>
      <p class="muted">State defaults to Selangor and colour to black for this quick form.</p>`;
  };
}

async function howPage() {
  let metrics = "";
  try { metrics = await (await fetch("metrics.html")).text(); } catch {}
  app.innerHTML = `
    <h1>How it works</h1>
    <div class="panel">
      <p><b>The idea.</b> Pets that wait longest cost shelters the most in food and vet care, and they get the least attention.
      A small model trained on ~15,000 historical PetFinder.my listings estimates each pet's chance of still being unadopted after 100 days.
      Those pets are featured first, and donors sponsor their stay with a small monthly amount.</p>
      <p><b>The model.</b> Logistic regression on listing fields (species, age, fee, health, vaccination, photos…) plus the words of the description.
      Validated with 5-fold cross-validation grouped by rescuer, so no rescuer's listings appear in both training and testing. Cross-validated AUC ${MODEL.cv_auc}.</p>
      <p><b>Cost.</b> The site is static files, and the model is a ~100 KB JSON file scored in the visitor's browser, so hosting is free-tier and inference costs nothing.</p>
      <p><b>Limits.</b> The data is historical (pre-2019) and the model only reads listing fields, not photos. Explanations show what drives the estimate, not a pet's value.</p>
    </div>
    ${metrics}`;
}

function route() {
  const h = location.hash || "#/";
  if (h.startsWith("#/pet/")) return petPage(decodeURIComponent(h.slice(6)));
  if (h.startsWith("#/score")) return scorePage();
  if (h.startsWith("#/how")) return howPage();
  return gallery();
}

(async () => {
  [MODEL, PETS] = await Promise.all([loadModel("model.json"), fetch("pets.json").then(r => r.json())]);
  window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
  route();
})();
