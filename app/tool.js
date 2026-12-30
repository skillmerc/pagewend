import { t } from "./strings.js";
import APP from "./config.js";
import { overLimit, allowed, proPrice, saleOpen } from "./gate.js";
import { getProLink, proNote } from "./pro-note.js";
import { readyLine, fileProblem, openProblem, drawProblem, pictureKind } from "./book.js";
import { linkSummary } from "./links.js";
import { exportPlan, estimateSizes, heavyPages, sizeWords, EMAIL_LIMIT, shownFormats } from "./export-size.js";

let mountViewer, VIEWER_WORDS, folderFiles, slugName, zipStore, playLift, LONG_SIDES, QUALITIES, sampleIndexes, estimateAfter, shrinkPages,
  makeLook, shrinkPicture, savedLooks, saveLook, DEFAULT_LOOK, LOGO_LONG, BACKGROUND_LONG, parts;
export const BOOK_PARTS = ["./viewer.js", "./book-files.js", "./zip.js", "./lift.js", "./smaller.js", "./look.js"];
export function loadParts() {
  return parts ||= Promise.all([import("./viewer.js"), import("./book-files.js"), import("./zip.js"), import("./lift.js"), import("./smaller.js"), import("./look.js")])
    .then(([v, f, z, l, m, k]) => {
      ({ mountViewer, VIEWER_WORDS } = v); ({ folderFiles, slugName } = f); ({ zipStore } = z); ({ playLift } = l);
      ({ LONG_SIDES, QUALITIES, sampleIndexes, estimateAfter, shrinkPages } = m);
      ({ makeLook, shrinkPicture, savedLooks, saveLook, DEFAULT_LOOK, LOGO_LONG, BACKGROUND_LONG } = k);
    });
}
export function startParts(win = globalThis) {
  const go = () => loadParts().then(() => import("./sample.js")).catch(() => { parts = null; });
  if (typeof win.requestAnimationFrame === "function") win.requestAnimationFrame(() => setTimeout(go, 0)); else setTimeout(go, 0);
}

export { views, viewLabel, readyLine } from "./book.js";

export const DROP_URL = "https://app.netlify.com/drop";

const el = (tag, cls, kids = []) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of [].concat(kids)) if (k != null) e.append(typeof k === "string" ? document.createTextNode(k) : k); return e; };
const btn = (cls, text) => { const b = el("button", cls, text); b.type = "button"; return b; };

