// Stand-ins used ONLY by the MP13 browser harness (antd / icons / toasts / network). The uploader components themselves are the REAL source.
import { createElement as h } from "react";
export const Button = ({ children, icon, loading, danger, size, onClick, disabled, ...p }) =>
  h("button", { type: "button", disabled: disabled || loading, onClick, "data-loading": loading ? "1" : undefined, ...p }, icon, children);
export const Input = ({ value, onChange, disabled, placeholder, className, ...p }) =>
  h("input", { value, onChange, disabled, placeholder, className, ...p });
export const Progress = ({ percent }) => h("div", { role: "progressbar", "aria-valuenow": percent }, `${percent}%`);
export const Modal = ({ open, title, children, footer }) => (open ? h("div", { role: "dialog" }, h("h3", null, title), children, footer) : null);
export const Alert = ({ title }) => h("div", { role: "status" }, title);
export const Icon = () => h("span", { "aria-hidden": "true" });
export const toasts = (window.__toasts = []);
export const notify = {
  success: (m) => toasts.push(["success", m]), error: (m) => toasts.push(["error", m]),
  warning: (m) => toasts.push(["warning", m]), info: (m) => toasts.push(["info", m]),
};
const svg = (n) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><text y='20'>${n}</text></svg>`);
export const calls = (window.__uploads = []);
export async function uploadMedia(file, folder, onProgress) {
  calls.push({ name: file.name, folder, size: file.size });
  for (const p of [10, 55, 100]) { onProgress?.(p); await new Promise((r) => setTimeout(r, window.__delay ?? 120)); }
  if (file.name.includes("fail")) { const e = new Error("x"); e.response = { status: 500, data: { message: "Server exploded" } }; throw e; }
  return { data: { secureUrl: svg(file.name) } };
}
export const mediaService = { upload: uploadMedia };
export const formatBytes = (n) => `${n} B`;
