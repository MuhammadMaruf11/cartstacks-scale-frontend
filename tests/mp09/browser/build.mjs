// Builds the MP09 browser harness: esbuild bundle of the project's REAL MobileBottomNav / useHideOnScroll / scrollVisibility /
// ProductsCard / ProductTile / ShopCard / loading skeletons, plus Tailwind CSS compiled from the project's own classes + theme
// tokens + the real :root block from globals.css. Tooling is resolved like tests/mp08 (./node_modules, then /opt/npm-tools).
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
const classStrings = (t) => [...t.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].map((m) => m[1] ?? m[2]);

// Class strings pulled from the real source so the harness measures what the app really ships.
export const BANNER_FILES = [
  ["hero-slider", "src/components/Home/HeorSlider/index.tsx"],
  ["campaign-banner", "src/components/Home/CampaignBanner/index.tsx"],
  ["collection-banner", "src/components/Home/HomeCollection.tsx"],
  ["campaign-page", "src/app/(pages)/campaign/page.tsx"],
  ["category-header", "src/app/(pages)/categories/[slug]/page.tsx"],
  ["shop-page", "src/app/(pages)/shops/[slug]/page.tsx"],
  ["shop-card-cover", "src/components/shop/ShopCard.tsx"],
  ["shop-showcase-cover", "src/components/Home/HomeShopShowcase.tsx"],
  ["community-cover", "src/components/Home/HomeCommunity.tsx"],
  ["popup-image", "src/components/common/PublicPopupModal/index.tsx"],
  ["about-hero", "src/app/(pages)/about/_components/HeroBannerSection.tsx"],
];
export function extractClasses() {
  const one = (file, test, what) => {
    const hit = classStrings(read(file)).find(test);
    if (!hit) throw new Error(`harness: could not find ${what} in ${file}`);
    return hit;
  };
  return {
    spacer: one("src/components/common/StorefrontShell.tsx", (c) => c.includes("md:hidden") && c.includes("calc(3.5rem"), "spacer"),
    stickyBar: one("src/app/(pages)/products/[slug]/_components/ProductRight.tsx", (c) => c.includes("bottom-(--mobile-nav-height)"), "sticky bar"),
    cookiePill: one("src/components/common/CookieConsentBanner/index.tsx", (c) => c.includes("--mobile-nav-height"), "cookie pill"),
    categoryOverlay: {
      box: one("src/app/(pages)/categories/[slug]/page.tsx", (c) => c.includes("relative z-10 text-white"), "category overlay"),
      h1: one("src/app/(pages)/categories/[slug]/page.tsx", (c) => c.includes("font-bold") && c.includes("md:text-4xl"), "category h1"),
      p: one("src/app/(pages)/categories/[slug]/page.tsx", (c) => c.includes("line-clamp-1") && c.includes("text-gray-200"), "category description"),
    },
    banners: BANNER_FILES.map(([name, file]) => ({ name, file, cls: classStrings(read(file)).find((c) => c.split(/\s+/).includes("aspect-video")) })),
  };
}

