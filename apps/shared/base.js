// Shared by every app: storage on this device, installing, offline use, reading and saving files.
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k === "style" && typeof v === "object") for (const [p, q] of Object.entries(v)) n.style.setProperty(p, q); else if (k in n && typeof v !== "string") n[k] = v; else n.setAttribute(k, v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };
export const NS = "http://www.w3.org/2000/svg", svg = (tag, a = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) if (v !== undefined && v !== null) { if (k === "text") n.textContent = v; else n.setAttribute(k, v); } n.append(...kids.flat().filter(Boolean)); return n; };
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const store = (ns) => ({ get(k, d) { try { const v = localStorage.getItem(`${ns}.${k}`); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(`${ns}.${k}`, JSON.stringify(v)); return true; } catch { toast("This browser is not saving changes."); return false; } }, clear() { try { Object.keys(localStorage).filter((k) => k.startsWith(ns + ".")).forEach((k) => localStorage.removeItem(k)); } catch { /* storage is off */ } } });

/** Bigger things, such as reports and statements, go in the browser's own database. */
export function vault(name) {
  const open = () => new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore("items", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, f) => { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction("items", mode), q = f(t.objectStore("items")); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
  return { all: () => run("readonly", (s) => s.getAll()), put: (v) => run("readwrite", (s) => s.put(v)), del: (id) => run("readwrite", (s) => s.delete(id)), clear: () => run("readwrite", (s) => s.clear()) };
}

let tt; export function toast(text) { let t = $("#toast"); if (!t) { t = el("div", { id: "toast", role: "status" }); document.body.append(t); } t.textContent = text; void t.offsetWidth; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2800); }
export function save(data, name, type = "text/plain") { const b = data instanceof Blob ? data : new Blob([data], { type }), u = URL.createObjectURL(b), a = el("a", { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
export async function copy(text, said = "Copied") { try { await navigator.clipboard.writeText(text); toast(said); } catch { toast("Copying is blocked here. Select the text instead."); } }

/** Ask before anything that cannot be undone. */
export const ask = (title, text, yes) => new Promise((ok) => { const d = el("dialog", {}, el("h2", { text: title }), el("p", { text }), el("div", { class: "row" }, el("button", { class: "btn dark", text: yes, onclick: () => { d.returnValue = "y"; d.close("y"); } }), el("button", { class: "btn line", text: "Keep it", onclick: () => d.close("n") }))); d.addEventListener("close", () => { ok(d.returnValue === "y"); d.remove(); }); document.body.append(d); d.showModal(); });

export function dropzone(node, onFiles, { accept = "", multiple = true } = {}) {
  const pick = el("input", { type: "file", accept, hidden: true }); pick.multiple = multiple; node.append(pick); pick.addEventListener("change", () => { if (pick.files.length) onFiles([...pick.files]); pick.value = ""; });
  let depth = 0; const on = (v) => node.classList.toggle("over", v);
  addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); }); addEventListener("dragenter", (e) => { if (e.dataTransfer?.types.includes("Files")) { depth++; on(true); } }); addEventListener("dragleave", () => { if (depth && !--depth) on(false); });
  addEventListener("drop", (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); depth = 0; on(false); onFiles([...e.dataTransfer.files]); });
  return () => pick.click();
}

/** Tabs that work with the arrow keys. */
export function tabs(bar, show) { const b = $$("button", bar), go = (i, focus) => { b.forEach((x, j) => { x.setAttribute("aria-selected", String(i === j)); x.tabIndex = i === j ? 0 : -1; }); if (focus) b[i].focus(); show(b[i].dataset.tab); }; bar.setAttribute("role", "tablist"); b.forEach((x, i) => { x.setAttribute("role", "tab"); x.addEventListener("click", () => go(i)); x.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go((i + d + b.length) % b.length, true); } }); }); return (id) => go(Math.max(0, b.findIndex((x) => x.dataset.tab === id))); }

// ── installing and working offline ──
const standalone = () => matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay)").matches || navigator.standalone;
function how() {
  const ua = navigator.userAgent, ios = /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), mac = /Mac/.test(ua) && !ios, safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
  if (ios) return ["Open this page in Safari.", "Tap the Share button.", "Choose Add to Home Screen."];
  if (mac && safari) return ["Open the File menu.", "Choose Add to Dock."];
  if (/Android/.test(ua)) return ["Open the browser menu.", "Choose Install app or Add to Home screen."];
  if (/Firefox/.test(ua)) return ["Open this page in Chrome or Edge.", "Press Install again there."];
  return ["Look for the install icon at the right of the address bar.", "If it is not there, open the browser menu and choose Install or Apps."];
}
let prompt = null; addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e; });
export function shell({ files = [] } = {}) {
  const b = $("#install"); if (b) { if (standalone()) b.hidden = true; b.addEventListener("click", async () => { if (prompt) { prompt.prompt(); const r = await prompt.userChoice; prompt = null; if (r.outcome === "accepted") b.hidden = true; return; } const d = el("dialog", {}, el("h2", { text: "Install this app" }), el("ol", {}, how().map((t) => el("li", { text: t }))), el("p", { class: "note", style: "margin-top:14px", text: "It then opens in its own window and works without the internet." }), el("div", { class: "row" }, el("button", { class: "btn dark", text: "Close", onclick: () => d.close() }))); d.addEventListener("close", () => d.remove()); document.body.append(d); d.showModal(); }); }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) { const keep = async () => { try { await navigator.serviceWorker.register(new URL("../sw.js", import.meta.url), { scope: new URL("../", import.meta.url).pathname }); const w = await navigator.serviceWorker.ready; const seen = performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.startsWith(location.origin)); w.active?.postMessage({ keep: [...new Set([location.href.split(/[?#]/)[0], ...seen, ...files.map((f) => new URL(f, location.href).href)])] }); } catch { /* the app still works online */ } }; if (document.readyState === "complete") keep(); else addEventListener("load", keep); }
}
