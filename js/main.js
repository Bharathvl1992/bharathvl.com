// Page logic: which place on the island each part of the page looks at, the lamp cord, the labels.
import { createDesk } from "./desk.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], root = document.documentElement, body = document.body;
const q = new URLSearchParams(location.search), still = matchMedia("(prefers-reduced-motion: reduce)").matches || q.has("still");
const EMAIL = $('a[href^="mailto:"]').getAttribute("href").slice(7), NAMES = ["hero", "desk"];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);

// Where the camera stands for each section. d = wide screens, m = phones.
// x y z: the point it looks at. az el: direction. sx sy: shift on screen. b: background blur. lo: how far to step back on a short phone.
const VIEWS = {
  hero: { d: { x: 1.6, y: -0.8, z: 0.6, az: -27, el: 34, dist: 57, fov: 24, sx: 0.2, sy: -0.035, b: 3 }, m: { x: 1.2, y: -0.6, z: 0.6, az: -30, el: 40, dist: 90, fov: 24, sx: 0, sy: 0.232, b: 2, lo: 1.1 } },
  desk: { d: { x: 3.3, y: -1.2, z: 0.9, az: -18, el: 44, dist: 44, fov: 24, sx: 0.075, sy: 0.01, b: 3 }, m: { x: 3.4, y: -0.6, z: 0.8, az: -20, el: 47, dist: 87, fov: 24, sx: 0, sy: 0.255, b: 1, lo: 1.16 } },
  zar: { d: { x: 6.5, y: 4.5, z: 3.2, az: -15, el: 17, dist: 17, fov: 26, sx: 0.2, sy: 0.02, b: 9 }, m: { x: 6.5, y: 4.4, z: 3.0, az: -13, el: 20, dist: 25, fov: 26, sx: 0, sy: 0.2, b: 6 } },
  store6: { d: { x: 1.9, y: 2.4, z: 1.55, az: -14, el: 15, dist: 8.6, fov: 26, sx: 0.2, sy: 0.02, b: 10 }, m: { x: 1.9, y: 2.4, z: 1.5, az: -12, el: 17, dist: 12, fov: 26, sx: 0, sy: 0.2, b: 6 } },
  warehouse: { d: { x: 1.9, y: -2.7, z: 0.8, az: -26, el: 39, dist: 15.5, fov: 26, sx: 0.2, sy: 0, b: 8 }, m: { x: 2.1, y: -2.7, z: 0.8, az: -24, el: 40, dist: 26, fov: 26, sx: 0, sy: 0.2, b: 5 } },
  bank: { d: { x: 14.0, y: -3.6, z: 1.1, az: -20, el: 20, dist: 14.5, fov: 26, sx: 0.2, sy: 0.02, b: 9 }, m: { x: 14.0, y: -3.6, z: 1.1, az: -14, el: 22, dist: 20, fov: 26, sx: 0, sy: 0.2, b: 6 } },
  hult: { d: { x: 14.0, y: 4.9, z: 1.7, az: -17, el: 18, dist: 18.5, fov: 26, sx: 0.2, sy: 0.02, b: 9 }, m: { x: 14.4, y: 4.9, z: 1.7, az: -15, el: 20, dist: 26, fov: 26, sx: 0, sy: 0.2, b: 6 } },
  towers: { d: { x: 0.4, y: 4.4, z: 2.5, az: -18, el: 16, dist: 17, fov: 26, sx: 0.2, sy: 0.02, b: 9 }, m: { x: 0.4, y: 4.4, z: 2.5, az: -15, el: 18, dist: 23, fov: 26, sx: 0, sy: 0.2, b: 6 } },
  college: { d: { x: -4.4, y: 3.9, z: 1.75, az: -14, el: 22, dist: 14, fov: 26, sx: 0.2, sy: 0.02, b: 9 }, m: { x: -4.4, y: 3.9, z: 1.7, az: -10, el: 25, dist: 21, fov: 26, sx: 0, sy: 0.2, b: 6 } },
  contact: { d: { x: 0.8, y: -0.4, z: 0.8, az: -38, el: 25, dist: 53, fov: 24, sx: 0.21, sy: 0.0, b: 5 }, m: { x: -1.5, y: -1.2, z: 0.6, az: -34, el: 30, dist: 80, fov: 24, sx: 0, sy: 0.25, b: 2 } },
};

