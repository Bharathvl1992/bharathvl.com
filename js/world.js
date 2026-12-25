// Everything that moves on the island: traffic, the ship, the crane, and the order itself.
import { FLAGS } from "./rules.js";

const LANE = 0.13, near = (r, x, y) => r.reduce((b, p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; return d < b[0] ? [d, i] : b; }, [1e9, 0])[1];
const cut = (r, a, b) => (a <= b ? r.slice(a, b + 1) : r.slice(b, a + 1).reverse());
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** A path you can drive along: evenly spaced, corners rounded, shifted to the left lane. */
function path(pts, { loop = false, lane = LANE, round = 5, step = 0.08 } = {}) {
  const src = loop ? [...pts, pts[0]] : pts, P = []; let carry = 0;
  for (let i = 0; i < src.length - 1; i++) { const a = src[i], b = src[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; let d = carry; for (; d < l; d += step) P.push(a.map((v, k) => v + ((b[k] - v) * d) / l)); carry = d - l; }
  if (!loop) P.push(src[src.length - 1]);
  let Q = P; const n = P.length, id = (i) => (loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i)));
  for (let k = 0; k < round; k++) Q = Q.map((p, i) => (!loop && (i === 0 || i === n - 1) ? p : [0, 1, 2].map((c) => (Q[id(i - 1)][c] + 2 * p[c] + Q[id(i + 1)][c]) / 4)));
  const out = Q.map((p, i) => { const a = Q[id(i - 2)], b = Q[id(i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * lane, p[1] + ((b[0] - a[0]) / l) * lane, p[2]]; });
  const s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1], out[i][2] - out[i - 1][2]));
  const len = s[n - 1] + (loop ? step : 0);
  return { pts: out, len, loop, at(d) {
    if (loop) d = ((d % len) + len) % len; d = Math.min(Math.max(d, 0), s[n - 1] - 1e-4); let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; s[m] <= d ? (lo = m) : (hi = m); }
    const a = out[lo], b = out[hi], t = (d - s[lo]) / (s[hi] - s[lo] || 1), u = out[id(lo - 2)], v = out[id(hi + 2)], h = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, rz: Math.atan2(v[1] - u[1], v[0] - u[0]), ry: -Math.atan2(v[2] - u[2], h) };
  } };
}

