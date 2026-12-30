import { paintStrip, saleOpen } from "./gate.js";
import { startDesk } from "./desk.js";
import { endedNotice } from "./licence-view.js";
import { t } from "./strings.js";
import config from "./config.js";
import { createCounter } from "./count.js";

const counter = createCounter(config, "app");
counter.view();
const $ = (id) => document.getElementById(id);
const toolBox = $("tool"), pill = $("plan-pill");
const desk = startDesk({ toolBox, proBox: $("pro"), config, counter, onPlan: () => paintPlan(),
  onFinish: () => { import("./review-ask.js").then((m) => m.offerReview(toolBox, config), () => {}); } });
const { licence, account } = desk;

function paintPlan() {
  const st = licence.status();
  pill.textContent = st.label;
  pill.className = `sk-pill sk-pill--${st.pro ? "pro" : "free"}`; pill.dataset.painted = "1";
  paintStrip($("strip"), st.pro);
  if (account) { const who = account.status(); const b = $("open-signin"); b.hidden = false; b.textContent = t(who ? "acct.openSigned" : "acct.open"); }
}

paintPlan();
$("open-pro").textContent = t(saleOpen() ? "licView.open" : "licView.openSoon");
$("open-pro").addEventListener("click", () => desk.showPro());
if (account) $("open-signin").addEventListener("click", desk.showSignIn);
if (location.hash === "#pro") { history.replaceState(null, "", location.pathname + location.search); desk.showPro(null, "licence-key"); }
if (account && location.hash === "#signin") { history.replaceState(null, "", location.pathname + location.search); desk.showSignIn(); }
function showEnded() { const n = endedNotice(licence, { onOpen: () => desk.showPro() }); if (!n) return; const parts = [...n.childNodes]; n.replaceChildren(); toolBox.before(n); setTimeout(() => n.append(...parts), 100); }
const afterCheck = () => { desk.repaint(); showEnded(); };
licence.validate().then(afterCheck, afterCheck);
