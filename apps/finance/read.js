// Turns a bank or card statement into clean rows. Everything happens on this device.
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function amount(s) {
  if (typeof s === "number") return Number.isFinite(s) ? s : null; if (s === null || s === undefined) return null;
  let t = String(s).trim().replace(/[₹$€£]|\bINR\b|\bRs\.?/gi, "").trim(); if (!t || /^[-–.]+$/.test(t)) return null;
  const m = /^\(?\s*([+-]?)\s*((?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,4})?|\.\d+)\s*([+-]?)\)?\s*(CR|DR|C|D)?\.?$/i.exec(t); if (!m) return null;
  const v = Number(m[2].replace(/,/g, "")), k = (m[4] || "").toUpperCase()[0], neg = m[1] === "-" || m[3] === "-" || /^\(.*\)/.test(t); return k === "D" ? -v : k === "C" ? v : neg ? -v : v;
}
/** A date in any of the usual shapes; order says whether 03/04 is 3 April or 4 March. */
export function date(s, order = "dmy") {
  if (s instanceof Date && !Number.isNaN(+s)) return iso(s.getFullYear(), s.getMonth() + 1, s.getDate()); if (s === null || s === undefined) return null; const t = String(s).trim(); let m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t))) return iso(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-/. ]?([a-z]{3})[a-z]*[-/., ]*'?(\d{4}|\d{2})\b/i.exec(t)) && MON[m[2].toLowerCase()]) return iso(yr(m[3]), MON[m[2].toLowerCase()], +m[1]);
  if ((m = /^([a-z]{3})[a-z]*[ -](\d{1,2}),?[ -]+(\d{4}|\d{2})\b/i.exec(t)) && MON[m[1].toLowerCase()]) return iso(yr(m[3]), MON[m[1].toLowerCase()], +m[2]);
  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/.exec(t))) return order === "mdy" ? iso(yr(m[3]), +m[1], +m[2]) : iso(yr(m[3]), +m[2], +m[1]);
  return null;
}
const yr = (y) => y.length === 2 ? 2000 + Number(y) : Number(y), iso = (y, m, d) => y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate() ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;

export function csv(text) { const first = text.split(/\r?\n/).slice(0, 40).join("\n"), sep = [",", ";", "\t", "|"].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0]; const rows = []; let row = [], cell = "", q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += c; i++; } else q = false; } else cell += c; } else if (c === '"' && !cell.trim()) { q = true; cell = ""; } else if (c === sep) { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else cell += c; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows.map((r) => r.map((x) => x.trim())); }

const HEAD = [["balance", /\bbal(ance)?\b/i], ["debit", /\b(withdrawals?|debits?|paid out|money out|dr)\b/i], ["credit", /\b(deposits?|credits?|paid in|money in|cr)\b/i], ["amount", /\b(amount|amt)\b/i], ["kind", /^(dr\s*\/?\s*cr|cr\s*\/?\s*dr|type|transaction type|txn type|debit\s*\/\s*credit)\.?$/i], ["date", /\bdate\b/i], ["text", /\b(narration|description|particulars?|details?|remarks?|merchant|payee|transaction)\b/i], ["ref", /\b(ref|cheque|chq|utr)\b/i]];
export function header(row) { const c = {}; row.forEach((x, i) => { const t = String(x ?? "").replace(/\s+/g, " ").trim(); if (!t || t.length > 48) return; let k = HEAD[4][1].test(t) ? "kind" : null; if (!k) for (const [n, re] of HEAD) if (re.test(t)) { k = n; break; } if (k === "debit" || k === "credit") { if (/debit/i.test(t) && /credit/i.test(t)) k = "amount"; } if (k && !(k in c)) c[k] = i; }); return "date" in c && ("amount" in c || "debit" in c || "credit" in c) ? c : null; }
const order = (cells) => { let d = 0, m = 0; for (const x of cells) { const k = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(String(x ?? "").trim()); if (k) { if (+k[1] > 12) d++; if (+k[2] > 12) m++; } } return m && !d ? "mdy" : "dmy"; };

/** Rows of cells (from CSV or a spreadsheet) to transactions. */
export function table(rows) {
  const h = rows.findIndex((r) => header(r)); if (h < 0) return { rows: [], why: "I could not find a row of headings with a date and an amount." }; const c = header(rows[h]), o = order(rows.slice(h + 1).map((r) => r[c.date])), out = [], textCols = "text" in c ? [c.text] : rows[h].map((_, i) => i).filter((i) => !Object.values(c).includes(i));
  for (const r of rows.slice(h + 1)) { const d = date(r[c.date], o); if (!d) { const more = textCols.map((i) => r[i]).filter(Boolean).join(" ").trim(); if (more && out.length && !r.some((x) => amount(x) !== null) && !/total|statement|generated|legend|page|opening|closing/i.test(more) && String(r[c.date] ?? "").trim() === "") out.at(-1).raw += " " + more; continue; }
    let v = null; if ("debit" in c || "credit" in c) { const a = Math.abs(amount(r[c.debit]) ?? 0), b = Math.abs(amount(r[c.credit]) ?? 0); if (a || b) v = b - a; } if (v === null && "amount" in c) { v = amount(r[c.amount]); const k = String(r[c.kind] ?? "").trim(); if (v !== null && k) { if (/^d|debit|withdraw|^purchase/i.test(k)) v = -Math.abs(v); else if (/^c|credit|deposit/i.test(k)) v = Math.abs(v); } } if (v === null || !v) continue;
    out.push({ date: d, raw: textCols.map((i) => r[i]).filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || "No description", amount: v, balance: "balance" in c ? amount(r[c.balance]) : null }); }
  return { rows: out, columns: c };
}

