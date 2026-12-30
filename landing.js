export const LANDING_STYLES = ["app/app.css", "app/viewer.css"];
const load = () => Promise.all([import("./app/desk.js"), import("./app/config.js"), import("./app/count.js")])
  .then(([d, c, n]) => ({ startDesk: d.startDesk, config: c.default, createCounter: n.createCounter }));

export function wireTry(doc = document, parts = load) {
  const $ = (id) => doc.getElementById(id), button = $("lp-try"), file = $("lp-file"), host = $("lp-tool"), stage = $("try");
  if (!button || !host || !stage) return null;
  let desk = null, opening = null;
  function style(href) {
    if (doc.querySelector(`link[href="${href}"]`)) return null;
    const l = doc.createElement("link"); l.rel = "stylesheet"; l.href = href;
    return new Promise((go) => { l.onload = l.onerror = go; doc.head.append(l); });
  }
  const open = () => opening ||= (async () => {
    const [{ startDesk, config, createCounter }] = await Promise.all([parts(), ...LANDING_STYLES.map(style)]);
    const counter = createCounter(config, "app"); counter.view();
    desk = startDesk({ toolBox: host, proBox: $("lp-pro"), config, counter });
    stage.classList.add("lp-stage--live");
    stage.closest?.(".lp-open")?.classList.add("lp-open--live");
    desk.licence.validate().then(desk.repaint, desk.repaint);
    return desk;
  })();
  async function run(work) {
    button.disabled = true;
    try { const d = await open(); stage.scrollIntoView?.({ block: "start" }); await work(d.tool); }
    catch { opening = null; button.disabled = false; doc.defaultView?.location.assign("app/"); }
  }
  button.addEventListener("click", () => run((tool) => tool.trySample()));
  file?.addEventListener("change", () => { const f = file.files?.[0]; if (f) run((tool) => tool.take(f)); file.value = ""; });
  const isFile = (e) => Array.from(e.dataTransfer?.types || []).includes("Files");
  doc.addEventListener?.("dragover", (e) => { if (isFile(e)) { e.preventDefault(); stage.classList.add("lp-stage--over"); } });
  doc.addEventListener?.("dragleave", (e) => { if (!e.relatedTarget) stage.classList.remove("lp-stage--over"); });
  doc.addEventListener?.("drop", (e) => {
    if (!isFile(e) || e.defaultPrevented) return;
    e.preventDefault(); stage.classList.remove("lp-stage--over");
    const f = e.dataTransfer.files?.[0]; if (f) run((tool) => tool.take(f));
  });
  return run;
}

if (typeof document !== "undefined") wireTry();
