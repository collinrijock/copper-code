// The fixed parts of the page, looked up once, and the live region that announces things.
import { $ } from "./util.js";

export const col = $("[data-col]"), tree = $("#scroll"), favkidsEl = $("#favkids"), main = $("#main");
export const rowHosts = [favkidsEl, tree];
export const onRows = (type, fn) => rowHosts.forEach((h) => h.addEventListener(type, fn));
export const field = $("#field");
export const palwrap = $("#palwrap"), palin = $("#palin");
export const hc = $("#hc");
export const ghost = $("#ghost"), dline = $("#dropline");
export const hud = $("#hud");
export const dock = $("#akdock");
export const announce = (t) => { $("#live").textContent = ""; requestAnimationFrame(() => ($("#live").textContent = t)); };
