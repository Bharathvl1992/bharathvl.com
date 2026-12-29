// Draws a face on a canvas from its description. Text uses ready-made letter pictures so every device shows the same shapes.
export function parse(src) {
  const T = src.match(/\[[A-Z0-9_]+\]|\d+\.?\d*|\.\d+|[a-z]+|==|>=|<=|&&|\|\||[-+*/%()?:<>,]/g); let i = 0; const eat = (t) => T[i] === t ? (i++, true) : false;
  const prim = () => { const t = T[i++]; if (t === "(") { const v = tern(); i++; return v; } if (t === "-") { const v = prim(); return (s) => -v(s); } if (t[0] === "[") { const k = t.slice(1, -1); return (s) => s[k]; } if (/^[a-z]/.test(t)) { i++; const a = [tern()]; while (eat(",")) a.push(tern()); i++; const f = { floor: Math.floor, ceil: Math.ceil, round: Math.round, sin: Math.sin, cos: Math.cos, rad: (x) => x * Math.PI / 180, abs: Math.abs, clamp: (v, a, b) => Math.min(b, Math.max(a, v)) }[t]; return (s) => f(...a.map((x) => x(s))); } const n = +t; return () => n; };
  const lvl = (next, ops) => () => { let a = next(); while (T[i] in ops) { const f = ops[T[i++]], l = a, r = next(); a = (s) => f(l(s), r(s)); } return a; }, mul = lvl(prim, { "*": (a, b) => a * b, "/": (a, b) => a / b, "%": (a, b) => a % b }), add = lvl(mul, { "+": (a, b) => a + b, "-": (a, b) => a - b }), cmp = lvl(add, { "==": (a, b) => +(a === b), ">": (a, b) => +(a > b), "<": (a, b) => +(a < b), ">=": (a, b) => +(a >= b), "<=": (a, b) => +(a <= b) }), and = lvl(cmp, { "&&": (a, b) => +(a && b) }), or = lvl(and, { "||": (a, b) => +(a || b) });
  const tern = () => { const c = or(); if (!eat("?")) return c; const a = tern(); i++; const b = tern(); return (s) => c(s) ? a(s) : b(s); }; return tern();
}
const memo = new Map(), ev = (e, s) => { if (typeof e === "number") return e; let f = memo.get(e); if (!f) memo.set(e, f = parse(String(e))); return f(s); };
/** Live values, with the same names Wear OS uses. */
export function values(d = new Date(), o = {}) { const h = d.getHours(), t = d.getTime(); return { HOUR_0_23: h, HOUR_0_11: h % 12, HOUR_1_12: h % 12 || 12, MINUTE: d.getMinutes(), SECOND: d.getSeconds(), MILLISECOND: d.getMilliseconds(), DAY: d.getDate(), MONTH: d.getMonth() + 1, YEAR: d.getFullYear(), DAY_OF_WEEK: d.getDay() + 1, UTC_TIMESTAMP: t, IS_24_HOUR_MODE: 1, BATTERY_PERCENT: 82, STEP_COUNT: 6412, STEP_GOAL: 8000, STEP_PERCENT: 80, HEART_RATE: 72, ...o }; }
let art = null; const pics = new Map(), pic = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; });
export async function ready() { if (art) return; const u = (f) => new URL(`art/${f}`, import.meta.url).href, m = await (await fetch(u("art.json"))).json(); await Promise.all([...Object.keys(m.fonts).map(async (k) => pics.set(`font:${k}`, await pic(u(`font-${k}.png`)))), ...m.images.map(async (k) => pics.set(k, await pic(u(`${k}.png`))))]); art = m; }
const tints = new Map(), tint = (id, c) => { const k = `${id}|${c}`; let t = tints.get(k); if (!t) { const p = pics.get(id); t = document.createElement("canvas"); t.width = p.width; t.height = p.height; const x = t.getContext("2d"); x.drawImage(p, 0, 0); if (c) { x.globalCompositeOperation = "source-in"; x.fillStyle = c; x.fillRect(0, 0, t.width, t.height); } if (tints.size > 420) tints.delete(tints.keys().next().value); tints.set(k, t); } return t; };
export const say = (n, s) => { let i = 0; return n.s.replace(/%s/g, () => { const a = n.a[i++], v = Math.floor(ev(a.e, s) + 1e-9); return String(v).padStart(a.f.length, "0"); }); };
export function draw(x, face, s, theme = 0, amb = false) {
  const th = face.th[theme], col = (c, n) => { if (amb) return n.ambc || (c === "$0" ? "#000000" : lift(c[0] === "$" ? th[+c[1]] : c)); return c[0] === "$" ? th[+c[1]] : c; }, R = Math.PI / 180;
  const one = (n) => {
    if (amb ? n.amb === 0 : n.ambOnly) return; let a = 1; if (n.al !== undefined) { a = ev(n.al, s); if (a <= 0) return; } const was = x.globalAlpha; x.globalAlpha = was * a;
    if (n.t === "g") { x.save(); x.translate(n.x + (n.dx ? ev(n.dx, s) : 0), n.y + (n.dy ? ev(n.dy, s) : 0)); const r = n.rot0 ?? (n.rot ? ev(n.rot, s) : 0); if (r) { x.translate(n.w * n.px, n.h * n.py); x.rotate(r * R); x.translate(-n.w * n.px, -n.h * n.py); } n.k.forEach(one); x.restore(); }
    else if (n.t === "arc") { const p = ev(n.a0, s), q = ev(n.a1, s); if (q > p) { x.beginPath(); x.arc(n.x, n.y, n.r, (p - 90) * R, (Math.min(q, p + 360) - 90) * R); x.lineWidth = n.w; x.lineCap = n.cap ? "round" : "butt"; x.strokeStyle = col(n.c, n); x.stroke(); } }
    else if (n.t === "line") { x.beginPath(); x.moveTo(n.x1, n.y1); x.lineTo(n.x2, n.y2); x.lineWidth = n.w; x.lineCap = n.cap ? "round" : "butt"; x.strokeStyle = col(n.c, n); x.stroke(); }
    else if (n.t === "rect") { x.fillStyle = col(n.c, n); x.beginPath(); if (n.r) x.roundRect(n.x, n.y, n.w, n.h, Math.min(n.r, n.w / 2, n.h / 2)); else x.rect(n.x, n.y, n.w, n.h); x.fill(); }
    else if (n.t === "ell") { x.fillStyle = col(n.c, n); x.beginPath(); x.ellipse(n.x, n.y, n.rx, n.ry, 0, 0, 7); x.fill(); }
    else if (n.t === "img") x.drawImage(tint(n.id, n.c && col(n.c, n)), n.x, n.y, n.w, n.h);
    else if (n.t === "text") { const F = art.fonts[n.f], k = n.z / F.em, t = say(n, s), c = tint(`font:${n.f}`, col(n.c, n)); let w = 0; for (const ch of t) w += (F.g[ch] || F.g[" "])[2]; let px = n.x - w * k / 2; for (const ch of t) { const q = F.g[ch] || F.g[" "]; if (ch !== " ") x.drawImage(c, q[0], q[1], q[2], F.h, px, n.y - F.h * k / 2, q[2] * k, F.h * k); px += q[2] * k; } }
    x.globalAlpha = was;
  }; face.k.forEach(one);
}
// dark ink would vanish on the black always-on screen, so it is lifted to a light grey there
const lift = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), l = .3 * v[0] + .59 * v[1] + .11 * v[2]; return l < 60 ? "#c9d2d4" : h; };
