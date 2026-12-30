import { allowed } from "./gate.js";
import APP from "./config.js";

export const FORMATS = Object.freeze([
  { id: "folder", feature: "folder" },
  { id: "single-file", feature: "single-file" },
  { id: "wordpress", feature: "wordpress" },
]);
export function shownFormats(app = APP) { return FORMATS.filter((f) => f.id !== "wordpress" || app.wordpressExport === true).map((f) => f.id); }
export const EMAIL_LIMIT = 25 * 1024 * 1024;
export const HEAVY_PAGE = 1024 * 1024;
const VIEWER_BYTES = 40 * 1024;

export function exportPlan(format, pro) {
  const f = FORMATS.find((x) => x.id === format);
  if (!f) return { ok: false, need: "unknown" };
  return allowed(!!pro, f.feature) ? { ok: true } : { ok: false, need: "pro" };
}

const pageBytes = (p) => Number(p.size ?? p.bytes?.length ?? p.blob?.size ?? 0);
const textBytes = (p) => String(p.text || "").length + JSON.stringify(p.links || []).length + 80;

export function estimateSizes(pages) {
  const img = pages.reduce((n, p) => n + pageBytes(p), 0), json = pages.reduce((n, p) => n + textBytes(p), 0);
  const folder = img + 2 * json + VIEWER_BYTES + pages.length * 120 + 600;
  const single = Math.ceil(img / 3) * 4 + pages.length * 90 + json + VIEWER_BYTES;
  const wordpress = folder + 9 * 1024;
  return { folder, "single-file": single, wordpress };
}

export function heavyPages(pages, limit = HEAVY_PAGE) {
  const out = [];
  pages.forEach((p, i) => { const b = pageBytes(p); if (b > limit) out.push({ n: i + 1, bytes: b }); });
  return out;
}

export function sizeWords(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  if (b < 1024 ** 3) { const m = b / 1024 ** 2; return `${m < 10 ? m.toFixed(1) : Math.round(m)} MB`; }
  return `${(b / 1024 ** 3).toFixed(1)} GB`;
}