// ── labels pinned to places ─────────────────────────────
const desk0 = {}, tags = {}; const board = $("#tags"); for (const k of ["order0", "order1", "order2", "home", "stock", "high", "hill", "ship", "road", "card"]) { const t = document.createElement("div"); t.className = "tagm"; t.append(document.createElement("span")); board.append(t); tags[k] = { t, s: t.firstChild, on: false, main: false, w: 0 }; }
function write(k, text, cls, on, main = true) { const g = tags[k]; g.on = on; g.main = main; if (g.said === text + cls) return; g.said = text + cls; g.s.textContent = text; g.t.className = "tagm " + cls; g.w = 0; }
function label(n) {
  const is = (b) => !!(n & b), put = write;
  put("home", is(32) ? "Due Thursday 6 pm" : "Due Friday 6 pm", is(32) ? "bad" : "due", true); put("stock", is(2) ? "Screen says 64, shelf has 12" : "64 in stock", is(2) ? "bad" : "", true);
  put("high", is(16) ? "Sold out" : "22 in stock", is(16) ? "bad" : "", true); put("hill", "26 in stock", "", true, false); put("ship", is(1) ? "Late. Docks Saturday" : "120 more dock tonight", is(1) ? "bad" : "", true); put("road", "Road closed", "bad", is(4)); put("card", "Card flagged", "bad", is(8));
}

const desk = await createDesk({ still, onState: (n) => { const on = n & ~(desk0.last ?? 0); desk0.last = n; label(n); if (on) lookAt(on & -on); } }).catch((e) => { console.warn("The order desk could not load.", e); return null; });

// ── lamp ────────────────────────────────────────────────
const cord = $("#cord"); let manual = null, dusk = 0, lamp = 0;
const wantDark = () => (manual === null ? dusk : manual ? 1 : 0);
function dress(dark) { body.classList.toggle("night", dark); for (const b of [cord, $("#lights")]) b.setAttribute("aria-pressed", String(dark)); $('meta[name="theme-color"]').content = dark ? "#06222c" : "#0a525c"; }
const pull = () => { manual = !(wantDark() > 0.5); dress(manual); if (!I) lamp = manual ? 1 : 0; };
cord.addEventListener("click", () => { pull(); cord.classList.add("pull"); setTimeout(() => cord.classList.remove("pull"), 170); }); $("#lights").addEventListener("click", () => { pull(); $("#menu").click(); });

$("#menu").addEventListener("click", (e) => { const o = $(".top").classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", String(o)); e.currentTarget.textContent = o ? "Close" : "Menu"; });
$$(".top nav a").forEach((a) => a.addEventListener("click", () => { if ($(".top").classList.contains("open")) $("#menu").click(); }));

// ── small things ────────────────────────────────────────
$("#copy").addEventListener("click", async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(EMAIL); b.textContent = "Copied"; } catch { b.textContent = "Select and copy the address"; } setTimeout(() => (b.textContent = "Copy address"), 2400); });
const papers = $$(".paper"), stages = $$(".stage");
const chrome = () => { const y = 40; body.classList.toggle("on-paper", papers.some((p) => { const r = p.getBoundingClientRect(); return r.top < y && r.bottom > y; })); body.classList.toggle("past", scrollY > innerHeight * 0.55); }; addEventListener("scroll", chrome, { passive: true }); chrome();

