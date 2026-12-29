// The two apps on this page that work where they stand: a watch face and the calculator.
const $ = (s) => document.querySelector(s), box = $("#apps"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
async function start() {
  const [{ FACES }, { ready, draw, values }, E] = await Promise.all([import("../apps/watch/faces.js"), import("../apps/watch/face.js"), import("../apps/calculator/engine.js")]);
  const input = $("#sum"), out = $("#sum-out"), work = () => { try { const [r] = E.sheet(input.value.split("\n")[0]); if (!r?.q) throw 0; out.textContent = E.format({ ...r.q, v: Math.round(r.q.v * 100) / 100 }); out.className = ""; } catch { out.textContent = input.value.trim() ? "Keep typing" : "The answer appears here"; out.className = "no"; } };
  input.addEventListener("input", work); work(); $("#tries").append(...["72 kg in lb", "20% off 1500", "12 lakh / 12"].map((t) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = () => { input.value = t; work(); }; return b; }));
  await ready(); const c = $("#face"), x = c.getContext("2d"), pick = ["daylight", "rangoli", "cockpit", "tide", "slit", "vinyl", "words", "yard", "kannada", "flare"].map((id) => FACES.find((f) => f.id === id)); let i = 0, on = false, last = 0;
  const paint = () => { const s = c.width / 450; x.setTransform(s, 0, 0, s, 0, 0); x.fillStyle = pick[i].th[0][0]; x.fillRect(0, 0, 450, 450); draw(x, pick[i], values(), 0); c.setAttribute("aria-label", `${pick[i].name}. ${pick[i].say}`); };
  const loop = () => { if (!on) return; const n = Math.floor(Date.now() / 1000); if (!calm || n !== last) paint(); last = n; requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) loop(); }).observe(c); $("#next-face").onclick = () => { i = (i + 1) % pick.length; paint(); }; paint();
}
const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); start().catch(() => {}); } }, { rootMargin: "900px" }); if (box) near.observe(box);
