// Reads a line the way a person writes it: 1,200 + 18%, 5 km in miles, rent = 24000, sqrt(2) * 3.
const D = {
  length: { m: 1, km: 1e3, cm: .01, mm: .001, um: 1e-6, nm: 1e-9, mi: 1609.344, yd: .9144, ft: .3048, in: .0254, nmi: 1852 },
  mass: { kg: 1, g: .001, mg: 1e-6, t: 1000, lb: .45359237, oz: .028349523125, st: 6.35029318, tola: .0116638038 },
  volume: { l: 1, ml: .001, m3: 1000, gal: 3.785411784, qt: .946352946, pt: .473176473, cup: .2365882365, floz: .0295735295625, tbsp: .01478676478125, tsp: .00492892159375 },
  area: { m2: 1, km2: 1e6, cm2: 1e-4, ha: 1e4, acre: 4046.8564224, ft2: .09290304, yd2: .83612736, mi2: 2589988.110336, cent: 40.468564224, ground: 222.967296 },
  time: { s: 1, ms: .001, min: 60, h: 3600, day: 86400, week: 604800, month: 2629746, year: 31556952 },
  speed: { "m/s": 1, "km/h": 1 / 3.6, mph: .44704, knot: 1852 / 3600 },
  data: { B: 1, bit: .125, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 },
  pressure: { Pa: 1, kPa: 1e3, bar: 1e5, psi: 6894.757293168, atm: 101325, mmHg: 133.322387415 },
  energy: { J: 1, kJ: 1e3, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.05585262 },
  power: { W: 1, kW: 1e3, MW: 1e6, hp: 745.69987158227 },
  angle: { rad: 1, deg: Math.PI / 180, turn: 2 * Math.PI },
  temperature: { C: 1, F: 1, K: 1 },
};
export const UNITS = D;
export const NAMES = { m: "metres", km: "kilometres", cm: "centimetres", mm: "millimetres", um: "micrometres", nm: "nanometres", mi: "miles", yd: "yards", ft: "feet", in: "inches", nmi: "nautical miles", kg: "kilograms", g: "grams", mg: "milligrams", t: "tonnes", lb: "pounds", oz: "ounces", st: "stone", tola: "tola", l: "litres", ml: "millilitres", m3: "cubic metres", gal: "gallons (US)", qt: "quarts (US)", pt: "pints (US)", cup: "cups (US)", floz: "fluid ounces (US)", tbsp: "tablespoons", tsp: "teaspoons", m2: "square metres", km2: "square kilometres", cm2: "square centimetres", ha: "hectares", acre: "acres", ft2: "square feet", yd2: "square yards", mi2: "square miles", cent: "cents (land)", ground: "grounds (2,400 sq ft)", s: "seconds", ms: "milliseconds", min: "minutes", h: "hours", day: "days", week: "weeks", month: "months", year: "years", "m/s": "metres per second", "km/h": "kilometres per hour", mph: "miles per hour", knot: "knots", B: "bytes", bit: "bits", kB: "kilobytes", MB: "megabytes", GB: "gigabytes", TB: "terabytes", KiB: "kibibytes", MiB: "mebibytes", GiB: "gibibytes", TiB: "tebibytes", Pa: "pascals", kPa: "kilopascals", bar: "bar", psi: "psi", atm: "atmospheres", mmHg: "mmHg", J: "joules", kJ: "kilojoules", cal: "calories", kcal: "kilocalories", Wh: "watt hours", kWh: "kilowatt hours", BTU: "BTU", W: "watts", kW: "kilowatts", MW: "megawatts", hp: "horsepower", rad: "radians", deg: "degrees", turn: "turns", C: "°C", F: "°F", K: "kelvin" };
const ALIAS = { metre: "m", meter: "m", kilometre: "km", kilometer: "km", kms: "km", centimetre: "cm", centimeter: "cm", millimetre: "mm", millimeter: "mm", mile: "mi", yard: "yd", foot: "ft", feet: "ft", inch: "in", inches: "in", kilogram: "kg", kilo: "kg", kgs: "kg", gram: "g", gm: "g", gms: "g", tonne: "t", ton: "t", pound: "lb", lbs: "lb", ounce: "oz", stone: "st", litre: "l", liter: "l", ltr: "l", L: "l", mL: "ml", gallon: "gal", sqft: "ft2", sqm: "m2", hectare: "ha", sec: "s", second: "s", minute: "min", hr: "h", hrs: "h", hour: "h", kmph: "km/h", kph: "km/h", celsius: "C", "°C": "C", fahrenheit: "F", "°F": "F", kelvin: "K", degree: "deg", "°": "deg", byte: "B", KB: "kB", calorie: "cal", watt: "W", joule: "J" };
const U = new Map(); for (const [dim, set] of Object.entries(D)) for (const u of Object.keys(set)) U.set(u, dim);
export function unit(w) { if (!w) return null; if (U.has(w)) return w; if (Object.hasOwn(ALIAS, w)) return ALIAS[w]; const l = w.toLowerCase(); if (Object.hasOwn(ALIAS, l)) return ALIAS[l]; const s = l.replace(/s$/, ""); if (s !== l && s.length > 2) { if (Object.hasOwn(ALIAS, s)) return ALIAS[s]; if (U.has(s)) return s; } return null; }
export const dimension = (u) => U.get(u);
const toBase = (v, u) => u === "F" ? (v - 32) / 1.8 : u === "K" ? v - 273.15 : v * D[U.get(u)][u], fromBase = (v, u) => u === "F" ? v * 1.8 + 32 : u === "K" ? v + 273.15 : v / D[U.get(u)][u];
export function convert(v, a, b) { if (U.get(a) !== U.get(b)) throw new Error(`${NAMES[a]} cannot become ${NAMES[b]}`); return a === b ? v : fromBase(toBase(v, a), b); }