// ── the island ──────────────────────────────────────────
let I = null, W = null; const canvas = $("#island"), phone = () => innerWidth <= 900;
const stops = $$("[data-view]").map((n) => ({ n, v: VIEWS[n.dataset.view], id: n.dataset.view, c: 0 }));
const edge = {}; const measure = () => { NAMES.forEach((k) => (edge[k] = $(`.${k} .col`).getBoundingClientRect().right)); stops.forEach((s) => { const r = s.n.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; s.c = s.top + Math.min(r.height, innerHeight) / 2; }); };
const target = {}, KEYS = ["x", "y", "z", "az", "el", "dist", "fov", "sx", "sy", "b"]; let place = "hero";
function aim() {
  const y = scrollY + innerHeight / 2; let i = 0; while (i < stops.length - 1 && y > stops[i + 1].c) i++;
  const a = stops[i], b = stops[Math.min(i + 1, stops.length - 1)], hold = Math.max(a.c, a.top + a.h - innerHeight / 2), t = a === b || y < hold ? 0 : clamp((y - hold) / Math.max(1, b.c - hold)), k = smooth(clamp((t - 0.16) / 0.68)), m = phone() ? "m" : "d";
  for (const q of KEYS) target[q] = mix(a.v[m][q], b.v[m][q], k); if (m === "d") target.dist *= Math.max(1, 1.52 / (innerWidth / innerHeight)); else { const back = (mix(a.v.m.lo ?? 1, b.v.m.lo ?? 1, k) - 1) * clamp((800 - innerHeight) / 140, 0, 1.4); target.dist *= clamp(0.47 / (innerWidth / innerHeight), 0.62, 1.12) * (1 + back); target.sy -= back * 0.2; } place = (k < 0.5 ? a : b).id;
  const c = stops[stops.length - 1]; dusk = clamp((scrollY + innerHeight - c.top) / innerHeight * 1.5 - 0.35);
  if (manual === null) dress(dusk > 0.5);
}
// Lean in on whatever just went wrong, then come back to see the new route.
const SPOTS = { 1: [-2.5, -7.4, 0.6], 2: [2.0, -2.4, 0.9], 4: [4.4, 0.9, 1.1], 8: [13.4, -3.4, 1.2], 16: [-0.2, 2.2, 1.5], 32: [6.4, 2.6, 1.9] }; let lean = null;
function lookAt(bit) { if (still || place !== "desk") return; const s = SPOTS[bit]; if (s) lean = { s, t: 0, len: phone() ? 1.9 : 1.6 }; }
const drag = { on: false, x: 0, y: 0, az: 0, el: 0, taz: 0, tel: 0 };

