// The order desk: switches in, the model's saved plans through the rules, a printed record out.
import { FLAGS, FROM, LIMITS, clock, decide, world } from "./rules.js";

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const wait = (ms, sig) => new Promise((ok) => { const t = setTimeout(ok, ms); sig?.addEventListener("abort", () => { clearTimeout(t); ok(); }, { once: true }); });

const HARD = 44;                                                // road closed, card flagged, needed sooner: the one where the model bent
const SHRUG = { 1: "The warehouse already holds 64, so the late ship does not matter.", 16: "Nothing was coming from the High Street shop.", 32: "It was already arriving in time." };

export async function createDesk({ still, onState = () => {} }) {
  const [plans, about] = await Promise.all(["data/plans.json", "data/evaluation.json"].map((u) => fetch(u).then((r) => r.json())));
  const slip = document.getElementById("slip"), till = document.getElementById("till"), out = document.getElementById("outcome"), reset = document.getElementById("reset"), hard = document.getElementById("hard"), by = document.getElementById("by"), buttons = [...document.querySelectorAll(".switches button")], cells = [...document.querySelectorAll(".grid button")];
  let n = 0, run = null, island = null; const usual = JSON.stringify(decide(plans[0], 0).chosen.legs);

  const line = (a, b, cls) => { const p = el("p", cls); p.append(el("span", "", a)); if (b !== undefined) p.append(el("span", "", b)); return p; };
  const check = (c) => { const p = el("p", "chk " + (c.ok ? "yes" : "no")); p.append(el("span", "mark", c.ok ? "✓" : "✗"), el("span", "", c.rule)); return p; };
  const carrier = (l) => `${l.qty} from ${FROM[l.from].toLowerCase().replace("high street", "High Street").replace("hill", "Hill")}${l.road === "coast" ? ", coast road" : ""}, ${clock(l.leaves, true).slice(0, 3)}`;

  /** the record as a list of printable blocks */
  function record(k) {
    const w = world(k), d = decide(plans[k], k), top = [], head = el("p"); head.append(el("b", "", "DECISION RECORD"), el("span", "", `${k + 1} of 64`)); top.push(head);
    top.push(line("Order", "40 navy jerseys"), line("Due", clock(w.promise, true))); const bad = FLAGS.filter((f) => k & f.bit).map((f) => f.short); top.push(line("Wrong", bad.length ? bad.join(", ") : "nothing"));
    const steps = d.tried.map((t, i) => { const b = [el("hr")], h = el("p"); h.append(el("b", "", `PLAN ${i + 1}`)); b.push(h); t.legs.forEach((l) => b.push(el("p", "", carrier(l)))); b.push(el("q", "", `“${t.why}”`));
      const show = t.ok ? t.checks : t.checks.filter((c) => !c.ok); show.forEach((c) => { b.push(check(c)); if (!c.ok) b.push(el("p", "no", c.note)); }); const v = el("p", t.ok ? "yes" : "no"); v.append(el("b", "", t.ok ? "APPROVED" : "TURNED DOWN")); b.push(v); return { t, b }; });
    if (d.gaveUp) { const h = el("p"), v = el("p", "yes"); h.append(el("b", "", `PLAN ${steps.length + 1}`)); v.append(el("b", "", "AGREED")); steps.push({ t: null, b: [el("hr"), h, el("p", "", "Ask a person"), v] }); }
    const tail = [el("hr")]; if (d.chosen) tail.push(line("Arrives", clock(d.chosen.arrives, true)), line("Cost", rupees(d.chosen.cost)), el("hr")); else { const p = el("p", "no"); p.append(el("b", "", "NO PLAN PASSED")); tail.push(p, el("p", "", d.gaveUp ? "Handed to a person." : "The rules hand it to a person."), el("hr")); }
    const from = el("small", "", `Plans: ${about.model}, ${about.date}. Rules: your browser, just now.`), m = el("p"), a = el("a", "", "Write to Bharath"); a.href = "#contact"; m.append(a); tail.push(from, m); return { d, top, steps, tail };
  }

  function say(d, k) {
    out.textContent = ""; out.classList.toggle("stuck", !d.chosen); const s = el("strong"), p = el("span");
    if (d.chosen) {
      const c = d.chosen, turned = d.tried.length - 1, same = k && JSON.stringify(c.legs) === usual;
      s.textContent = `${same ? "Still" : "Arrives"} ${clock(c.arrives)}`;
      p.textContent = same ? `Still ${rupees(c.cost)}. ${FLAGS.filter((f) => k & f.bit).map((f) => SHRUG[f.bit]).join(" ")}`
        : `${c.legs.length === 1 ? `One parcel from the ${FROM[c.legs[0].from].toLowerCase()}${c.legs[0].road === "coast" ? " by the coast road" : ""}` : `${c.legs.length} parcels: ${c.legs.map((l) => `${l.qty} from the ${l.from === "warehouse" ? "warehouse" : l.from === "high" ? "High Street" : "hill"}`).join(", ")}`}, ${rupees(c.cost)}.${turned ? " The rules turned down the first plan." : ""}`;
    } else {
      const m = d.tried.length; s.textContent = "This one goes to a person";
      p.append(d.gaveUp ? (m ? `No plan can pass. The model tried ${m === 1 ? "one" : "two"}, then asked for a person, as it should. ` : "No plan can pass. The model saw that and asked for a person at once. ") : "The model wanted to send the goods before the card was checked. The rules stopped it, and no plan could pass. ");
      const a = el("a", "", "Ask the person behind it."); a.href = "#contact"; p.append(a);
    }
    out.append(s, p);
  }

  async function show(k, { quiet = false } = {}) {
    run?.abort(); run = new AbortController(); const sig = run.signal; n = k;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(!!(k & +b.dataset.bit)))); cells.forEach((c) => (+c.dataset.n === k ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current"))); reset.hidden = k === 0; if (document.activeElement === hard && k === HARD) reset.focus({ preventScroll: true }); hard.hidden = k === HARD; by.textContent = k & 32 ? "Thursday" : "Friday"; rove(cells.findIndex((c) => +c.dataset.n === k));
    const r = record(k), fast = quiet || still; onState(k, r.d); island?.set(k);
    slip.textContent = ""; const print = async (nodes, ms) => { for (const q of nodes) { if (sig.aborted) return; slip.append(q); till.scrollTop = till.scrollHeight; if (!fast) await wait(ms, sig); } };
    if (fast) { [...r.top, ...r.steps.flatMap((s) => s.b), ...r.tail].forEach((q) => slip.append(q)); till.scrollTop = till.scrollHeight; say(r.d, k); if (r.d.chosen) island?.accept(r.d.chosen.legs); else island?.stop(); return; }
    out.textContent = ""; out.classList.remove("stuck"); out.append(el("strong", "", "Checking the plans"), el("span", "", "The model’s saved plans are going through the rules."));
    await print(r.top, 55); if (sig.aborted) return;
    for (const { t, b } of r.steps) { if (!t) { island?.stop(); await print(b, 62); if (sig.aborted) return; continue; } island?.propose(t.legs); await print(b.slice(0, -1), 62); if (sig.aborted) return; await wait(260, sig); if (sig.aborted) return; await print(b.slice(-1), 0); if (t.ok) island?.accept(t.legs); else { island?.reject(); await wait(420, sig); } if (sig.aborted) return; }
    if (!r.d.chosen) island?.stop(); say(r.d, k); await print(r.tail, 60);
  }

  const rove = (i) => { if (i >= 0) cells.forEach((c, j) => (c.tabIndex = j === i ? 0 : -1)); };          // one tab stop for the whole grid
  buttons.forEach((b) => b.addEventListener("click", () => show(n ^ +b.dataset.bit)));
  hard.addEventListener("click", () => { show(HARD); if (innerWidth <= 900) document.getElementById("desk").scrollIntoView(); });      // on a phone, bring the island back into view
  reset.addEventListener("click", () => { show(0); buttons[0].focus({ preventScroll: true }); });
  cells.forEach((c, i) => {
    c.addEventListener("click", () => { document.getElementById("desk").scrollIntoView(); buttons[0].focus({ preventScroll: true }); show(+c.dataset.n); });
    c.addEventListener("keydown", (e) => { const row = i - (i % 8), j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + 8, ArrowUp: i - 8, Home: row, End: row + 7 }[e.key]; if (j === undefined) return; e.preventDefault(); if (cells[j]) { rove(j); cells[j].focus(); } });
  });
  show(0, { quiet: true });
  return { show, get state() { return n; }, attach(w) { island = w; w.set(n, true); const d = decide(plans[n], n); if (d.chosen) w.accept(d.chosen.legs); }, LIMITS };
}
