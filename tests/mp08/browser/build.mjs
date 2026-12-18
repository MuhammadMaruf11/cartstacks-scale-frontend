// Builds the browser harness (esbuild bundle + Tailwind CSS compiled from the project's real class names + theme tokens).
// Tooling is looked up in ./node_modules first, then /opt/npm-tools (the sandbox's global tools). Returns null if unavailable.
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const SEARCH = [path.join(ROOT, "node_modules"), "/opt/npm-tools/node_modules", "/opt/node22/lib/node_modules"];

export function resolveTool(name) {
  for (const dir of SEARCH) {
    try {
      return createRequire(path.join(dir, "_.js")).resolve(name);
    } catch {}
  }
  return null;
}
export const have = () => ["esbuild", "react", "react-dom/client", "react-icons/bs", "tailwindcss", "playwright"].every((n) => resolveTool(n));

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    statSync(p).isDirectory() ? walk(p, out) : /\.(tsx?|jsx|mjs)$/.test(f) && out.push(p);
  }
  return out;
}

export async function build() {
  const esbuild = (await import(pathToFileURL(resolveTool("esbuild")).href)).default ?? (await import(pathToFileURL(resolveTool("esbuild")).href));
  const stubNav = path.join(HERE, "stubs-next-navigation.jsx");
  const stubMisc = path.join(HERE, "stubs-misc.jsx");
  const nodePaths = SEARCH.filter((d) => { try { statSync(d); return true; } catch { return false; } });

  const plugin = {
    name: "mp08-stubs",
    setup(b) {
      b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: stubNav }));
      b.onResolve({ filter: /^next\/link$/ }, () => ({ path: stubNav, namespace: "link" }));
      b.onLoad({ filter: /.*/, namespace: "link" }, () => ({ contents: `export { Link as default } from ${JSON.stringify(stubNav)};`, resolveDir: HERE, loader: "js" }));
      b.onResolve({ filter: /^antd$/ }, () => ({ path: stubMisc }));
      b.onResolve({ filter: /^@\/components\/common\/ProductsCard$/ }, () => ({ path: stubMisc, namespace: "card" }));
      b.onLoad({ filter: /.*/, namespace: "card" }, () => ({ contents: `export { default } from ${JSON.stringify(stubMisc)};`, resolveDir: HERE, loader: "js" }));
      b.onResolve({ filter: /^@\// }, (a) => {
        const base = path.join(ROOT, "src", a.path.slice(2));
        for (const ext of ["", ".ts", ".tsx", "/index.tsx", "/index.ts"]) {
          try { if (statSync(base + ext).isFile()) return { path: base + ext }; } catch {}
        }
        return { errors: [{ text: `unresolved ${a.path}` }] };
      });
    },
  };
  const out = await esbuild.build({
    entryPoints: [path.join(HERE, "entry.jsx")],
    bundle: true, write: false, format: "iife", jsx: "automatic", platform: "browser", nodePaths,
    define: { "process.env.NODE_ENV": '"development"' }, plugins: [plugin], logLevel: "silent",
  });
  const js = out.outputFiles[0].text;

  // Tailwind: compile with the project's real theme tokens and ONLY the classes the code under test uses.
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
  const files = [
    path.join(ROOT, "src/components/shop/ProductFilters.tsx"),
    path.join(ROOT, "src/components/shop/LoadError.tsx"),
    path.join(ROOT, "src/app/(pages)/categories/_components/index.tsx"),
  ];
  const cand = new Set();
  for (const f of files) for (const t of readFileSync(f, "utf8").split(/[\s"'`{}()<>;,=]+/)) if (t) cand.add(t);
  const css = compiler.build([...cand]);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body class="bg-background text-foreground"><div id="root"></div><script src="/app.js"></script></body></html>`;
  return { js, html };
}