function start() {
  const dpr = () => Math.min(devicePixelRatio || 1, phone() ? 2 : innerWidth * innerHeight > 2.4e6 ? 1.35 : 1.75) * scale; let scale = 1;
  const fit = () => { I.size(innerWidth, innerHeight, dpr()); measure(); aim(); }; fit(); addEventListener("resize", fit); addEventListener("load", measure); new ResizeObserver(measure).observe(body); addEventListener("scroll", aim, { passive: true });
  const cur = { ...target }; Object.assign(I.view, cur); const P = I.meta.place;
  const pins = { home: [P.home[0] - 0.1, P.home[1] - 0.2, P.home[2] + 1.35], stock: [P.warehouse[0] - 1.1, P.warehouse[1] + 0.3, P.warehouse[2] + 1.15], high: [P.shopA[0] + 0.65, P.shopA[1], P.shopA[2] + 1.55], hill: [P.shopB[0], P.shopB[1], P.shopB[2] + 1.55], card: [P.bank[0], P.bank[1], P.bank[2] + 1.9], road: [4.55, 1.05, P.shopA[2] + 0.35] };
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !still) {
    addEventListener("pointermove", (e) => { if (!drag.on) { drag.taz = (e.clientX / innerWidth - 0.5) * -3; drag.tel = (e.clientY / innerHeight - 0.5) * 1.6; } });
    stages.forEach((s) => { s.addEventListener("pointerdown", (e) => { if (e.target !== s || e.button) return; Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, a0: drag.taz, e0: drag.tel }); s.setPointerCapture(e.pointerId); body.style.cursor = "grabbing"; });
      s.addEventListener("pointermove", (e) => { if (drag.on) { drag.taz = clamp(drag.a0 - (e.clientX - drag.x) * 0.12, -40, 40); drag.tel = clamp(drag.e0 + (e.clientY - drag.y) * 0.07, -12, 24); } }); for (const k of ["pointerup", "pointercancel"]) s.addEventListener(k, () => { drag.on = false; body.style.cursor = ""; }); });
  }
  let last = 0, time = 0, slow = 0, frames = 0;
  function frame(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 4.2); for (const q of KEYS) cur[q] += (target[q] - cur[q]) * k; Object.assign(I.view, cur);
    if (lean) { lean.t += dt / lean.len; if (lean.t >= 1 || snap) lean = null; else { const h = Math.sin(Math.PI * clamp(lean.t)) ** 0.8, w = h * (phone() ? 0.8 : 0.5); I.view.x = mix(cur.x, lean.s[0], w); I.view.y = mix(cur.y, lean.s[1], w); I.view.z = mix(cur.z, lean.s[2], w); I.view.dist = cur.dist * (1 - h * (phone() ? 0.42 : 0.24)); } } drag.az += (drag.taz - drag.az) * (snap ? 1 : 1 - Math.exp(-dt * 6)); drag.el += (drag.tel - drag.el) * (snap ? 1 : 1 - Math.exp(-dt * 6)); I.sway.az = drag.az; I.sway.el = drag.el;
    const want = wantDark(); lamp = snap ? want : lamp + clamp(want - lamp, -dt * 1.5, dt * 1.5); if (Math.abs(lamp - I.level) > 1e-4) I.light(lamp);
    I.tilt(0.5 + cur.sy * 0.6, 0.15, 0.62, cur.b * innerHeight / 900); W.update(dt, time); I.render(time);
    const show = NAMES.includes(place), small = phone(), ship = I.ship.position; board.hidden = !show; if (!show) return;
    pins.ship = [-5.4 + ship.x, -6.4 + ship.y, 2.5];
    for (let i = 0; i < 3; i++) { const r = W.runners[i], live = r && r.s > 0, there = live && r.wait > 0; if (live) { write("order" + i, there ? "Delivered" : `${r.qty} jerseys`, there ? "good" : "due", true); pins["order" + i] = [r.p.x, r.p.y, r.p.z + 0.42]; } else tags["order" + i].on = false; }
    const left = small ? 4 : edge[place] + 10, low = innerHeight * (small ? (place === "hero" ? 0.27 : 0.325) : 0.97);                                                               // labels never cover the words
    for (const [k, g] of Object.entries(tags)) {
      const p = pins[k], first = place === "hero" ? k === "order0" || k === "home" : !small || (g.main && k !== "order1" && k !== "order2" && (k !== "ship" || desk?.state & 1)); let ok = false;
      if (g.on && p && first) { const [x, y, z] = I.project(...p), w = (g.w ||= g.s.offsetWidth) / 2; ok = z < 1 && x - w > left && x + w < innerWidth - 4 && y > (small ? 88 : 96) && y < low; g.t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
      g.t.classList.toggle("on", ok);
    }
  }
  const seen = () => stages.some((s) => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  function loop(now) {
    requestAnimationFrame(loop); if (document.hidden || !seen()) { last = 0; return; } const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(raw, 0.05); last = now; time += dt; frame(dt, still);
    if (++frames > 30 && scale > 0.55) { slow = slow * 0.94 + (raw > 0.030 ? 1 : 0) * 0.06; if (slow > 0.72) { scale *= 0.78; slow = 0; frames = 0; if (scale < 0.8) I.mirror(false); fit(); } }          // too slow here: draw fewer pixels
  }
  frame(0.016, true); root.classList.add("live"); if (!q.has("hold")) requestAnimationFrame(loop);
  Object.assign(window, { __island: { I, W, desk, frame, step(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { time += dt; W.update(dt, time); } }, aim, measure, get time() { return time; }, dress, setLamp(v) { manual = v; dress(!!v); } } });
}

async function boot() {
  const gl = document.createElement("canvas").getContext("webgl2"); if (!gl || !("DecompressionStream" in window)) return flat(); gl.getExtension("WEBGL_lose_context")?.loseContext();
  const weak = phone() || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  try { const [{ createIsland }, { createWorld }] = await Promise.all([import("./island.js"), import("./world.js")]); I = await createIsland(canvas, { tier: q.get("tier") || (weak ? "low" : "high") }); W = createWorld(I, { still }); if (desk) { desk.attach(W); label(desk.state); } start(); }
  catch (e) { console.warn("The live island could not start, showing pictures instead.", e); flat(); }
}
function flat() { root.classList.add("flat"); stages.forEach((s) => s.style.setProperty("--still", `url("../img/still-${s.dataset.view}.webp")`)); }
if (navigator.connection?.saveData) flat(); else if (document.readyState === "complete") boot(); else addEventListener("load", () => setTimeout(boot, 30));