export async function build() {
  const esbuild = await import(pathToFileURL(resolveTool("esbuild")).href);
  const E = esbuild.default ?? esbuild;
  const S = (f) => path.join(HERE, f);
  const stub = (name) => ({ path: S("stubs.jsx"), namespace: `stub-${name}` });
  const plugin = {
    name: "mp09-stubs",
    setup(b) {
      const map = {
        "next/link": "Link", "next/navigation": null, "next/image": "Image", "js-cookie": "Cookies",
        "@/store/cart.store": null, "@/store/cartDrawer.store": null,
        "@/components/ui/QuickViewModal": "QuickViewModal", "@/components/ui/WishlistButton": "WishlistButton",
        "@/hooks/useProductCardPurchase": null,
        "@/lib/productEventTracker": null,
      };
      const reexport = {
        "next/link": 'export { Link as default } from "STUB";',
        "next/navigation": 'export { usePathname } from "STUB";',
        "next/image": 'export { Image as default } from "STUB";',
        "js-cookie": 'export { Cookies as default } from "STUB";',
        "@/store/cart.store": 'export { useCartStore } from "STUB";',
        "@/store/cartDrawer.store": 'export { useCartDrawerStore } from "STUB";',
        "@/components/ui/QuickViewModal": 'export { QuickViewModal as default } from "STUB";',
        "@/components/ui/WishlistButton": 'export { WishlistButton as default } from "STUB";',
        "@/hooks/useProductCardPurchase": 'export { useProductCardPurchase } from "STUB";',
        "@/lib/productEventTracker": 'export { trackProductClick, trackProductAddToCart } from "STUB";',
        "./BuyText": 'export { BuyText as default } from "STUB";',
        "./HomeIcon": 'export { HomeIcon as default } from "STUB";',
      };
      for (const id of Object.keys(reexport)) {
        const esc = id.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
        b.onResolve({ filter: new RegExp(`^${esc}$`) }, (a) => (id.startsWith("./") && !/ProductsCard|Home[\\/]/.test(a.resolveDir) ? undefined : { path: id, namespace: "mp09-stub" }));
      }
      b.onLoad({ filter: /.*/, namespace: "mp09-stub" }, (a) => ({ contents: reexport[a.path].replace("STUB", S("stubs.jsx").replace(/\\/g, "/")), resolveDir: HERE, loader: "js" }));
      b.onResolve({ filter: /\.css$/ }, () => ({ path: "empty-css", namespace: "mp09-empty" }));
      b.onLoad({ filter: /.*/, namespace: "mp09-empty" }, () => ({ contents: "", loader: "js" }));
      b.onResolve({ filter: /^@\// }, (a) => {
        const base = path.join(ROOT, "src", a.path.slice(2));
        for (const ext of ["", ".ts", ".tsx", "/index.tsx", "/index.ts"]) {
          try { if (statSync(base + ext).isFile()) return { path: base + ext }; } catch {}
        }
        return { errors: [{ text: `unresolved ${a.path}` }] };
      });
    },
  };
  const classes = extractClasses();
  const out = await E.build({
    entryPoints: [S("entry.jsx")], bundle: true, write: false, format: "iife", jsx: "automatic", platform: "browser",
    nodePaths: SEARCH.filter((d) => { try { statSync(d); return true; } catch { return false; } }),
    define: { "process.env.NODE_ENV": '"development"', __MP09_CLASSES__: JSON.stringify(classes) }, plugins: [plugin], logLevel: "silent",
    loader: { ".ts": "ts", ".tsx": "tsx" },
  });
  const js = out.outputFiles[0].text;

  // Tailwind compiled from the project's real theme + the class tokens used by the code under test
  const tw0 = await import(pathToFileURL(resolveTool("tailwindcss")).href);
  const tw = tw0.compile ? tw0 : tw0.default;
  const globals = read("src/app/globals.css");
  const theme = globals.match(/@theme\s*\{[\s\S]*?\n\}/)[0];
  const rootBlock = globals.slice(globals.indexOf("/* Mini Phase 09")); // the real :root geometry block
  const twDir = path.dirname(resolveTool("tailwindcss/package.json"));
  const compiler = await tw.compile(`@import "tailwindcss";\n${theme}`, {
    base: HERE,
    loadStylesheet: async (id, base) => {
      const file = id === "tailwindcss" ? path.join(twDir, "index.css") : id.startsWith("tailwindcss/") ? path.join(twDir, id.slice("tailwindcss/".length)) : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: readFileSync(file, "utf8") };
    },
  });
  const files = [
    "src/components/common/MobileBottomNav/index.tsx", "src/components/common/ProductsCard/index.tsx", "src/components/Home/ProductTile.tsx",
    "src/components/shop/ShopCard.tsx", "src/app/(pages)/products/loading.tsx", "src/app/(pages)/categories/loading.tsx",
    "src/app/(pages)/categories/[slug]/loading.tsx", "tests/mp09/browser/entry.jsx",
  ];
  const cand = new Set();
  const add = (text) => { for (const t of text.split(/[\s"'`]+/)) if (t) { cand.add(t); cand.add(t.replace(/^[{(]+|[})>,;]+$/g, "")); } };
  files.forEach((f) => add(read(f)));
  add(classes.spacer + " " + classes.stickyBar + " " + classes.cookiePill + " " + Object.values(classes.categoryOverlay).join(" ") + " " + classes.banners.map((b) => b.cls ?? "").join(" "));
  const css = compiler.build([...cand]);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}\n${rootBlock}\nbody{margin:0}</style></head><body class="bg-background text-foreground"><div id="root"></div><script src="/app.js"></script></body></html>`;
  return { js, html, css, classes };
}
