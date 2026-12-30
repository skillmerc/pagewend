import { getProUrl, proPrice } from "./gate.js";
import { t } from "./strings.js";

export function getProLink({ cls = "sk-btn sk-btn--primary", label = t("gate.getPro", { price: proPrice() }), onCheckout } = {}) {
  const a = document.createElement("a");
  a.className = cls; a.textContent = label; a.href = getProUrl(); a.target = "_blank"; a.rel = "noopener"; a.title = t("gate.getProHint");
  a.addEventListener("click", () => onCheckout?.(a));
  return a;
}

export function proNote(line, words, onCheckout) {
  line.textContent = "";
  const what = document.createElement("span"); what.textContent = words;
  line.append(what, getProLink({ cls: "sk-btn sk-btn--sm", onCheckout }));
  line.scrollIntoView?.({ block: "nearest" });
}