// some PDFs store a whole row as one piece of text: cut it into date, words and amounts
const HEADS = /^(txn |transaction |value |posting )?date\b.*\b(balance|amount|debit|credit|withdrawals?|deposits?)\b/i, NUM = "[-+(]?(?:\\d{1,3}(?:,\\d{2,3})+|\\d+)\\.\\d{2}\\)?(?: ?(?:cr|dr)\\b\\.?)?";
export function cut(w) {
  const s = w.s.trim(), at = (a, b) => ({ ...w, s: s.slice(a, b).trim(), x: w.x + w.wd * a / s.length, wd: w.wd * (b - a) / s.length, cut: true }); if (HEADS.test(s) && !/\d/.test(s)) { const out = []; for (const m of s.matchAll(/\S+/g)) out.push(at(m.index, m.index + m[0].length)); return out; }
  const d = /^(\d{1,2}[-/. ](?:\d{1,2}|[a-z]{3,9})[-/. ]\d{2,4}|\d{4}-\d{2}-\d{2})\s+(?=\S)/i.exec(s), t = d && new RegExp(`((?:\\s+${NUM}){1,3})\\s*$`, "i").exec(s); if (!t || !date(d[1])) return [w]; const out = [at(0, d[1].length)]; if (t.index > d[0].length) out.push(at(d[0].length, t.index)); for (const m of t[1].matchAll(new RegExp(NUM, "gi"))) out.push(at(t.index + m.index, t.index + m.index + m[0].length)); return out;
}
/** Lines of positioned words (from a PDF) to transactions. */
export function lines(pages) {
  const all = []; for (const items of pages) { const L = []; for (const w of items.flatMap(cut).sort((a, b) => b.y - a.y || a.x - b.x)) { if (!w.s.trim()) continue; const l = L.find((q) => Math.abs(q.y - w.y) < Math.max(2.5, (w.h || 8) * .4)); if (l) l.w.push(w); else L.push({ y: w.y, w: [w] }); } L.sort((a, b) => b.y - a.y); for (const l of L) { l.w.sort((a, b) => a.x - b.x); const m = []; for (const w of l.w) { const p = m.at(-1); if (p && !w.cut && w.x - (p.x + p.wd) < (w.h || 8) * .32 && !(amount(p.s) !== null && amount(w.s) !== null)) { p.s += (w.x - (p.x + p.wd) > (w.h || 8) * .12 ? " " : "") + w.s; p.wd = w.x + w.wd - p.x; } else m.push({ ...w }); } all.push({ w: m, y: l.y, cut: l.w.some((w) => w.cut) }); } all.push(null); }
  let col = null; const out = [], loose = [], dates = all.flatMap((l) => l?.w.map((w) => w.s) ?? []), o = order(dates); let page = 0, opening = null;
  const put = (w) => { const r = w.x + w.wd, mid = w.x + w.wd / 2; let best = null; for (const [k, v] of Object.entries(col)) { if (!/debit|credit|amount|balance/.test(k)) continue; const d = Math.min(Math.abs(r - v.r), Math.abs(mid - v.m), Math.abs(w.x - v.x)); if (!best || d < best.d) best = { k, d }; } return best?.d < 60 ? best.k : null; };
  for (const l of all) {
    if (!l) { page++; continue; }
    const cells = l.w.map((w) => w.s.trim()), h = header(cells); if (h && ("balance" in h || "amount" in h || "debit" in h)) { col = {}; for (const [k, i] of Object.entries(h)) col[k] = { x: l.w[i].x, r: l.w[i].x + l.w[i].wd, m: l.w[i].x + l.w[i].wd / 2 }; continue; }
    const full = cells.join(" "), ob = /\b(opening balance|balance b\/?f|brought forward|b\/f)\b/i.test(full); if (ob) { const n = l.w.map((w) => amount(w.s)).filter((v) => v !== null); if (n.length && opening === null) opening = n.at(-1); if (!out.length) continue; }
    let di = l.w.findIndex((w, i) => i < 3 && date(w.s, o)); if (di < 0) { const joined = date(cells.slice(0, 3).join(" "), o); if (joined && /^\d/.test(cells[0]) && cells[0].length < 3) di = 0; }
    const nums = l.w.map((w, i) => ({ i, w, v: amount(w.s) })).filter((n) => n.v !== null && n.i !== di && /[.,]\d|\d{3}/.test(n.w.s) && (/\.\d{1,2}/.test(n.w.s) || (col && put(n.w))));
    if (di >= 0) {
      const d = date(l.w[di].s, o) || date(cells.slice(0, 3).join(" "), o), t = { date: d, raw: "", amount: null, balance: null, side: null, y: l.y, page }; const used = new Set([di]);
      if (col && !l.cut && Object.keys(col).length > 2) for (const n of nums) { const k = put(n.w); if (!k) continue; used.add(n.i); if (k === "balance") t.balance = n.v; else if (n.v) { t.amount = Math.abs(n.v); t.ax = n.w.x + n.w.wd; t.side = k === "debit" ? -1 : k === "credit" ? 1 : /\bcr\.?\b/i.test(n.w.s) ? 1 : /\bdr\.?\b/i.test(n.w.s) || n.v < 0 ? -1 : null; } }
      else if (nums.length) { const b = nums.length > 1 ? nums.at(-1) : null, a = nums.at(b ? -2 : -1); t.amount = Math.abs(a.v); if (!l.cut) t.ax = a.w.x + a.w.wd; t.balance = b ? b.v : null; used.add(a.i); if (b) used.add(b.i); if (/cr\b/i.test(a.w.s)) t.side = 1; else if (/dr\b/i.test(a.w.s) || a.v < 0) t.side = -1; }
      l.w.forEach((w, i) => { if (/^(cr|dr)\.?$/i.test(w.s.trim()) && t.side === null) { t.side = /^c/i.test(w.s) ? 1 : -1; used.add(i); } }); t.raw = l.w.filter((w, i) => !used.has(i) && !date(w.s, o)).map((w) => w.s.trim()).join(" "); if (t.amount !== null) out.push(t);
    } else if (!nums.length && !/page \d|statement|total|closing|generated|registered|www\.|customer care|gstin/i.test(full)) loose.push({ y: l.y, page, s: full });
  }
  // a long description wraps: below its row in most statements, above and below when the bank centres its rows
  const centred = out.filter((t) => !t.raw).length > Math.max(1, out.length * .02); for (const t of out) { t.up = []; t.dn = []; t.last = t.y; }
  for (const l of loose) { let best = null; for (const t of out) { if (t.page !== l.page) continue; const d = centred ? Math.abs(t.y - l.y) : t.y - l.y; if (d <= 0 || (centred ? d : t.last - l.y) > 34) continue; if (!best || d < best.d) best = { t, d }; } if (best) { best.t[l.y > best.t.y ? "up" : "dn"].push(l.s); if (!centred) best.t.last = l.y; } }
  for (const t of out) t.raw = [...t.up, t.raw, ...t.dn].join(" ");
  // a missing direction is settled by which way the balance moved
  const down = out.length > 1 && out[0].date > out.at(-1).date; out.forEach((t, i) => { if (t.side === null && t.balance !== null) { const p = down ? out[i + 1]?.balance : i ? out[i - 1].balance : opening; if (p !== null && p !== undefined) t.side = Math.abs(p + t.amount - t.balance) < Math.abs(p - t.amount - t.balance) ? 1 : -1; } });
  // rows still unsettled follow the column their amount sits in, then their words
  const mid = (s) => { const a = out.filter((t) => t.side === s && t.ax !== undefined).map((t) => t.ax).sort((x, y) => x - y); return a.length > 1 ? a[a.length >> 1] : null; }, inn = mid(1), off = mid(-1); for (const t of out) if (t.side === null) { if (t.ax !== undefined && inn !== null && off !== null && Math.abs(inn - off) > 15) t.side = Math.abs(t.ax - inn) < Math.abs(t.ax - off) ? 1 : -1; else if (/\b(salary|neft cr|imps cr|int\.? ?pd|interest credit|refund|cash deposit)\b/i.test(t.raw)) t.side = 1; }
  return { rows: out.map((t) => ({ date: t.date, raw: t.raw.replace(/\s+/g, " ").trim() || "No description", amount: (t.side ?? -1) * t.amount, balance: t.balance, unsure: t.side === null })), why: out.length ? "" : "No dated rows with amounts were found." };
}

/** Does every row agree with the running balance the bank printed? */
export function reconcile(rows) { const b = rows.filter((r) => r.balance !== null); if (b.length < 3 || b.length < rows.length * .8) return { checked: 0, wrong: [] }; const test = (list) => { const bad = []; for (let i = 1; i < list.length; i++) if (list[i].balance !== null && list[i - 1].balance !== null && Math.abs(list[i - 1].balance + list[i].amount - list[i].balance) > .011) bad.push(list[i]); return bad; }; const a = test(rows), r = test([...rows].reverse()); return a.length <= r.length ? { checked: rows.length - 1, wrong: a, order: 1 } : { checked: rows.length - 1, wrong: r, order: -1 }; }
export function finish(res, file) { let { rows } = res; const rec = reconcile(rows); if (rec.order === -1) rows = [...rows].reverse(); return { ...res, rec, rows: rows.map((r, i) => ({ ...r, file, i })) }; }
