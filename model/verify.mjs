import { readFileSync } from "fs";
import { score } from "./site/model.js";
const model = JSON.parse(readFileSync("site/model.json"));
const ver = JSON.parse(readFileSync("verify_sample.json"));
let maxd = 0;
for (const v of ver) maxd = Math.max(maxd, Math.abs(score(model, v.raw, v.name, v.desc).p - v.p));
console.log(`JS vs Python on ${ver.length} profiles: max |diff| = ${maxd.toExponential(2)}`);
process.exit(maxd < 1e-3 ? 0 : 1);
