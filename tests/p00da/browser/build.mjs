// Builds the D1 browser harness: esbuild bundle (real ImageUploadField) + Tailwind CSS compiled from the project's real theme tokens
// and the real class names of ImageUploadField.tsx, so the layout measured in Chromium is the layout the class list produces.
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveTool } from "../../mp08/browser/build.mjs";
export { resolveTool };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const STUBS = path.join(ROOT, "tests/mp13/browser/stubs.jsx");
export const have = () => ["esbuild", "react", "react-dom/client", "tailwindcss", "playwright"].every((n) => resolveTool(n));

export async function build() {
  const esbuild = await import(pathToFileURL(resolveTool("esbuild")).href);
  const E = esbuild.default ?? esbuild;
  const ns = (name, contents) => ({ contents, loader: "js", resolveDir: HERE, name });
  const plugin = {
    name: "p00da",
    setup(b) {
      // PHASE 02: ImageUploadField now offers "Choose from Media Center" for users with media.view. The harness stubs the
      // permission hook (NO permissions by default → the button is hidden, so every existing assertion is unchanged;
      // a test can opt in with window.__perms = ["media.view"]) and the picker modal itself.
      b.onResolve({ filter: /^@\/hooks\/usePermissions$/ }, () => ({ path: "perm", namespace: "p02stub" }));
      b.onResolve({ filter: /^\.\/MediaPickerModal$/ }, () => ({ path: "picker", namespace: "p02stub" }));
      b.onLoad({ filter: /^perm$/, namespace: "p02stub" }, () => ({ contents: `export const usePermissions = () => ({ hasPermission: (k) => !!(window.__perms && window.__perms.includes(k)) });`, loader: "js" }));
      b.onLoad({ filter: /^picker$/, namespace: "p02stub" }, () => ({ contents: `import { createElement as h } from "react"; export default function MediaPickerModal({ open, onSelect }) { return open ? h("div", { role: "dialog", "aria-label": "media picker" }, h("button", { type: "button", onClick: () => onSelect("https://picked.example/library.jpg", {}) }, "pick-first")) : null; }`, loader: "js", resolveDir: "." }));
      b.onResolve({ filter: /^antd$/ }, () => ({ path: "antd", namespace: "antd" }));
      b.onResolve({ filter: /^@ant-design\/icons$/ }, () => ({ path: "icons", namespace: "icons" }));
      b.onResolve({ filter: /^@\/lib\/notify$/ }, () => ({ path: "notify", namespace: "notify" }));
      b.onResolve({ filter: /^react-hot-toast$/ }, () => ({ path: "toast", namespace: "toast" }));
      b.onResolve({ filter: /^@\/services\/mediaService$/ }, () => ({ path: "ms", namespace: "ms" }));
      b.onResolve({ filter: /^@\// }, (a) => {
        const p = path.join(ROOT, "src", a.path.slice(2));
        for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) { try { if (statSync(p + ext).isFile()) return { path: p + ext }; } catch {} }
        return { errors: [{ text: `unresolved ${a.path}` }] };
      });
      const S = JSON.stringify(STUBS);
      b.onLoad({ filter: /.*/, namespace: "antd" }, () => ({ contents: `export { Button, Input, Progress } from ${S}; export const Upload = {};`, loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "icons" }, () => ({ contents: `import {Icon} from ${S}; ` + ["CheckCircleFilled", "CloseCircleFilled", "DeleteOutlined", "ReloadOutlined", "SwapOutlined","PictureOutlined", "InboxOutlined", "InfoCircleOutlined"].map((n) => `export const ${n}=Icon;`).join(""), loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "notify" }, () => ({ contents: `export { notify } from ${S};`, loader: "js", resolveDir: HERE }));
      b.onLoad({ filter: /.*/, namespace: "toast" }, () => ({ contents: "export default {};", loader: "js" }));
      b.onLoad({ filter: /.*/, namespace: "ms" }, () => ({ contents: `export { mediaService } from ${S};`, loader: "js", resolveDir: HERE }));
    },
  };
  const r = await E.build({
    entryPoints: [path.join(HERE, "entry.jsx")], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic",
    nodePaths: ["/opt/npm-tools/node_modules", path.join(ROOT, "node_modules")], plugins: [plugin], logLevel: "silent",
    define: { "process.env.NODE_ENV": '"development"' },
  });
  const js = r.outputFiles[0].text;

  const tw0 = await import(pathToFileURL(resolveTool("tailwindcss")).href);
  const tw = tw0.compile ? tw0 : tw0.default;
  const globals = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
  const theme = globals.match(/@theme\s*\{[\s\S]*?\n\}/)[0];
  const twDir = path.dirname(resolveTool("tailwindcss/package.json"));
  const compiler = await tw.compile(`@import "tailwindcss";\n${theme}`, {
    base: HERE,
    loadStylesheet: async (id, base) => {
      const file = id === "tailwindcss" ? path.join(twDir, "index.css") : id.startsWith("tailwindcss/") ? path.join(twDir, id.slice("tailwindcss/".length)) : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: readFileSync(file, "utf8") };
    },
  });
  const cand = new Set();
  for (const f of [path.join(ROOT, "src/components/ui/image-uploader/ImageUploadField.tsx"), path.join(HERE, "entry.jsx")])
    for (const t of readFileSync(f, "utf8").split(/[\s"'`{}()<>;,=]+/)) if (t) cand.add(t);
  const css = compiler.build([...cand]);
  return { js, css };
}
