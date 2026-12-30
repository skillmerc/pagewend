import { browserLicence } from "./licence.js";
import { useLicence, isPro } from "./gate.js";
import { mountTool } from "./tool.js";
import { renderLicence, useAccount } from "./licence-view.js";
import { browserAccount } from "./account.js";
import { t } from "./strings.js";

export function startDesk({ toolBox, proBox, config, counter = null, onPlan = () => {}, onFinish = () => {}, licence = browserLicence(), account, reader }) {
  useLicence(licence);
  if (account === undefined) account = config.accounts === true ? browserAccount(licence) : null;
  useAccount(account);
  let opener = null;
  let wasPro = licence.status().pro;
  const repaint = () => { wasPro = licence.status().pro; onPlan(); tool.paintPlan(); };
  globalThis.addEventListener?.("storage", () => { if (licence.status().pro === wasPro) return; repaint(); if (!proBox.hidden && !(wasPro && onPro())) showPro(); });

  function showPro(message = null, focusId = null, from = document.activeElement) {
    if (proBox.hidden) opener = from;
    document.getElementById("ended-notice")?.remove();
    toolBox.hidden = true; proBox.hidden = false;
    renderLicence(proBox, licence, { onChange: repaint, onBack: showTool, onCheckout, onPro, hasBook: tool.hasBook(), message: message && { kind: "info", ...message }, focusId });
    proBox.scrollIntoView?.({ block: "start" });
  }
  function showTool() {
    proBox.hidden = true; toolBox.hidden = false;
    if (tool.hasBook()) tool.toBook();
    if (opener?.isConnected && opener !== document.body && opener.offsetParent) opener.focus({ preventScroll: true });
  }
  function onPro() {
    if (!tool.hasBook()) return false;
    showTool(); tool.say(t("tool.proOn")); return true;
  }
  const onCheckout = (button) => { counter?.checkout(); setTimeout(() => showPro({ title: t("gate.opened.title"), body: t(tool.hasBook() ? "gate.opened.bodyBook" : "gate.opened.body") }, "licence-key", button)); };
  const showSignIn = () => showPro(null, account?.status() ? "acct-signout" : "acct-email");

  const tool = mountTool(toolBox, { isPro, onCheckout, onLoad: () => counter?.loaded(), onFinish: () => { counter?.finish(); onFinish(); }, reader });
  return { licence, account, tool, showPro, showSignIn, showTool, repaint };
}
