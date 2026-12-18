#!/usr/bin/env node
// P6.1 — static inventory of hostnames hard-coded in the FRONTEND source.
// Read-only; needs no database or network. Run from the frontend root:
//   node scripts/scan-image-hosts.mjs
// This covers ONLY URLs written in code. Image URLs that admins stored in the
// database (products, banners, brands, settings…) are NOT visible here — run
// backend/scripts/inventory-image-hosts.ts against the production database
// (read-only) and merge both lists into IMAGE_REMOTE_HOSTS.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["src", "public", "next.config.ts"];
const EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".css", ".md", ".html"]);
const SKIP = new Set(["node_modules", ".next", ".git"]);
const URL_RE = /https?:\/\/([a-z0-9.-]+\.[a-z]{2,}|localhost)(?::\d+)?/gi;
const hosts = new Map();

function walk(p) {
  let st;
  try { st = statSync(p); } catch { return; }
  if (st.isDirectory()) {
    for (const f of readdirSync(p)) if (!SKIP.has(f)) walk(join(p, f));
  } else if (EXT.has(extname(p))) {
    const text = readFileSync(p, "utf8");
    for (const m of text.matchAll(URL_RE)) {
      const h = m[1].toLowerCase();
      if (!hosts.has(h)) hosts.set(h, new Set());
      hosts.get(h).add(p);
    }
  }
}
ROOTS.forEach(walk);

const rows = [...hosts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
if (!rows.length) console.log("No hard-coded hosts found.");
for (const [h, files] of rows) console.log(`${h}\t(${files.size} file${files.size > 1 ? "s" : ""}, e.g. ${[...files][0]})`);
console.log("\nNOTE: includes non-image hosts (links, schema.org, docs). Review before adding to IMAGE_REMOTE_HOSTS.");
