import { A } from "./set1.js"; import { B } from "./set2.js"; import { CSS, JS, FONTS } from "./kit.js";
export const TEMPLATES = [...A, ...B]; const KEYS = ["bg", "ink", "pri", "acc", "soft"];
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const vars = (d) => `:root{${KEYS.map((k, i) => `--${k}:${d.col[i]}`).join(";")};--hd:${FONTS[d.font][1]};--tx:${FONTS[d.font][2]}}`;
export const fresh = (t) => ({ tpl: t.id, name: t.name, col: t.pal[0].slice(1), font: t.font, html: t.html, title: "", about: "", tel: "", wa: "", mail: "", map: "" });
/** The whole site as one file. live adds the script that makes it work; without it the page is only for editing. */
export function page(d, { live = true, extra = "", face = "" } = {}) {
  const t = TEMPLATES.find((x) => x.id === d.tpl), title = d.title || d.name; return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${esc(title)}</title>\n${d.about ? `<meta name="description" content="${esc(d.about)}">\n` : ""}<meta name="theme-color" content="${d.col[2]}">\n<style>\n${face}${vars(d)}\n${CSS}\n${t.css}\n</style>\n${extra}</head>\n<body data-wa="${esc(d.wa)}" data-mail="${esc(d.mail)}">\n${d.html}\n${live ? `<script>\n${JS}\n${t.js}\n</script>\n` : ""}</body>\n</html>\n`;
}