const gamma = (n) => { if (n < 0 || !Number.isInteger(n)) throw new Error("Factorial needs a whole number"); if (n > 170) return Infinity; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const trig = (f) => (v, c) => { const x = c.deg ? v * Math.PI / 180 : v, r = f(x); return Math.abs(r) < 1e-15 ? 0 : r; }, arc = (f) => (v, c) => c.deg ? f(v) * 180 / Math.PI : f(v);
const F = { sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log2: Math.log2, floor: Math.floor, ceil: Math.ceil, sign: Math.sign, sin: trig(Math.sin), cos: trig(Math.cos), tan: (v, c) => { const x = c.deg ? v * Math.PI / 180 : v; if (Math.abs(Math.cos(x)) < 1e-15) throw new Error("tan has no value there"); const r = Math.tan(x); return Math.abs(r) < 1e-15 ? 0 : r; }, asin: arc(Math.asin), acos: arc(Math.acos), atan: arc(Math.atan), sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, fact: gamma };
const M = { log: (a) => a.length > 1 ? Math.log(a[0]) / Math.log(a[1]) : Math.log10(a[0]), round: (a) => { const k = 10 ** (a[1] || 0); return Math.round((a[0] + Math.sign(a[0]) * 1e-12) * k) / k; }, root: (a) => a[0] < 0 && a[1] % 2 ? -((-a[0]) ** (1 / a[1])) : a[0] ** (1 / a[1]), pow: (a) => a[0] ** a[1], mod: (a) => a[0] - a[1] * Math.floor(a[0] / a[1]), min: (a) => Math.min(...a), max: (a) => Math.max(...a), sum: (a) => a.reduce((x, y) => x + y, 0), avg: (a) => a.reduce((x, y) => x + y, 0) / a.length, mean: (a) => M.avg(a), median: (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }, stdev: (a) => { const m = M.avg(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); }, gcd: (a) => a.reduce(gcd), lcm: (a) => a.reduce((x, y) => x && y ? Math.abs(x * y) / gcd(x, y) : 0), ncr: ([n, r]) => { if (r < 0 || r > n) return 0; r = Math.min(r, n - r); let v = 1; for (let i = 1; i <= r; i++) v = v * (n - r + i) / i; return Math.round(v); }, npr: ([n, r]) => { let v = 1; for (let i = 0; i < r; i++) v *= n - i; return v; }, hypot: (a) => Math.hypot(...a) };
export const FUNCTIONS = [...Object.keys(F), ...Object.keys(M)];
const K = { pi: Math.PI, "π": Math.PI, tau: 2 * Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2 }, SCALE = { k: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, crore: 1e7, crores: 1e7, cr: 1e7, million: 1e6, billion: 1e9, thousand: 1e3 };

function lex(s) {
  const out = []; let i = 0; s = s.replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-").replace(/√/g, " sqrt ").replace(/²/g, "^2").replace(/³/g, "^3");
  while (i < s.length) {
    const r = s.slice(i); let m;
    if ((m = /^\s+/.exec(r)) || (m = /^[₹$€£]/.exec(r))) { i += m[0].length; continue; }
    if ((m = /^0x[\da-f]+|^0b[01]+|^0o[0-7]+/i.exec(r))) { out.push({ t: "n", v: Number(m[0]) }); i += m[0].length; continue; }
    if ((m = /^(?:\d{1,3}(?:,\d{2,3})+(?!\d)|\d+)(?:\.\d*)?(?:e[+-]?\d+)?|^\.\d+(?:e[+-]?\d+)?/i.exec(r))) { out.push({ t: "n", v: Number(m[0].replace(/,/g, "")), at: i }); i += m[0].length; continue; }
    if ((m = /^(?:km\/h|m\/s)(?![\w])/.exec(r)) || (m = /^°[CF]?/.exec(r)) || (m = /^[\p{L}_][\p{L}\d_]*/u.exec(r))) { out.push({ t: "w", v: m[0] }); i += m[0].length; continue; }
    if ((m = /^\*\*|^[-+*/^%!(),=]/.exec(r))) { out.push({ t: m[0] === "**" ? "^" : m[0] }); i += m[0].length; continue; }
    throw new Error(`I cannot read "${r[0]}"`);
  }
  return out;
}
// What is left after two nearly equal decimals cancel is rounding noise, not an answer.
const near = (r, a) => r && Math.abs(r) < Math.abs(a) * 4e-16 * 4 ? 0 : r;
const Q = (v, u = null, pct = false) => ({ v, u, pct });
/** Does a line carry on from the answer above? "* 5", "+ 18%", "^2" and "in miles" do. "-5" is a negative number, "- 5" takes five away. */
const carries = (text, T) => { const k = T[0], w = k?.t === "w" ? k.v.toLowerCase() : ""; return ["*", "/", "^", "%", "!", "+"].includes(k?.t) || (k?.t === "-" && /^\s*[-−–]\s/.test(text)) || (w === "mod" && T.length > 1) || (/^(in|to|as)$/.test(w) && T.length === 2 && (T[1].t === "%" || (T[1].t === "w" && Boolean(unit(T[1].v))))); };
export function evaluate(text, ctx = {}) {
  const c = { deg: true, vars: {}, ans: 0, lines: [], ...ctx }, T = lex(text); let p = 0, target = null;
  if (T[0]?.t === "w" && T[1]?.t === "=") { target = T[0].v; if (Object.hasOwn(F, target) || Object.hasOwn(M, target) || Object.hasOwn(K, target)) throw new Error(`${target} is already taken`); p = 2; }
  const carried = "above" in c && carries(text, T); if (carried) { if (c.above?.v !== undefined) T.unshift({ t: "q", q: c.above }); else if (c.above || !/^[-+]$/.test(T[0].t)) throw new Error(c.above || "There is no answer above to use"); }
  const peek = () => T[p], is = (t) => T[p]?.t === t, word = (w) => T[p]?.t === "w" && T[p].v.toLowerCase() === w, need = (t) => { if (!is(t)) throw new Error(t === ")" ? "A bracket is still open" : `Expected ${t}`); p++; };
  const same = (a, b) => { if (a.u && b.u) return Q(convert(b.v, b.u, a.u), a.u); return b; };
  const expr = () => { let a = term(); while (is("+") || is("-")) { const o = T[p++].t, b = term(); if (b.pct && !a.pct) a = Q(o === "+" ? a.v * (1 + b.v / 100) : a.v * (1 - b.v / 100), a.u); else { const d = same(a, b); a = Q(near(o === "+" ? a.v + d.v : a.v - d.v, a.v), a.u || b.u, a.pct && b.pct); } } return a; };
  const plain = (q) => q.pct ? Q(q.v / 100, q.u) : q;
  const term = () => { let a = unary(); for (;;) { if (is("*") || is("/")) { const o = T[p++].t, b = plain(unary()); a = plain(a); if (a.u && b.u) { if (o === "*") throw new Error("Two units cannot be multiplied here"); a = Q(a.v / convert(b.v, b.u, a.u)); } else { if (o === "/" && b.v === 0) throw new Error("Nothing can be divided by zero"); if (o === "/" && b.u) throw new Error("A number cannot be divided by a unit here"); a = Q(o === "*" ? a.v * b.v : a.v / b.v, a.u || b.u); } } else if (word("of")) { p++; const b = unary(); a = Q(plain(a).v * b.v, b.u); } else if (word("mod")) { p++; a = Q(M.mod([a.v, unary().v])); } else if (is("(") || (peek()?.t === "w" && !/^(in|to|as|of|mod|off|on)$/i.test(peek().v))) { const b = plain(unary()); a = plain(a); if (a.u && b.u) throw new Error("Two units cannot be multiplied here"); a = Q(a.v * b.v, a.u || b.u); } else return a; } };
  const unary = () => { if (is("-")) { p++; const a = unary(); return Q(-a.v, a.u, a.pct); } if (is("+")) { p++; return unary(); } return power(); };
  const power = () => { const a = post(); if (is("^")) { p++; const b = unary(); if (a.u) throw new Error("A unit cannot be raised to a power here"); return Q(plain(a).v ** plain(b).v); } return a; };
  const post = () => { let a = atom(); for (;;) { if (is("!")) { p++; a = Q(gamma(a.v)); } else if (is("%")) { p++; a = Q(a.v, a.u, true); } else return a; } };
  const atom = () => {
    const k = T[p++]; if (!k) throw new Error("The line is not finished");
    if (k.t === "n") { let v = k.v; const n = peek(); if (n?.t === "w") { const l = n.v.toLowerCase(); if (Object.hasOwn(SCALE, l) && !(l in c.vars)) { p++; v *= SCALE[l]; } const w = peek(); if (w?.t === "w" && !Object.hasOwn(c.vars, w.v)) { const conv = /^(in|to|as)$/i.test(w.v) && T[p + 1]?.t === "w" && !/^(in|to|as)$/i.test(T[p + 1].v) && unit(T[p + 1].v), u = conv ? null : unit(w.v); if (u) { p++; return Q(v, u); } } } return Q(v); }
    if (k.t === "q") return { ...k.q };
    if (k.t === "(") { const a = expr(); need(")"); return a; }
    if (k.t === "w") {
      const w = k.v, l = w.toLowerCase();
      if (Object.hasOwn(c.vars, w)) return { ...c.vars[w] };
      if (Object.hasOwn(F, l)) { let a; if (is("(")) { p++; a = expr(); need(")"); } else a = unary(); if (/^(sin|cos|tan)$/.test(l) && a.u) return Q(F[l](convert(a.v, a.u, "rad"), { deg: false })); const keep = /^(abs|floor|ceil)$/.test(l) ? a.u : null; const v = F[l](plain(a).v, c); if (Number.isNaN(v)) throw new Error(`${l} has no real answer there`); return Q(v, keep); }
      if (Object.hasOwn(M, l) && is("(")) { p++; const a = [expr()]; while (is(",")) { p++; a.push(expr()); } need(")"); const u = /^(min|max|sum|avg|mean|median|stdev|round)$/.test(l) ? a[0].u : null; return Q(M[l](a.map((x, i) => i && u && x.u ? convert(x.v, x.u, u) : plain(x).v)), u); }
      if (l === "ans" || l === "prev") return typeof c.ans === "object" && c.ans ? { ...c.ans } : Q(c.ans);
      if (l === "total" || l === "sum" || l === "average" || l === "avg") { const L = c.lines; if (!L.length) return Q(0); const u = L.find((x) => x.u)?.u || null, s = L.reduce((x, y) => x + (u && y.u ? convert(y.v, y.u, u) : y.v), 0); return Q(l.startsWith("av") ? s / L.length : s, u); }
      if (Object.hasOwn(K, l)) return Q(K[l]);
      const u = unit(w); if (u) return Q(1, u);
      throw new Error(`I do not know "${w}" yet`);
    }
    throw new Error("Something is missing there");
  };
  let r = expr();
  if ((word("off") || word("on")) && r.pct) { const off = T[p++].v.toLowerCase() === "off", b = expr(); r = Q(b.v * (off ? 1 - r.v / 100 : 1 + r.v / 100), b.u); }
  if ((word("in") || word("to") || word("as")) && T[p + 1]) { p++; const w = T[p++]; if (w.t === "%") r = Q(r.v * 100, null, true); else { const u = unit(w.v); if (!u) throw new Error(`I do not know the unit "${w.v ?? ""}"`); r = Q(r.u ? convert(r.v, r.u, u) : r.v, u); } }
  if (p < T.length) throw new Error("I could not read the end of that line");
  if (Number.isNaN(r.v)) throw new Error("That has no real answer");
  return { ...r, target, carried };
}
export const tidy = (v, n = 13) => Number.isFinite(v) ? Number(v.toPrecision(n)) : v;
export function format(q, { group = "en-IN", places = null } = {}) {
  let v = tidy(q.v); if (!Number.isFinite(v)) return v > 0 ? "Too large" : "Too small";
  const a = Math.abs(v); let s;
  if (a && (a >= 1e15 || a < 1e-6)) { const [m, e] = v.toExponential(8).split("e"); s = `${Number(m)} × 10^${Number(e)}`; } else s = new Intl.NumberFormat(group, { maximumFractionDigits: places ?? Math.min(10, Math.max(0, 12 - Math.floor(Math.log10(a || 1)))), minimumFractionDigits: places ?? 0 }).format(v);
  return s.replace(/^-(0(?:\.0+)?)$/, "$1") + (q.pct ? "%" : q.u ? ` ${({ C: "°C", F: "°F", m2: "m²", m3: "m³", km2: "km²", cm2: "cm²", ft2: "ft²", yd2: "yd²", mi2: "mi²", floz: "fl oz" })[q.u] || q.u}` : "");
}
/** Every line of a sheet, top to bottom; later lines can use the names and answers above them. */
export function sheet(text, opt = {}) {
  const vars = {}; let ans = Q(0), lines = [], above = null, last = ""; // last: how the line above counts towards a total
  return text.split("\n").map((raw) => {
    const s = raw.replace(/\s*(?:\/\/|#).*$/, "").trim(); if (!s) { if (!raw.trim()) { lines = []; last = ""; } return null; }
    const label = /^([\p{L}][\p{L}\d ]*):\s*(.+)$/u.exec(s), sum = (label ? label[2] : s).trim();
    try {
      const q = evaluate(sum, { deg: opt.deg ?? true, vars, ans, lines, above }), v = { v: q.v, u: q.u, pct: q.pct }; if (q.target) vars[q.target] = v; ans = above = v;
      // A line that carries on replaces the one it came from, so a total never counts the same money twice.
      if (/^(total|sum|average|avg)$/i.test(sum)) last = "total"; else { if (q.carried && last === "line") lines.pop(); else if (q.carried && last === "total") lines = []; lines.push(v); last = "line"; }
      return { q: v, target: q.target };
    } catch (e) { above = "The line above needs fixing first"; return { error: e.message }; }
  });
}
/** A quick function of x for drawing graphs. */
export function curve(src, deg = false) { return (x) => { try { const r = evaluate(src.replace(/^\s*y\s*=\s*/, ""), { deg, vars: { x: Q(x) } }); return r.v; } catch (e) { if (/know|read|finished|open|missing|Expected/.test(e.message)) throw e; return NaN; } }; }
/** Monthly payment and the full schedule for a loan. */
export function loan(p, rate, n, extra = 0) { const r = rate / 1200, emi = r ? p * r * (1 + r) ** n / ((1 + r) ** n - 1) : p / n, rows = []; let b = p, interest = 0; for (let i = 1; i <= n && b > .005; i++) { const q = b * r, pay = Math.min(b + q, emi + extra), c = pay - q; b = Math.max(0, b - c); interest += q; rows.push({ i, pay, interest: q, principal: c, balance: b }); } return { emi, interest, total: p + interest, rows }; }
