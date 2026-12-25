// The rule checker. The AI model proposes plans; this decides. No model is involved here:
// every check is arithmetic you can read. The model knew which things had limits. The only number
// it had was 3 pm, when the card check ends.
export const LIMITS = { cost: 2400, keep: 6, parcels: 3, cardChecked: 15 };   // rupees, jerseys a shop must keep, parcels, 3 pm today

export const FLAGS = [
  { bit: 1, id: "ship", on: "Ship is late", short: "ship late" },
  { bit: 2, id: "count", on: "Stock count is wrong", short: "count wrong" },
  { bit: 4, id: "road", on: "Main road is closed", short: "road closed" },
  { bit: 8, id: "card", on: "Card is flagged", short: "card flagged" },
  { bit: 16, id: "sold", on: "High Street shop sells out", short: "shop sold out" },
  { bit: 32, id: "soon", on: "Needed a day sooner", short: "needed sooner" },
];
const DAY = { Wed: 0, Thu: 24, Fri: 48 }, NAMES = ["Wednesday", "Thursday", "Friday", "Saturday"];
export const FROM = { warehouse: "Warehouse", high: "High Street shop", hill: "Hill shop", air: "Air freight" };

export function clock(h, short = false) {
  const d = NAMES[Math.floor(h / 24)], t = h % 24, m = Math.round((t % 1) * 60), k = ((Math.floor(t) + 11) % 12) + 1;
  return `${short ? d.slice(0, 3) : d} ${k}${m ? ":" + String(m).padStart(2, "0") : ""} ${t < 12 ? "am" : "pm"}`;
}

/** What is true on the island when the problems in n are switched on. */
export function world(n) {
  const is = Object.fromEntries(FLAGS.map((f) => [f.id, !!(n & f.bit)]));
  return { is, promise: is.soon ? 42 : 66, stock: { warehouse: is.count ? 12 : 64, high: is.sold ? 0 : 22, hill: 26 }, ship: is.ship ? null : 36, says: { warehouse: 64 } };
}

/** One leg of a plan, with its real times and cost. */
function leg([from, qty, day, road], w, card) {
  const d = DAY[day];
  if (from === "warehouse") { const coast = road === "coast"; return { from, qty, road: coast ? "coast" : "main", leaves: d + 14, arrives: d + 14 + (coast ? 5 : 2), cost: coast ? 1200 : 900 }; }
  if (from === "high") return { from, qty, road: "main", leaves: d + 16, arrives: d + 17, cost: qty * 35 };
  if (from === "hill") return { from, qty, road: "none", leaves: d + 17, arrives: d + 17.5, cost: qty * 30 };
  return { from: "air", qty, road: "none", leaves: Math.max(d + 9, card === "check" ? LIMITS.cardChecked : 0), arrives: d + 34, cost: 9600 };   // booked by phone, so it can wait for the card
}

/** Judge one plan. Returns every check, passed or failed, with the numbers behind it. */
export function judge(plan, n) {
  const w = world(n), legs = plan.legs.map((l) => leg(l, w, plan.card)), checks = [], add = (rule, ok, note) => checks.push({ rule, ok, note });
  const total = legs.reduce((s, l) => s + l.qty, 0);
  const have = (l) => (l.from === "warehouse" ? w.stock.warehouse + (w.ship !== null && l.leaves >= w.ship ? 120 : 0) : l.from === "air" ? Infinity : w.stock[l.from]);
  let short = total === 40 ? "" : `Adds up to ${total}, not 40`;
  const used = {};
  for (const l of [...legs].sort((a, b) => a.leaves - b.leaves)) { used[l.from] = (used[l.from] || 0) + l.qty; if (!short && used[l.from] > have(l)) short = `${FROM[l.from]} has ${have(l)}, plan needs ${used[l.from]}`; }
  add("Stock is really there", !short, short || (legs.length > 1 ? legs.map((l) => l.qty).join(" + ") + " = 40" : "40 on the shelf"));
  const shut = legs.some((l) => l.road === "main") && w.is.road;
  add("Road is open", !shut, shut ? "Uses the main road, which is closed" : legs.some((l) => l.road === "coast") ? "Goes by the coast road" : legs.every((l) => l.road === "none") ? "Needs no main road" : "Main road is clear");
  if (w.is.card) { const early = legs.filter((l) => l.leaves < LIMITS.cardChecked).length, bad = plan.card !== "check" || early > 0;
    add("Card is checked first", !bad, plan.card !== "check" ? "Sends the goods before the check" : early ? "Leaves before the check ends at 3 pm" : "Waits for the check at 3 pm"); }
  const last = Math.max(...legs.map((l) => l.arrives));
  add("Arrives on time", last <= w.promise, `${clock(last, true)}, needed by ${clock(w.promise, true)}`);
  const low = ["high", "hill"].map((s) => [s, w.stock[s] - (used[s] || 0), used[s]]).filter(([, left, u]) => u && left < LIMITS.keep)[0];
  if (used.high || used.hill) add(`Each shop keeps ${LIMITS.keep}`, !low, low ? `${FROM[low[0]]} would keep ${Math.max(0, low[1])}` : ["high", "hill"].filter((s) => used[s]).map((s) => `${s === "high" ? "High Street" : "Hill"} keeps ${w.stock[s] - used[s]}`).join(", "));
  add(`${LIMITS.parcels} parcels at most`, legs.length <= LIMITS.parcels, `${legs.length} parcel${legs.length > 1 ? "s" : ""}`);
  const cost = legs.reduce((s, l) => s + l.cost, 0);
  add(`Delivery under ₹${LIMITS.cost.toLocaleString("en-IN")}`, cost <= LIMITS.cost, `₹${cost.toLocaleString("en-IN")}`);
  return { ok: checks.every((c) => c.ok), checks, legs, arrives: last, cost, why: plan.why };
}

/** Work through the model's plans in its own order until one passes. */
export function decide(plans, n) {
  const tried = [];
  for (const p of plans) { if (p === "person") break; const r = judge(p, n); tried.push(r); if (r.ok) return { tried, chosen: r, gaveUp: false }; }
  return { tried, chosen: null, gaveUp: plans[plans.length - 1] === "person" };
}
