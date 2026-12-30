
export function safeHref(raw) {
  if (typeof raw !== "string") return null;
  var s = raw.trim();
  if (!s || s.length > 2048 || /[\u0000-\u0020\u007f]/.test(s)) return null;
  var m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(s);
  if (!m) return null;
  var scheme = m[1].toLowerCase();
  if (scheme === "mailto") return /^mailto:[^\s<>"'`\\]+$/i.test(s) ? "mailto:" + s.slice(7) : null;
  if (scheme !== "https" && scheme !== "http") return null;
  try { var u = new URL(s); return (u.protocol === "https:" || u.protocol === "http:") && u.hostname ? u.href : null; } catch (e) { return null; }
}

export function dropReason(raw) {
  const s = String(raw == null ? "" : raw).trim().toLowerCase();
  if (s.startsWith("javascript:")) return "a script link: it could run code in a reader's browser";
  if (s.startsWith("file:")) return "a link to a file on the computer that made the PDF: it would not open for readers";
  if (s.startsWith("data:")) return "a link with hidden content inside it";
  const m = /^([a-z][a-z0-9+.-]*):/.exec(s);
  if (m) return `a ${m[1]}: link: only web and email links are kept`;
  return "a link without a web address";
}

export const shortUrl = (raw) => { const s = String(raw == null ? "" : raw).replace(/[\u0000-\u001f\u007f]/g, " ").trim(); return s.length > 80 ? s.slice(0, 77) + "..." : s; };

export function boxOf(rect, width, height) {
  if (!rect || !(width > 0 && height > 0)) return null;
  const r4 = (n) => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
  const x1 = Math.min(rect[0], rect[2]) / width, x2 = Math.max(rect[0], rect[2]) / width;
  const y1 = Math.min(rect[1], rect[3]) / height, y2 = Math.max(rect[1], rect[3]) / height;
  const x = r4(x1), y = r4(y1), w = r4(x2) - x, h = r4(y2) - y;
  if (!(w > 0.001 && h > 0.001)) return null;
  return { x, y, w: Math.round(w * 10000) / 10000, h: Math.round(h * 10000) / 10000 };
}

export function pageText(items) {
  return (items || []).map((i) => (typeof i?.str === "string" ? i.str : "") + (i?.hasEOL ? "\n" : " ")).join("").replace(/\s+/g, " ").trim().slice(0, 20000);
}

export function linkSummary(kept, dropped) {
  const n = (c, w) => `${c} ${c === 1 ? w : w + "s"}`;
  if (!kept && !dropped.length) return "No links in this PDF.";
  return `${n(kept, "link")} kept.` + (dropped.length ? ` ${n(dropped.length, "link")} left out:` : " None left out.");
}

export function foldText(s) {
  return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function searchBook(pages, query, max) {
  var q = foldText(query).replace(/\s+/g, " ").trim(), out = [];
  if (q.length < 2) return out;
  for (var i = 0; i < pages.length && out.length < (max || 50); i++) {
    var text = String(pages[i].text || ""), f = foldText(text), at = f.indexOf(q);
    if (at < 0 || f.length !== text.length) { if (at < 0) continue; out.push({ page: i, before: "", match: text.slice(0, 60), after: "" }); continue; }
    out.push({ page: i, before: (at > 30 ? "..." : "") + text.slice(Math.max(0, at - 30), at), match: text.slice(at, at + q.length), after: text.slice(at + q.length, at + q.length + 40) });
  }
  return out;
}