export function createWorld(I, { still = false } = {}) {
  const M = I.meta, { main, high, shore, hill } = M.routes, P = M.place, g1 = main[0][2];
  const jm = near(high, -2.4, 1.36), js = near(shore, -2.55, -5.0), up = high.length - 1;
  const west = near(shore, 0.35, -5.9), east = near(shore, 5.05, -5.92);

  // ── the ring road, both ways round ──
  const clockwise = path([...main, ...cut(high, jm, up), ...cut(shore, shore.length - 1, js)], { loop: true }), anti = path([...cut(shore, js, shore.length - 1), ...cut(high, up, jm), ...cut(main, main.length - 1, 0)], { loop: true });
  const dock = M.docks[2], home = [6.62, 2.2, hill[hill.length - 1][2]];
  const LEGS = {
    "warehouse-main": path([[dock, -4.7, g1], [dock - 0.1, -5.1, g1], [1.7, -5.35, g1], [0.75, -5.45, g1], ...cut(shore, west, js), ...main, ...cut(high, jm, up), ...hill.slice(3)], { round: 9 }),
    "warehouse-coast": path([[dock, -4.7, g1], [dock + 0.15, -5.1, g1], [3.6, -5.3, g1], [4.6, -5.45, g1], ...cut(shore, east, shore.length - 1), ...hill.slice(3)], { round: 9 }),
    "high-main": path([[P.shopA[0], 2.1, P.shopA[2] + 0.02], [P.shopA[0] + 0.3, 1.85, P.shopA[2] + 0.02], ...cut(high, near(high, P.shopA[0] + 1, 1.25), up), ...hill.slice(3)], { round: 7 }),
    "hill-none": path([[P.shopB[0], 2.3, P.shopB[2] + 0.02], [8.3, 2.24, P.shopB[2] + 0.02], [7.5, 2.2, P.shopB[2] + 0.02], [6.9, 2.24, P.shopB[2] + 0.02], home], { lane: 0, round: 4 }),
  };
  const BLOCK = [4.55, near(high, 4.55, 1.03)], blockAt = high[BLOCK[1]];

  // ── vehicles ──
  const cars = []; const add = (kit, way, s, v, half) => cars.push({ o: I.spawn(kit), way, s: s * way.len, v: 0, want: v, half, p: way.at(s * way.len) });
  add("bus", clockwise, 0.27, 0.62, 0.6); add("car1", clockwise, 0.46, 0.85, 0.26); add("auto", clockwise, 0.36, 0.66, 0.18); add("lorry", clockwise, 0.86, 0.62, 0.66);
  add("car2", anti, 0.2, 0.8, 0.26); add("auto", anti, 0.62, 0.64, 0.18); add("van", anti, 0.42, 0.78, 0.33);
  const runners = [];                                           // the order on the move
  const props = { barrier: I.spawn("barrier"), cones: [0, 1, 2, 3].map(() => I.spawn("cone")), shutter: I.spawn("shutter", { shadow: false }), flag: I.spawn("flag", { shadow: false }), plane: I.spawn("plane", { afloat: true, shadow: false }) };
  const T = Math.atan2(high[BLOCK[1] + 4][1] - high[BLOCK[1] - 4][1], high[BLOCK[1] + 4][0] - high[BLOCK[1] - 4][0]);
  const crane = { trolley: I.spawn("trolley", { shadow: false }), load: I.spawn("load", { shadow: false }) };
  const boats = [["boat1", -12.6, -5.2, 0.5, 0.5], ["boat2", 9.4, -8.3, 2.7, 0.7], ["boat2", 12.4, 1.1, 2.2, 0.35], ["buoyR", -11.9, -8.2, 0, 0], ["buoyG", -1.9, -8.0, 0, 0], ["buoyR", 6.6, -9.6, 0, 0]].map(([k, x, y, r, a], i) => ({ o: I.spawn(k, { afloat: true, shadow: false }), x, y, r, a, i }));

  const gulls = I.gulls([[-7.2, -5.2, 4.6, 2.6], [-6.4, -6.6, 3.9, 1.9], [-8.6, -4.0, 5.2, 3.1], [-12.9, -1.4, 3.6, 1.6], [2.4, -9.0, 2.6, 2.4], [-3.0, -8.2, 3.2, 2.1]]);
  const now = { road: 0, sold: 0, ship: 0, stock: 1, soon: 0 }, want = { ...now }; let state = 0;
  function set(n, jump = false) { state = n; const is = Object.fromEntries(FLAGS.map((f) => [f.id, n & f.bit ? 1 : 0])); want.road = is.road; want.sold = is.sold; want.ship = is.ship; want.stock = is.count ? 0.19 : 1; want.soon = is.soon; if (jump || still) { Object.assign(now, want); pose(0); } }

  // ── routes and deliveries ──
  let lines = []; const LIFT = 0;
  const key = (l) => `${l.from}-${l.road}`, clear = () => { lines.forEach((l) => l.r.remove()); lines = []; };
  function draw(legs, color, speed) { const seen = new Set(); for (const l of legs) { const k = key(l); if (l.from === "air" || seen.has(k)) continue; seen.add(k); const r = I.route(LEGS[k].pts, color); lines.push({ r, t: 0, speed, dying: false }); if (still) r.u.uHead.value = r.length; } }
  function clearRunners() { runners.forEach((r) => { r.o.show(false); pool[r.kit].push(r.o); }); runners.length = 0; }
  const pool = { truck: [], scooter: [] };
  function send(legs) {
    clearRunners(); legs.forEach((l, i) => { if (l.from === "air") return; const kit = l.from === "warehouse" ? "truck" : "scooter", way = LEGS[key(l)], same = legs.slice(0, i).filter((q) => key(q) === key(l)).length; const o = pool[kit].pop() || I.spawn(kit); o.show(true); runners.push({ o, kit, way, qty: l.qty, s: still ? way.len * 0.55 : -same * 2.2, v: 0, wait: 0, half: kit === "truck" ? 0.5 : 0.09, want: kit === "truck" ? 1.45 : 1.1, p: way.at(0) }); });
  }

  function pose(dt, t = 0) {
    // problems you can see
    props.barrier.show(now.road > 0.02); props.barrier.place(blockAt[0], blockAt[1], blockAt[2] - 0.02 + (1 - now.road) * 0.5, T);
    props.cones.forEach((c, i) => { const s = i < 2 ? -1 : 1, q = high[BLOCK[1] + s * 5], w = i % 2 ? 0.16 : -0.16; c.show(now.road > 0.02); c.place(q[0] - Math.sin(T) * w, q[1] + Math.cos(T) * w, q[2] - 0.02 + (1 - now.road) * 0.7, 0); });
    const A = P.shopA; props.shutter.show(now.sold > 0.02); props.shutter.place(A[0], A[1] - 0.565, A[2] + 0.06 + (1 - now.sold) * 0.42, 0); props.shutter.scale.z = 0.05 + 0.95 * now.sold;
    const H = M.home; props.flag.place(H[0] - 0.72, H[1] - 0.42, H[2] + 0.1 + 0.32 * now.soon, 0.25 + Math.sin(t * 2.3) * 0.22); props.flag.show(now.soon > 0.05);
    I.stock.value = now.stock; const k = ease(now.ship); I.ship.position.set(k * 6.4 + Math.sin(t * 0.22) * 0.25 * k, -k * 3.7, Math.sin(t * 0.9) * 0.012); I.ship.rotation.set(Math.sin(t * 0.7) * 0.004, 0, 0);
    const y = -6.25 + Math.sin(t * 0.21) * 0.95 * (1 - k), dip = (1 - k) * Math.max(0, Math.sin(t * 0.42)) ** 2, zt = g1 - 0.018 + 2.302; crane.trolley.place(-7.35, y, zt, 0); crane.load.show(k < 0.5); crane.load.place(-7.35, y, zt - 0.62 - dip * 0.35, 0);
    props.plane.place(-2.1, 3.1, 5.2 + Math.sin(t * 0.8) * 0.03, 2.6 + t * 0.045, 0);
    boats.forEach((b) => b.o.place(b.x + Math.cos(t * 0.05 + b.i) * b.a, b.y + Math.sin(t * 0.04 + b.i * 2) * b.a, Math.sin(t * 1.1 + b.i * 1.7) * 0.014, b.r + Math.sin(t * 0.1 + b.i) * 0.25 * (b.a ? 1 : 0)));
  }

  function drive(dt) {
    const all = [...cars, ...runners];
    for (const c of all) {
      if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) c.s = 0; continue; }
      const hx = Math.cos(c.p.rz), hy = Math.sin(c.p.rz); let gap = 9;
      for (const o of all) { if (o === c || o.wait > 0) continue; const dx = o.p.x - c.p.x, dy = o.p.y - c.p.y, a = dx * hx + dy * hy; if (a > 0 && a < 3 && Math.abs(dx * hy - dy * hx) < 0.15 && hx * Math.cos(o.p.rz) + hy * Math.sin(o.p.rz) > 0.2) gap = Math.min(gap, a - o.half - c.half); }
      if (now.road > 0.3) { const dx = blockAt[0] - c.p.x, dy = blockAt[1] - c.p.y, a = dx * hx + dy * hy; if (a > 0 && a < 3 && Math.abs(dx * hy - dy * hx) < 0.35) gap = Math.min(gap, a - c.half - 0.34); }
      const v = c.want * Math.min(1, Math.max(0, (gap - 0.12) / 0.7)); c.v += (v - c.v) * Math.min(1, dt * (v < c.v ? 7 : 1.8)); c.s += c.v * dt;
      if (c.kit && c.s > c.way.len - 0.05) { c.s = c.way.len; c.wait = 3.2; c.v = 0; }
      c.p = c.way.at(Math.max(0, c.s));
    }
  }
  const put = () => { for (const c of cars) c.o.place(c.p.x, c.p.y, c.p.z, c.p.rz, c.p.ry); for (const c of runners) { const live = c.s >= 0; c.o.show(live && !(c.wait > 0 && c.wait < 0.25)); if (live) c.o.place(c.p.x, c.p.y, c.p.z, c.p.rz, c.p.ry); } };

  set(0, true);
  return {
    set, home, LEGS, get state() { return state; }, runners,
    propose(legs) { clear(); clearRunners(); draw(legs, [1, 0.93, 0.78], 15); },
    reject() { lines.forEach((l) => { l.r.u.uColor.value.set(0.95, 0.16, 0.06); l.dying = true; }); },
    accept(legs) { clear(); draw(legs, [1, 0.62, 0.08], 15); send(legs); },
    stop() { clear(); clearRunners(); },
    update(dt, t) {
      const k = Math.min(1, dt * 3.2); for (const q of ["road", "sold", "soon"]) now[q] += (want[q] - now[q]) * k; now.stock += Math.sign(want.stock - now.stock) * Math.min(Math.abs(want.stock - now.stock), dt * 0.9); now.ship += Math.sign(want.ship - now.ship) * Math.min(Math.abs(want.ship - now.ship), dt * 0.42);
      lines = lines.filter((l) => { l.t += dt; l.r.u.uHead.value = Math.min(l.r.length, l.r.u.uHead.value + dt * l.speed); if (l.dying) { l.r.u.uAlpha.value -= dt * 1.6; if (l.r.u.uAlpha.value <= 0) { l.r.remove(); return false; } } return true; });
      if (!still) for (let q = dt; q > 0; q -= 0.034) drive(Math.min(q, 0.034)); pose(dt, still ? 0 : t); put(); gulls(still ? 2 : t);
    },
  };
}
