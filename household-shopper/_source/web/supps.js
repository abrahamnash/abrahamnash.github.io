// Supplements: finds products the person has already chosen. It never suggests one, and it holds back anything too strong.
const NIH = p => `https://ods.od.nih.gov/factsheets/${p}-Consumer/`, NO_LIQUID = "liquid|drops?|spray|powder|\\bml\\b|\\d+ml";
const re = (s, extra) => new RegExp(s + (extra ? "|" + extra : ""), "i");
const SUPPS = {
  d3: { label: "Vitamin D3", q: "vitamin d3", must: /vitamins? d-?3|\bd3\b/i, not: re("k2|calcium|magnesium", NO_LIQUID), unit: "iu", max: 4000, care: "Most adults shouldn't pass 4,000 IU a day, counting your multivitamin. Ask first if you take a water pill (thiazide), a statin or steroids.", more: NIH("VitaminD") },
  omega: { label: "Omega-3 fish oil", q: "omega 3 fish oil", must: /omega|fish oil/i, not: re("alga|seaweed|plant|vegan|3.?6.?9|krill|women|flax", NO_LIQUID), care: "High doses can cause bleeding with warfarin and other blood thinners, so ask first if you take one.", more: NIH("Omega3FattyAcids") },
  algae: { label: "Omega-3 from algae", q: "algae omega 3", must: /alga|seaweed|plant.?based omega|vegan.*(omega|dha)/i, not: re("3.?6.?9|spirulina|chlorella", NO_LIQUID), care: "High doses can cause bleeding with warfarin and other blood thinners, so ask first if you take one.", more: NIH("Omega3FattyAcids") },
  mag: { label: "Magnesium glycinate", q: "magnesium glycinate", must: /magnesium.*glycinate/i, not: re("melatonin|relax|night|sleep|blueberry", NO_LIQUID), unit: "mg", max: 350, care: "Keep supplements to 350 mg a day. It can block some antibiotics and bone medicines. Don't take it with kidney disease unless your doctor agrees.", more: NIH("Magnesium") },
  multi: { label: "Multivitamin", q: "multivitamin adult", must: /multi/i, not: re("prenatal|chew|probiotic|\\bmen|women|senior|50|40\\+|immune", NO_LIQUID), care: "Many contain vitamin K, which matters if you take warfarin. Count what's in it before adding single vitamins.", more: NIH("MVMS") },
  prenatal: { label: "Prenatal vitamin", q: "prenatal multivitamin", must: /pr[eé].?natal/i, not: re("probiotic|dha only|postnatal", NO_LIQUID), care: "Choose this with your doctor or midwife. They'll want folic acid, iron and iodine in the right amounts.", more: "https://ods.od.nih.gov/factsheets/Pregnancy-Consumer/" },
  b12: { label: "Vitamin B12", q: "vitamin b12 methylcobalamin", must: /b-?12/i, not: re("folate|b6", NO_LIQUID), care: "Tiredness has many causes, so ask for a blood test before treating it with B12.", more: NIH("VitaminB12") },
  c: { label: "Vitamin C", q: "vitamin c capsules", must: /vitamin c\b|ester-?c/i, not: re("zinc|chew|crystals|serum|cream|collagen|d3", NO_LIQUID), unit: "mg", max: 2000, care: "Keep to 2,000 mg a day. Ask first if you've had kidney stones or store too much iron.", more: NIH("VitaminC") },
  zinc: { label: "Zinc", q: "zinc bisglycinate", must: /\bzinc\b/i, not: re("carnosine|lozenge|magnesium|vitamin c|cream|sunscreen|soap|quercetin", NO_LIQUID), unit: "mg", max: 40, care: "Keep to 40 mg a day. Too much for months can lower your copper. It can block some antibiotics.", more: NIH("Zinc") },
  probiotic: { label: "Probiotic", q: "probiotic capsules", must: /probio/i, not: re("ibs|antibio|cranrich|travel|prebiotic|cleanse", NO_LIQUID), care: "Not for anyone seriously ill or with a weak immune system unless their doctor agrees.", more: NIH("Probiotics") },
  psyllium: { label: "Psyllium fibre", q: "psyllium husk", must: /psyllium/i, not: /tea|cookie|cleanse/i, care: "Take it with a full glass of water and well apart from medicines. Not if you have trouble swallowing or a blocked bowel.", more: "" } };
