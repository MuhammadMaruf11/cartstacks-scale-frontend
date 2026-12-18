// Shared helpers for SOURCE-CONTRACT tests. They make assertions independent of how Prettier/ESLint happen to lay the code out
// (line breaks, indentation, trailing commas) WITHOUT weakening what is asserted.
import { readFileSync } from "node:fs";

/** Reads a project file relative to the frontend root. */
export const readSrc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

/**
 * Layout-independent form of a source file: whitespace runs -> one space, trailing commas before a closer removed, and no
 * padding just inside ( ) and [ ]. So
 *   singleExport(\n  id,\n  no,\n  "PRINT",\n)   ->   singleExport(id, no, "PRINT")
 */
export const norm = (s) =>
  s.replace(/\s+/g, " ").replace(/\s+\.(?=[A-Za-z_$])/g, ".").replace(/,\s*([)\]}])/g, "$1").replace(/([(\[])\s+/g, "$1").replace(/\s+([)\]])/g, "$1");

/** The balanced-paren argument lists of every call `name(...)` in `src`, split on top-level commas (strings/templates aware). */
export function callArgs(src, name) {
  const out = [];
  const re = new RegExp(`(?<![\\w$.])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\(`, "g");
  let m;
  while ((m = re.exec(src))) {
    let i = re.lastIndex, depth = 1, cur = "", quote = null;
    const args = [];
    for (; i < src.length && depth > 0; i++) {
      const c = src[i];
      if (quote) { cur += c; if (c === "\\") { cur += src[++i] ?? ""; } else if (c === quote) quote = null; continue; }
      if (c === '"' || c === "'" || c === "`") { quote = c; cur += c; continue; }
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) { depth--; if (depth === 0) break; }
      if (c === "," && depth === 1) { args.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim()) args.push(cur.trim());
    out.push(args);
  }
  return out;
}

/**
 * Removes comments so a comment can neither satisfy nor break an assertion. Line-anchored on purpose (a tokenizer would trip over
 * apostrophes in JSX text): full-line `//` comments, trailing ` // ...` comments, JSX brace-wrapped block comments and block comments that
 * start a line. A block-comment opener that merely appears INSIDE a line comment (e.g. a path ending in slash-star) is harmless.
 */
export const stripComments = (s) =>
  s
    .replace(/^[ \t]*\/\/.*$/gm, "")
    .replace(/\{[ \t\r\n]*\/\*[\s\S]*?\*\/[ \t\r\n]*\}/g, "")
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
    .replace(/[ \t]\/\/[ \t].*$/gm, "");
