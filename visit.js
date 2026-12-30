import config from "./app/config.js";
import { createCounter } from "./app/count.js";
const counter = createCounter(config, "landing");
counter.view();
document.addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="https://checkout.freemius.com/"]'); if (a && !a.closest("#try")) counter.checkout(); });
