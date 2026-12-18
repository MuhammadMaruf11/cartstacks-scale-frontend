// Test-only: resolves the "@/..." alias to src/ (adding .ts) and stubs the one config module the tracker imports.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(fileURLToPath(new URL("../../src", import.meta.url)));
const STUB = "data:text/javascript," + encodeURIComponent('export default { publicBaseUrl: "https://api.test" };');

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "@/config/site.config") return { url: STUB, shortCircuit: true };
  if (specifier.startsWith("@/")) {
    const base = path.join(SRC, specifier.slice(2));
    for (const f of [`${base}.ts`, path.join(base, "index.ts")]) if (existsSync(f)) return nextResolve(pathToFileURL(f).href, context);
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.(m?js|cjs|ts|json)$/.test(specifier) && context.parentURL) {
    const file = fileURLToPath(new URL(specifier, context.parentURL));
    if (existsSync(`${file}.ts`)) return nextResolve(pathToFileURL(`${file}.ts`).href, context);
  }
  return nextResolve(specifier, context);
}
