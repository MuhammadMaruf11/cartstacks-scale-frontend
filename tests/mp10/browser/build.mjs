// Builds the MP10 browser harness: esbuild bundle of the project's REAL InlineNumberEditor + useInlineEditor + lib/inlineProductEdit,
// Tailwind compiled from the project's theme + the class tokens in those files. Only the network/cache glue is a stand-in.
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveTool } from "../../mp08/browser/build.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const SEARCH = [path.join(ROOT, "node_modules"), "/opt/npm-tools/node_modules"];
export { resolveTool };
export const have = () => ["esbuild", "react", "react-dom/client", "react-icons/hi2", "tailwindcss", "playwright"].every((n) => resolveTool(n));
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");

export async function build() {
  const esbuild = await import(pathToFileURL(resolveTool("esbuild")).href);
  const E = esbuild.default ?? esbuild;
  const plugin = {
    name: "mp10-stubs",
    setup(b) {
      // the only stand-in: network + react-query cache glue -> the page's fake server (window.__server) and fake cache
      b.onResolve({ filter: /^@\/hooks\/useInlineProductSave$/ }, () => ({ path: path.join(HERE, "stub-save.jsx") }));
      b.onResolve({ filter: /\.css$/ }, () => ({ path: "empty", namespace: "mp10-empty" }));
      b.onLoad({ filter: /.*/, namespace: "mp10-empty" }, () => ({ contents: "", loader: "js" }));
      b.onResolve({ filter: /^@\// }, (a) => {
        const base = path.join(ROOT, "src", a.path.slice(2));
        for (const ext of ["", ".ts", ".tsx", "/index.tsx", "/index.ts"]) { try { if (statSync(base + ext).isFile()) return { path: base + ext }; } catch {} }
        return { errors: [{ text: `unresolved ${a.path}` }] };
      });
    },
  };
  const out = await E.build({
    entryPoints: [path.join(HERE, "entry.jsx")], bundle: true, write: false, format: "iife", jsx: "automatic", platform: "browser",
    nodePaths: SEARCH.filter((d) => { try { statSync(d); return true; } catch { return false; } }),
    define: { "process.env.NODE_ENV": '"development"' }, plugins: [plugin], logLevel: "silent", loader: { ".ts": "ts", ".tsx": "tsx" },
  });
  const tw0 = await import(pathToFileURL(resolveTool("tailwindcss")).href);
  const tw = tw0.compile ? tw0 : tw0.default;
  const globals = read("src/app/globals.css");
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
  for (const f of ["src/app/admin/products/_components/ProductsComp/InlineNumberEditor.tsx", "tests/mp10/browser/entry.jsx"]) {
    for (const t of read(f).split(/[\s"'`]+/)) if (t) { cand.add(t); cand.add(t.replace(/^[{(]+|[})>,;]+$/g, "")); }
  }
  const css = compiler.build([...cand]);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}\nbody{margin:0;font-family:sans-serif}</style></head><body><div id="root"></div><script src="/app.js"></script></body></html>`;
  return { js: out.outputFiles[0].text, html };
}
