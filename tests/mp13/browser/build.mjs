import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveTool } from "../../mp08/browser/build.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
export { resolveTool };
export const have = () => ["esbuild", "react", "react-dom/client", "playwright"].every((n) => resolveTool(n));
export async function build() {
  const esbuild = await import(pathToFileURL(resolveTool("esbuild")).href);
  const E = esbuild.default ?? esbuild;
  const S = path.join(HERE, "stubs.jsx");
  const plugin = {
    name: "mp13",
    setup(b) {
      // PHASE 02: ImageUploadField now offers "Choose from Media Center" for users with media.view. The harness stubs the
      // permission hook (NO permissions by default → the button is hidden, so every existing assertion is unchanged;
      // a test can opt in with window.__perms = ["media.view"]) and the picker modal itself.
      b.onResolve({ filter: /^@\/hooks\/usePermissions$/ }, () => ({ path: "perm", namespace: "p02stub" }));
      b.onResolve({ filter: /^\.\/MediaPickerModal$/ }, () => ({ path: "picker", namespace: "p02stub" }));
      b.onLoad({ filter: /^perm$/, namespace: "p02stub" }, () => ({ contents: `export const usePermissions = () => ({ hasPermission: (k) => !!(window.__perms && window.__perms.includes(k)) });`, loader: "js" }));
      b.onLoad({ filter: /^picker$/, namespace: "p02stub" }, () => ({ contents: `import { createElement as h } from "react"; export default function MediaPickerModal({ open, onSelect }) { return open ? h("div", { role: "dialog", "aria-label": "media picker" }, h("button", { type: "button", onClick: () => onSelect("https://picked.example/library.jpg", {}) }, "pick-first")) : null; }`, loader: "js", resolveDir: "." }));
      b.onResolve({ filter: /^antd$/ }, () => ({ path: S, namespace: "antd" }));
      b.onResolve({ filter: /^@ant-design\/icons$/ }, () => ({ path: "icons", namespace: "icons" }));
      b.onResolve({ filter: /^@\/lib\/notify$/ }, () => ({ path: "notify", namespace: "notify" }));
      b.onResolve({ filter: /^@\/services\/mediaService$/ }, () => ({ path: "ms", namespace: "ms" }));
      b.onResolve({ filter: /^\.\/MediaAssetDrawer$/ }, () => ({ path: "fb", namespace: "fb" }));
      b.onResolve({ filter: /^react-hot-toast$/ }, () => ({ path: "toast", namespace: "toast" }));
      b.onResolve({ filter: /^@\// }, (a) => {
        const p = path.join(ROOT, "src", a.path.slice(2));
        for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) { try { if (statSync(p + ext).isFile()) return { path: p + ext }; } catch {} }
        return { path: p + ".ts" };
      });
      b.onLoad({ filter: /.*/, namespace: "antd" }, () => ({ contents: `export { Button, Input, Progress, Modal, Alert } from ${JSON.stringify(S)}; export const Upload = {};`, loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "icons" }, () => ({ contents: `import {Icon} from ${JSON.stringify(S)}; const P=new Proxy({}, {get:(_,k)=>k==="__esModule"?false:Icon}); export default P; ` + ["CheckCircleFilled","CloseCircleFilled","DeleteOutlined","ReloadOutlined","SwapOutlined","PictureOutlined","InfoCircleOutlined","InboxOutlined","ArrowLeftOutlined","ArrowRightOutlined","ClockCircleOutlined"].map((n)=>`export const ${n}=Icon;`).join(""), loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "notify" }, () => ({ contents: `export { notify } from ${JSON.stringify(S)};`, loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "ms" }, () => ({ contents: `export { mediaService, uploadMedia } from ${JSON.stringify(S)};`, loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "fb" }, () => ({ contents: `export { formatBytes } from ${JSON.stringify(S)};`, loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "toast" }, () => ({ contents: `export default {};`, loader: "js" }));
    },
  };
  const r = await E.build({
    entryPoints: [path.join(HERE, "entry.jsx")], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic",
    nodePaths: ["/opt/npm-tools/node_modules", path.join(ROOT, "node_modules")], plugins: [plugin], logLevel: "silent",
    define: { "process.env.NODE_ENV": '"development"' },
  });
  return r.outputFiles[0].text;
}