export function mountTool(box, { isPro, onCheckout = () => {}, onFinish = () => {}, onLoad = () => {}, reader = () => import("./pdf.js") }) {
  box.textContent = "";
  const input = el("input"); input.type = "file"; input.accept = "application/pdf,.pdf"; input.id = "pw-file"; input.className = "pw-file";
  const pick = el("label", "sk-btn sk-btn--primary", t("tool.pick")); pick.htmlFor = input.id;
  const tryBtn = btn("sk-btn pw-try", t("tool.try")); tryBtn.id = "pw-try";
  const zone = el("div", "sk-card pw-drop", [el("p", "pw-drop__title", t("tool.drop")), el("p", "pw-drop__hint", t("tool.dropHint")), el("p", "pw-drop__pick", [pick, input]),
    el("p", "pw-drop__try", [el("span", "pw-drop__or", t("tool.tryOr")), tryBtn])]);
  zone.id = "pw-drop"; zone.tabIndex = 0; zone.setAttribute("role", "region"); zone.setAttribute("aria-label", t("tool.drop"));
  const msg = el("p", "pw-msg"); msg.id = "pw-msg"; msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite");
  const bar = el("progress", "pw-progress"); bar.max = 1; bar.value = 0; bar.hidden = true;
  const book = el("div", "pw-book"); book.id = "pw-book"; book.hidden = true;
  box.append(zone, msg, bar, book);
  startParts();

  const say = (text, kind = "", line = msg) => { line.textContent = text; line.dataset.kind = kind; };
  let current = null;
  let repaint = () => {};

  const over = (pages) => (current?.sample ? null : overLimit(isPro(), pages.length));

  function closeBook() {
    if (current) { current.pages.forEach((p) => URL.revokeObjectURL(p.url)); current.close?.(); current.zoom?.close(); current = null; }
    repaint = () => {};
    zone.after(msg);
    book.hidden = true; book.textContent = "";
  }

  async function take(file) {
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const bad = fileProblem(bytes); if (bad) { say(t(bad, { name: file.name }), "error"); return; }
    return openBytes(bytes, file.name.replace(/\.pdf$/i, ""), false);
  }

  async function trySample() {
    tryBtn.disabled = true; say(t("tool.tryOpening"));
    try { const { catalogPdf, SAMPLE_NAME } = await import("./sample.js"); await openBytes(catalogPdf(), SAMPLE_NAME, true); }
    finally { tryBtn.disabled = false; }
  }

  let card = null;
  function lay(page) {
    card?.remove();
    const r = zone.getBoundingClientRect(), h = Math.max(80, r.height * 0.8), w = h * page.width / page.height;
    card = el("img", "pw-lift"); card.alt = ""; card.src = page.url;
    Object.assign(card.style, { width: `${w}px`, height: `${h}px`, left: `${Math.max(0, (r.width - w) / 2)}px`, top: `${Math.max(0, (r.height - h) / 2)}px` });
    zone.append(card); zone.classList.add("pw-drop--busy");
  }

  async function openBytes(bytes, name, sample) {
    if (typeof Promise.try !== "function" || typeof OffscreenCanvas !== "function") { say(t("tool.oldBrowser"), "error"); return; }
    closeBook();
    say(t("tool.opening"));
    let opened;
    try { const mod = await reader(); opened = await mod.openPdf(bytes.slice()); opened.render = mod.renderPage; opened.extras = mod.pageExtras; await loadParts(); }
    catch (e) { say(t(openProblem(e)), "error"); return; }
    const pages = [], dropped = [];
    current = { pages, sample, close: opened.close };
    bar.hidden = false; bar.max = opened.count; bar.value = 0;
    try {
      for (let n = 1; n <= opened.count; n++) {
        say(t("tool.making", { n, count: opened.count }));
        const r = await opened.render(opened.doc, n);
        const x = await opened.extras(opened.doc, await opened.doc.getPage(n), n);
        pages.push({ url: URL.createObjectURL(r.blob), blob: r.blob, width: r.width, height: r.height, links: x.links, text: x.text });
        dropped.push(...x.dropped);
        bar.value = n;
        if (n === 1) lay(pages[0]);
      }
    } catch (e) { say(t(drawProblem(e, opened.count), { n: pages.length + 1 }), "error"); bar.hidden = true; card?.remove(); zone.classList.remove("pw-drop--busy"); return; }
    opened.close();
    bar.hidden = true;
    current.zoom = zoomer(bytes);
    const was = card?.getBoundingClientRect();
    showBook(pages, name, dropped);
    if (!sample) onLoad();
    const ready = () => { say(readyLine(pages.length), "done"); msg.classList.remove("pw-land"); void msg.offsetWidth; msg.classList.add("pw-land"); };
    const lift = card ? playLift(card, book.querySelector(".pw-v__pg"), window, was) : null; card = null; zone.classList.remove("pw-drop--busy");
    if (lift?.finished) lift.finished.then(ready, ready); else ready();
  }

  function viewerCss() {
    for (const sheet of Array.from(document.styleSheets || [])) {
      if (!/\/viewer\.css(\?|$)/.test(sheet.href || "")) continue;
      try { return Array.from(sheet.cssRules, (r) => r.cssText).join("\n") + "\n"; } catch { return ""; }
    }
    return "";
  }

  async function exportFolder(pages, title, button, opts, line) {
    button.disabled = true;
    try {
      const cut = over(pages), list = cut ? pages.slice(0, cut.max) : pages;
      const name = slugName(title) + (cut ? `-pages-1-to-${cut.max}` : "");
      const files = folderFiles(title, await Promise.all(list.map(async (p) => ({ bytes: new Uint8Array(await p.blob.arrayBuffer()), width: p.width, height: p.height, links: p.links, text: p.text }))), name,
        { ...opts, dropped: opts.dropped.filter((d) => d.page <= list.length), css: viewerCss(), mark: !allowed(isPro(), "no-mark") });
      saveBlob(new Blob([zipStore(files)], { type: "application/zip" }), `${name}.zip`);
      say(t("tool.saved", { file: `${name}.zip` }) + " ", "done", line);
      const drop = el("a", "pw-msg__link", t("tool.savedDrop")); drop.href = DROP_URL; drop.target = "_blank"; drop.rel = "noopener noreferrer";
      line.append(t("tool.savedNoSite") + " ", drop, t("tool.savedLink"));
      onFinish();
    } catch { say(t("tool.exportFailed"), "error", line); }
    finally { button.disabled = false; }
  }

  const pageData = (pages) => pages.map((p) => ({ blob: p.blob, width: p.width, height: p.height, links: p.links, text: p.text }));
  const saveBlob = (blob, file) => {
    const url = URL.createObjectURL(blob), a = el("a"); a.href = url; a.download = file; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  async function exportPro(format, pages, title, button, opts, line) {
    if (!exportPlan(format, isPro()).ok) { repaint(); return; }
    button.disabled = true; say(t("export.making"), "", line);
    try {
      const mod = await import("./export-formats.js"), pro = isPro(), name = slugName(title);
      if (format === "single-file") {
        const blob = await mod.chunksToBlob(mod.singleFileChunks(title, pageData(pages), { ...opts, pro, css: viewerCss() }));
        saveBlob(blob, `${name}.html`); say(t("export.file.saved", { file: `${name}.html` }), "done", line);
      } else {
        const { files, names } = await mod.wordpressFiles(title, pageData(pages), { ...opts, pro, css: viewerCss() });
        saveBlob(new Blob([zipStore(files)], { type: "application/zip" }), `${names.slug}.zip`);
        say(t("export.wp.saved", { file: `${names.slug}.zip`, code: `[${names.shortcode}]` }), "done", line);
      }
      onFinish();
    } catch (e) {
      if (e?.name === "NeedPro") repaint();
      else say(t("tool.exportFailed"), "error", line);
    } finally { button.disabled = false; }
  }

  function folderButtons(pages, titleOf, opts, line, { main, id }) {
    const cut = over(pages), go = (cls, text, key) => { const b = btn(cls, text); b.id = `${id}${key}`; b.addEventListener("click", () => exportFolder(pages, titleOf(), b, opts(), line)); return b; };
    if (!cut) {
      const clean = main && !isPro() && saleOpen() && !current?.sample ? getProLink({ cls: "sk-btn sk-btn--quiet", label: t("gate.noMark", { price: proPrice() }), onCheckout }) : null;
      if (clean) clean.id = `${id}-clean`;
      return [go(`sk-btn${main ? " sk-btn--primary" : ""}`, t(main ? "tool.download" : "tool.export"), ""), clean];
    }
    const whole = saleOpen() ? getProLink({ cls: `sk-btn${main ? " sk-btn--primary" : ""}`, label: t("gate.whole", { price: proPrice() }), onCheckout }) : null;
    if (whole) whole.id = `${id}-pro`;
    return [whole, go(`sk-btn${main && whole ? " sk-btn--quiet" : ""}`, t("gate.first", { max: cut.max }), "-first")];
  }

  function exportPanel(pages, titleOf, opts, refresh, line) {
    const pro = isPro(), cut = over(pages), sizes = estimateSizes(pages.map((p) => ({ size: p.blob?.size || 0, text: p.text, links: p.links })));
    const box = el("section", "sk-card pw-exports"); box.id = "pw-exports"; box.setAttribute("aria-labelledby", "pw-exports-h");
    const h = el("h3", "pw-exports__h", t("export.h")); h.id = "pw-exports-h";
    const card = (id, buttons, extra = []) => {
      const isProFmt = id !== "folder";
      const c = el("div", "pw-fmt", [
        el("p", "pw-fmt__top", [el("strong", "pw-fmt__title", t(`export.${id === "single-file" ? "file" : id === "wordpress" ? "wp" : id}.title`)),
          el("span", "pw-fmt__tag" + (isProFmt ? " pw-fmt__tag--pro" : ""), isProFmt ? t("export.pro") : cut ? t("export.freeTo", { max: cut.max }) : t("export.free"))]),
        el("p", "pw-fmt__line", t(`export.${id === "single-file" ? "file" : id === "wordpress" ? "wp" : id}.line`)),
        el("p", "pw-fmt__size", t("export.about", { size: sizeWords(sizes[id]) })), ...extra, el("div", "pw-fmt__go", buttons)]);
      c.dataset.format = id; return c;
    };
    const proButton = (format, id, words) => {
      if (!exportPlan(format, pro).ok) { const a = saleOpen() ? getProLink({ cls: "sk-btn", onCheckout }) : el("span", "pw-fmt__note", t("export.soon")); a.id = `${id}-pro`; return a; }
      const b = btn("sk-btn", t(words)); b.id = id; b.addEventListener("click", () => exportPro(format, pages, titleOf(), b, opts(), line)); return b;
    };
    const mail = el("p", "pw-fmt__note", sizes["single-file"] > EMAIL_LIMIT ? t("export.file.emailBig") : t("export.file.emailOk"));
    const shown = shownFormats();
    const grid = el("div", "pw-fmts", [card("folder", folderButtons(pages, titleOf, opts, line, { id: "pw-export" }), pro ? [] : [el("p", "pw-fmt__note", t("export.folder.mark"))]), card("single-file", proButton("single-file", "pw-export-file", "export.file.button"), [mail]),
      ...(shown.includes("wordpress") ? [card("wordpress", proButton("wordpress", "pw-export-wp", "export.wp.button"), [el("p", "pw-fmt__note", t("export.wp.public"))])] : [])]);
    box.append(h, el("p", "pw-exports__lead", t("export.lead")), grid, line);
    const heavy = heavyPages(pages.map((p) => ({ size: p.blob?.size || 0 })));
    if (heavy.length) {
      const ul = el("ul", "pw-heavy"); ul.id = "pw-heavy";
      for (const x of heavy) ul.append(el("li", null, t("export.heavy", { n: x.n, size: sizeWords(x.bytes) })));
      box.append(ul);
    }
    box.append(smallerBox(pages, refresh, line));
    return box;
  }

  function smallerBox(pages, refresh, said) {
    const box = el("div", "pw-small"); box.id = "pw-small";
    const pick = (id, label, opts) => { const s = el("select", "pw-small__sel"); s.id = id; for (const [text, v] of opts) { const o = el("option", null, text); o.value = String(v); s.append(o); } const l = el("label", "pw-small__label", label); l.htmlFor = id; return [l, s]; };
    const [ll, long] = pick("pw-small-long", t("small.long"), LONG_SIDES.map((n) => [t("small.px", { n }), n]));
    const [ql, quality] = pick("pw-small-quality", t("small.quality"), QUALITIES);
    long.value = "1200"; quality.value = "0.72";
    const line = el("p", "pw-small__line"); line.id = "pw-small-line"; line.setAttribute("aria-live", "polite");
    const go = btn("sk-btn", t("small.button")); go.id = "pw-smaller";
    const sizes = pages.map((p) => p.blob?.size || 0), now = sizes.reduce((a, b) => a + b, 0);
    let ask = 0;
    const guess = async () => {
      const me = ++ask, L = Number(long.value), Q = Number(quality.value); line.textContent = t("small.working"); go.disabled = true;
      try {
        const samples = [];
        const idx = sampleIndexes(sizes);
        for (const [k, i] of idx.entries()) { if (me === ask) line.textContent = t("small.workingN", { n: k + 1, k: idx.length }); samples.push({ i, after: (await shrinkPicture(pages[i].blob, L, Q)).size }); }
        if (me !== ask) return;
        box.dataset.estimate = String(estimateAfter(sizes, samples));
        line.textContent = t("small.now", { now: sizeWords(now), after: sizeWords(Number(box.dataset.estimate)) });
        go.disabled = false;
      } catch { if (me === ask) line.textContent = ""; }
    };
    long.addEventListener("change", guess); quality.addEventListener("change", guess);
    go.addEventListener("click", async () => {
      go.disabled = long.disabled = quality.disabled = true;
      try {
        const made = await shrinkPages(pages, Number(long.value), Number(quality.value), shrinkPicture, (n) => say(t("small.making", { n, count: pages.length }), "", said));
        made.forEach((m, i) => { if (!m.changed) return; URL.revokeObjectURL(pages[i].url); Object.assign(pages[i], { blob: m.blob, width: m.width, height: m.height, url: URL.createObjectURL(m.blob) }); });
        say(t("small.done", { size: sizeWords(pages.reduce((a, p) => a + p.blob.size, 0)) }), "done", said);
        refresh();
      } catch { say(t("tool.exportFailed"), "error", said); go.disabled = long.disabled = quality.disabled = false; }
    });
    box.append(el("h4", "pw-small__h", t("small.h")), el("p", "pw-small__lead", t("small.lead")), el("div", "pw-small__row", [ll, long, ql, quality, go]), line);
    guess();
    return box;
  }

  function linksPanel(pages, dropped) {
    const kept = pages.reduce((n, p) => n + (p.links?.length || 0), 0);
    const box = el("section", "sk-card pw-links"); box.id = "pw-links"; box.setAttribute("aria-labelledby", "pw-links-h");
    const h = el("h3", "pw-links__h", t("tool.links")); h.id = "pw-links-h";
    box.append(h, el("p", "pw-links__sum", linkSummary(kept, dropped)));
    if (dropped.length) {
      const ul = el("ul", "pw-links__dropped");
      for (const d of dropped) ul.append(el("li", null, t("tool.dropped", { n: d.page, reason: d.reason }) + (d.url ? ` (${d.url})` : "")));
      box.append(ul, el("p", "pw-links__hint", t("tool.droppedHint")));
    } else if (kept) box.append(el("p", "pw-links__hint", t("tool.keptHint")));
    return box;
  }

  function lookPanel(st, change) {
    const box = el("section", "sk-card pw-look"); box.id = "pw-look"; box.setAttribute("aria-labelledby", "pw-look-h");
    const h = el("h3", "pw-look__h", t("look.h")); h.id = "pw-look-h";
    const row = (id, label, ...kids) => { const l = el("label", "pw-look__label", label); l.htmlFor = id; return el("div", "pw-look__row", [l, el("span", "pw-look__ctl", kids)]); };
    const title = el("input", "pw-look__text"); title.id = "pw-look-title"; title.type = "text"; title.maxLength = 120; title.value = st.title; title.autocomplete = "off";
    title.addEventListener("input", () => { st.title = title.value; change(); });
    const colors = {}, shows = {};
    const color = (id, key) => { const c = el("input", "pw-look__color"); c.id = id; c.type = "color"; c.value = st[key]; colors[key] = c; c.addEventListener("input", () => { st[key] = c.value; change(); }); return c; };
    const picture = (id, key, long) => {
      const f = el("input", "pw-file"); f.id = id; f.type = "file"; f.accept = "image/png,image/jpeg,image/webp";
      const choose = el("label", "sk-btn sk-btn--sm", t("look.choose")); choose.htmlFor = id;
      const thumb = el("img", "pw-look__thumb"); thumb.alt = ""; thumb.hidden = true;
      const none = el("span", "pw-look__none", t("look.none"));
      const drop = btn("sk-btn sk-btn--sm", t("look.remove")); drop.id = `${id}-remove`; drop.hidden = true;
      const show = () => { const u = st[key]; thumb.hidden = !u; none.hidden = !!u; drop.hidden = !u; if (u) thumb.src = u; else thumb.removeAttribute("src"); };
      f.addEventListener("change", async () => {
        const file = f.files?.[0]; f.value = ""; if (!file) return;
        try {
          const blob = await shrinkPicture(file, long, undefined, key === "logo");
          if (st[key]) URL.revokeObjectURL(st[key]);
          st[key] = URL.createObjectURL(blob); st.files[key] = new Uint8Array(await blob.arrayBuffer());
        } catch { say(t("look.badPicture", { name: file.name }), "error", said); return; }
        say("", "", said);
        show(); change();
      });
      drop.addEventListener("click", () => { if (st[key]) URL.revokeObjectURL(st[key]); st[key] = ""; st.files[key] = null; show(); change(); });
      show(); shows[key] = show;
      return [el("span", "pw-look__slot", [thumb, none]), choose, f, drop];
    };
    const nudge = el("p", "pw-look__nudge"); nudge.id = "pw-look-nudge"; nudge.setAttribute("role", "status"); nudge.setAttribute("aria-live", "polite");
    const said = el("p", "pw-look__said"); said.id = "pw-look-said"; said.setAttribute("role", "status"); said.setAttribute("aria-live", "polite");
    box.append(h, el("p", "pw-look__lead", t("look.lead")),
      row("pw-look-title", t("look.title"), title),
      row("pw-look-bg", t("look.background"), color("pw-look-bg", "background")),
      row("pw-look-bgimg", t("look.picture"), ...picture("pw-look-bgimg", "backgroundImage", BACKGROUND_LONG)),
      row("pw-look-logo", t("look.logo"), ...picture("pw-look-logo", "logo", LOGO_LONG)),
      row("pw-look-accent", t("look.accent"), color("pw-look-accent", "accent")),
      el("div", "pw-look__row", [el("span", "pw-look__label", t("look.view")), el("span", "pw-look__ctl", st.modes)]),
      savedRow(st, colors, shows, change, said), said, nudge, el("p", "pw-look__note", t("look.pictureNote")));
    return { box, nudge, said };
  }

  function savedRow(st, colors, shows, change, said) {
    const store = globalThis.localStorage, list = el("select", "pw-small__sel"); list.id = "pw-look-saved";
    const fill = () => { list.textContent = ""; for (const x of savedLooks(store || { getItem: () => null })) { const o = el("option", null, x.name); o.value = x.name; list.append(o); } list.hidden = use.hidden = !list.options.length; };
    const use = btn("sk-btn sk-btn--sm", t("look.use")), save = btn("sk-btn sk-btn--sm", t("look.save")); use.id = "pw-look-use"; save.id = "pw-look-save";
    const pro = () => { if (allowed(isPro(), "saved-looks")) return true; proNote(said, t("look.proBody"), onCheckout); return false; };
    const uri = (b) => b ? `data:image/${pictureKind(b)};base64,${btoa(Array.from(b, (c) => String.fromCharCode(c)).join(""))}` : "";
    save.addEventListener("click", () => {
      if (!pro() || !store) return;
      const name = t("look.saveName", { n: savedLooks(store).length + 1 });
      const ok = saveLook(store, name, { ...st, logo: uri(st.files.logo), backgroundImage: uri(st.files.backgroundImage) });
      say(ok ? t("look.savedOk", { name }) : t("look.full"), ok ? "done" : "error", said); fill();
    });
    use.addEventListener("click", async () => {
      if (!pro()) return;
      const x = savedLooks(store).find((y) => y.name === list.value); if (!x) return;
      st.background = colors.background.value = x.background; st.accent = colors.accent.value = x.accent;
      for (const key of ["logo", "backgroundImage"]) {
        if (st[key]) URL.revokeObjectURL(st[key]);
        const bytes = x[key] ? Uint8Array.from(atob(x[key].split(",")[1]), (c) => c.charCodeAt(0)) : null;
        st[key] = bytes ? URL.createObjectURL(new Blob([bytes], { type: `image/${pictureKind(bytes)}` })) : ""; st.files[key] = bytes; shows[key]();
      }
      change();
    });
    fill();
    return el("div", "pw-look__row", [el("span", "pw-look__label", t("look.saved")), el("span", "pw-look__ctl", [list, use, save])]);
  }

  function zoomer(bytes) {
    let doc = null; const made = new Map();
    const get = (i) => {
      if (!made.has(i)) made.set(i, (async () => {
        const mod = await import("./pdf.js");
        doc ||= mod.openPdf(bytes.slice());
        const r = await mod.renderPage((await doc).doc, i + 1, 3200);
        return URL.createObjectURL(r.blob);
      })().catch(() => ""));
      return made.get(i);
    };
    get.close = async () => { for (const u of made.values()) URL.revokeObjectURL(await u); (await doc)?.close(); };
    return get;
  }

  function showBook(pages, title, dropped = []) {
    book.textContent = "";
    const st = { title: title || t("tool.book"), background: DEFAULT_LOOK.background, accent: DEFAULT_LOOK.accent, backgroundImage: "", logo: "", files: { logo: null, backgroundImage: null } };
    const titleOf = () => st.title.trim() || t("tool.book");
    const heading = el("h2", "pw-title", titleOf());
    const single = btn("sk-btn sk-btn--sm", t("tool.single")), spread = btn("sk-btn sk-btn--sm", t("tool.spread")), rtlBtn = btn("sk-btn sk-btn--sm", t("tool.rtl"));
    single.id = "pw-single"; spread.id = "pw-spread"; rtlBtn.id = "pw-rtl";
    st.modes = [single, spread, rtlBtn];
    const holder = el("div", "pw-viewer"); holder.id = "pw-viewer";
    let rtl = false, viewer = null, bk = null, look = makeLook(st).look;
    const data = () => ({ title: titleOf(), rtl, look, pages: pages.map((p) => ({ width: p.width, height: p.height, links: p.links || [], text: p.text || "" })) });
    const paint = (mode) => {
      bk = data();
      viewer = mountViewer(holder, bk, { src: (i) => pages[i].url, zoomSrc: current?.zoom, words: VIEWER_WORDS, mode });
      single.setAttribute("aria-pressed", String(viewer.mode === "single")); spread.setAttribute("aria-pressed", String(viewer.mode === "spread"));
      rtlBtn.setAttribute("aria-pressed", String(rtl));
    };
    single.addEventListener("click", () => { viewer.setMode("single"); paint("single"); });
    spread.addEventListener("click", () => { viewer.setMode("spread"); paint("spread"); });
    rtlBtn.addEventListener("click", () => { rtl = !rtl; paint(viewer.mode); });
    const panel = lookPanel(st, () => {
      const made = makeLook(st); look = made.look;
      bk.title = titleOf(); bk.look = look; heading.textContent = titleOf(); viewer.setLook(look);
      panel.nudge.textContent = made.nudges.join(" ") || t("look.ok"); panel.nudge.dataset.kind = made.nudges.length ? "nudge" : "ok";
    });
    panel.nudge.textContent = t("look.ok");
    const opts = () => ({ rtl, dropped, look, lookFiles: { logo: st.files.logo, background: st.files.backgroundImage } });
    const get = el("div", "pw-get"), line = el("p", "pw-msg pw-exports__said"); line.id = "pw-exports-said"; line.setAttribute("role", "status"); line.setAttribute("aria-live", "polite");
    const paintGet = () => {
      const cut = over(pages), size = sizeWords(estimateSizes(pages.map((p) => ({ size: p.blob?.size || 0, text: p.text, links: p.links }))).folder);
      get.textContent = "";
      get.append(el("div", "pw-get__row", folderButtons(pages, titleOf, opts, msg, { main: true, id: "pw-get" })),
        el("p", "pw-get__line", !cut ? t(isPro() ? "tool.downloadLine" : "tool.downloadLineFree", { size }) : saleOpen() ? t("gate.wholeLine", { days: APP.refundDays }) : t("gate.wholeSoon", { max: cut.max })));
    };
    let exports = null;
    const panels = () => { const n = exportPanel(pages, titleOf, opts, refresh, line); exports?.replaceWith(n); exports = n; paintGet(); };
    const refresh = () => { paint(viewer.mode); panels(); };
    repaint = () => { say("", "", panel.said); say("", "", line); panels(); };
    panels();
    book.append(el("div", "pw-bar", [el("div", "pw-bar__what", [heading, msg]), get]), holder, panel.box, linksPanel(pages, dropped), exports);
    book.hidden = false;
    paint();
    holder.focus?.({ preventScroll: true });
    book.scrollIntoView?.({ block: "start" });
  }

  input.addEventListener("change", () => { take(input.files?.[0]); input.value = ""; });
  tryBtn.addEventListener("click", trySample);
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("pw-drop--over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("pw-drop--over"));
  zone.addEventListener("drop", (e) => { e.preventDefault(); zone.classList.remove("pw-drop--over"); take(e.dataTransfer?.files?.[0]); });
  zone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  return {
    take, trySample, say: (text) => say(text, "done"),
    paintPlan: () => repaint(),
    hasBook: () => !book.hidden,
    toBook: () => book.scrollIntoView?.({ block: "start" }),
  };
}