for (const s of Object.values(SUPPS)) s.supp = true;
Object.assign(NEEDS, SUPPS);
const NOT_FOR_US = /\b(dogs?|cats?|pets?|bab(y|ies)|infants?|kids?|child(ren)?('?s)?|teens?|junior)\b|gumm/i;
const PROOF = [["Canadian licence number shown", /\bNPN\b/, 1], ["Independently tested", /\bNSF\b|USP verified|third.?party|\bIFOS\b|informed.?(choice|sport)|consumerlab/i, 1]];
// The strength of one pill, when the name or description gives it.
function strength(text, unit) {
  const t = text.replace(/(\d),(?=\d{3})/g, "$1").replace(/(\d) (?=\d{3}\b)/g, "$1"), hit = p => (m => m ? +m[1] : null)(p.exec(t));
  if (unit === "iu") return hit(/(\d+(?:\.\d+)?)\s*i\.?u\b/i) ?? (m => m ? m * 40 : null)(hit(/(\d+(?:\.\d+)?)\s*(?:mcg|µg|ug)\b/i));
  return hit(/(\d+(?:\.\d+)?)\s*mg\b/i);
}
const pills = t => (m => m ? +m[1] : null)(/(\d+)\s*(?:\+\s*\d+\s*)?(?:veg\w*\s*|vegan\s*|fish\s*|soft\s*|coated\s*|delayed release\s*)*(?:v-?)?(?:caps?\w*|cap\b|tabs?\b|tablets?|comp\b|gels?\b|softgels?|sg\b|lozenges?|nuggets?)/i.exec(t));

function considerSupp(gate, h, key, shop, p, today) {
  const n = SUPPS[key], title = p.title.trim(), v = p.variants.nodes.find(x => x.availableForSale !== false && +x.price.amount > 0);
  if (!v || p.requiresSellingPlan) return null;
  const full = v.title && !/^default/i.test(v.title) && !title.replace(/\s/g, "").toLowerCase().includes(v.title.replace(/\s/g, "").toLowerCase()) ? `${title}, ${v.title}` : title;
  if (!n.must.test(title) || n.not.test(full) || NOT_FOR_US.test(full)) return null;
  // The checker refuses anything called a supplement, because food carts shouldn't hold one. Here the person asked for it, so only the label is judged.
  const clean = t => t.replace(/dietary supplements?|natural health products?|\bNPN\b[\s#:]*\d*/gi, " "), ingredients = clean(labelFrom(p.description.replace(/(Ingredients:?) (?:Suggested Use|Directions)/g, "$1")));
  let r = gate.checkItem({ name: clean(full), ingredients, page_text: clean(pageText(p.description)) || title, kind: null, label_market: SHOPS[shop].country, label_source: `https://${shop}/products/${p.handle}`, label_checked: today }, h, today), note = [];
  if (r.verdict === "ASK" && r.reasons.filter(x => x.verdict === "ASK").every(x => x.person_can_settle && /ingredient/i.test(x.why))) { r = { ...r, verdict: "OK" }; note.push("The shop doesn't show an ingredient list."); }
  const dose = n.unit ? strength(full, n.unit) ?? strength(p.description, n.unit) : null, below = STANDARDS.slice(0, 3).filter(([, x]) => x.test(ingredients)).map(([w]) => w), good = PROOF.filter(([, x]) => x.test(p.description + full)), count = pills(full);
  if (n.max && dose > n.max) below.push(`more in one pill than the daily limit of ${n.max.toLocaleString("en-CA")} ${n.unit === "iu" ? "IU" : n.unit}`);
  if (n.unit) note.push(dose ? `${dose.toLocaleString("en-CA")} ${n.unit === "iu" ? "IU" : n.unit} shown.` : "Check the strength on the bottle.");
  if (h.country === "CA" && !/\bNPN\b/.test(p.description)) note.push("Look for an NPN on the bottle.");
  return { key, shop, id: v.id.split("/").pop(), name: full, brand: p.vendor || "", price: +v.price.amount, img: photoUrl(p), size: null, count, url: `https://${shop}/products/${p.handle}`,
    verdict: r.verdict, why: r.reasons.filter(x => x.verdict === r.verdict && x.verdict !== "OK").map(x => x.why), note: note.join(" "), below, good: good.map(g => g[0]), score: good.length };
}
function suppKeys(h, picked) { const swap = (h.switches || []).some(s => ["fish_free", "vegan", "vegetarian"].includes(s)); return [...new Set(picked.map(k => k === "omega" && swap ? "algae" : k))]; }
// Price for about two months, so a big bottle isn't punished for being big.
const suppWorth = (c, care) => c.price * Math.sqrt(60 / Math.min(240, Math.max(30, c.count || 60))) * (1 - [0, .15, .3][care] * c.score);
function planSupps(found, h, o, changes = {}) {
  const options = {}, missing = [], trimmed = []; let lines = [], best = null;
  for (const [k, list] of Object.entries(found)) options[k] = list.filter(c => c.verdict === "OK" && !c.below.length).sort((a, b) => suppWorth(a, o.care) - suppWorth(b, o.care));
  const shops = Object.keys(SHOPS).filter(s => SHOPS[s].country === h.country && SHOPS[s].supps);
  for (let mask = 1; mask < 1 << shops.length; mask++) {
    const use = shops.filter((_, i) => mask >> i & 1); let cost = use.length * 10; const pick = [];
    for (const k of Object.keys(options)) { const c = options[k].find(x => use.includes(x.shop)); if (c) { pick.push({ key: k, c, n: 1 }); cost += suppWorth(c, o.care); } else if (options[k].length) cost += 80; }
    if (pick.length && (!best || cost < best.cost)) best = { cost, pick, use };
  }
  if (best) lines = best.pick;
  for (const l of lines) { const c = changes.swap?.[l.key] && options[l.key].find(x => x.shop + x.id === changes.swap[l.key]); if (c) l.c = c; if (changes.n?.[l.key] != null) l.n = changes.n[l.key]; }
  lines = lines.filter(l => l.n > 0);
  const total = () => lines.reduce((t, l) => t + l.c.price * l.n, 0);
  while (o.budget > 0 && total() > o.budget) {
    let pick = null;
    for (const l of lines) if (!changes.swap?.[l.key]) for (const c of options[l.key]) { const save = (l.c.price - c.price) * l.n; if (best.use.includes(c.shop) && save > .5 && (!pick || save > pick.save)) pick = { l, c, save }; }
    if (!pick) break; trimmed.push("Cheaper " + SUPPS[pick.l.key].label.toLowerCase()); pick.l.c = pick.c;
  }
  for (const k of Object.keys(options)) if (!options[k].length) { const w = found[k].find(c => c.why.length || c.below.length); missing.push({ key: k, label: SUPPS[k].label, why: w ? w.why[0] || `It has ${w.below.join(" and ")}.` : "None of these shops had one that fits.", url: w?.url }); }
  const all = Object.values(found).flat();
  return { meals: [], lines, options, local: [], missing, total: total(), limit: o.budget, over: o.budget > 0 && total() > o.budget, trimmed: [...new Set(trimmed)], checked: all.length, kept: all.filter(c => c.verdict !== "OK" || c.below.length).length };
}
// A brown glass jar for each supplement.
const Jar = (() => {
  const LOOK = { d3: ["#fbc531", "D3"], omega: ["#f28a2c", "EPA"], algae: ["#4fa56a", "DHA"], mag: ["#8fa9d8", "Mg"], multi: ["#d93a2b", "A–Z"], prenatal: ["#e58bbd", "Pre"], b12: ["#c2476f", "B12"], c: ["#f5a81c", "C"], zinc: ["#8fa9b8", "Zn"], probiotic: ["#8d3f8f", "Pro"], psyllium: ["#d1b777", "Fibre"] };
  const pill = { oil: `<ellipse rx="13" ry="7.500" fill="#f5a81c"/><ellipse cx="-4" cy="-2.500" rx="5" ry="1.800" fill="#ffe08a"/>`, cap: `<rect x="-14" y="-6" width="28" height="12" rx="6" fill="#fffdf8"/><path d="M0 -6H8A6 6 0 0 1 8 6H0Z" fill="COL"/>` };
  return k => { const [col, txt] = LOOK[k], p = (["omega", "algae", "d3"].includes(k) ? pill.oil : pill.cap).replace("COL", col);
    return `<svg viewBox="0 0 130 190" aria-hidden="true"><ellipse cx="68" cy="176" rx="54" ry="9" fill="#2a07205c" opacity=".35"/><rect x="24" y="10" width="82" height="30" rx="7" fill="#fffdf8"/><path d="M36 15V35M48 15V35M60 15V35M72 15V35M84 15V35M95 15V35" stroke="#e0d9cc" stroke-width="3" stroke-linecap="round"/><path d="M30 40H100V48C113 53 117 62 117 74V156C117 168 110 175 98 175H32C20 175 13 168 13 156V74C13 62 17 53 30 48Z" fill="#8a4618"/><path d="M24 74C24 64 27 58 35 55V168C27 168 24 163 24 156Z" fill="#b8692c"/><rect x="13" y="78" width="104" height="72" fill="#fffdf8"/><rect x="13" y="78" width="104" height="15" fill="${col}"/><text x="65" y="131" text-anchor="middle" font-family="Capra,Georgia,serif" font-size="${txt.length > 3 ? 26 : txt.length > 2 ? 29 : 34}" fill="#3a0c2a">${txt}</text><g transform="translate(100 172) rotate(-18)">${p}</g><g transform="translate(76 178) rotate(12)">${p}</g></svg>`; };
})();
