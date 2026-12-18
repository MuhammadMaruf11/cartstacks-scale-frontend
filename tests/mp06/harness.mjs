// Test harness for Mini Phase 06 (no browser, no node_modules in the sandbox). It runs the project's REAL source files
// (lib/productPurchase.ts, lib/variantSelection.ts, store/cart.store.ts, hooks/useProductCardPurchase.ts) and replaces ONLY the
// third-party packages / the network with minimal stand-ins:
//   react            -> a tiny synchronous hooks runtime (useState/useRef/useMemo/useCallback/useEffect)
//   zustand          -> a minimal store (create / persist pass-through)
//   @tanstack/react-query -> useQueryClient().fetchQuery calls globalThis.__fetchProduct
//   react-hot-toast  -> records toasts in globalThis.__toasts
//   @/services/productService -> getProductByIdClient calls globalThis.__fetchProduct
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(new URL("../../src", import.meta.url).pathname);
const data = (code) => "data:text/javascript," + encodeURIComponent(code);

const REACT = data(`
const R = () => globalThis.__R;
export function useState(init){ const r=R(); const i=r.i++; if(!(i in r.slots)) r.slots[i]=typeof init==='function'?init():init;
  return [r.slots[i], (v)=>{ r.slots[i]=typeof v==='function'?v(r.slots[i]):v; r.render(); }]; }
export function useRef(init){ const r=R(); const i=r.i++; if(!(i in r.slots)) r.slots[i]={current:init}; return r.slots[i]; }
export function useMemo(fn,deps){ const r=R(); const i=r.i++; const prev=r.slots[i];
  if(prev && deps && prev.deps && deps.length===prev.deps.length && deps.every((d,k)=>Object.is(d,prev.deps[k]))) return prev.value;
  const value=fn(); r.slots[i]={deps,value}; return value; }
export function useCallback(fn,deps){ return useMemo(()=>fn,deps); }
export function useEffect(fn,deps){ const r=R(); const i=r.i++; const prev=r.slots[i];
  if(prev && deps && prev.deps && deps.length===prev.deps.length && deps.every((d,k)=>Object.is(d,prev.deps[k]))) return;
  r.slots[i]={deps}; r.effects.push(fn); }
export default { useState, useRef, useMemo, useCallback, useEffect };
`);
const ZUSTAND = data(`
function build(init){ let state; const listeners=new Set();
  const set=(p)=>{ const next=typeof p==='function'?p(state):p; state={...state,...next}; };
  const get=()=>state; state=init(set,get);
  const hook=()=>state; hook.getState=get; hook.setState=set; return hook; }
export const create=(init)=> init ? build(init) : build;
`);
const ZMW = data(`export const persist=(fn)=>fn; export const createJSONStorage=()=>undefined;`);
const RQ = data(`export const useQueryClient=()=>({ fetchQuery: async ({queryKey, queryFn})=>{ globalThis.__fetches.push(queryKey); return queryFn(); } });`);
const TOAST = data(`const t={ success:(m)=>globalThis.__toasts.push({type:'success',m}), error:(m)=>globalThis.__toasts.push({type:'error',m}) }; export default t;`);
const PRODUCT_SERVICE = data(`export const getProductByIdClient = (id)=> globalThis.__fetchProduct(id);`);

const hooks = `
const STUBS = ${JSON.stringify({
  react: REACT, zustand: ZUSTAND, "zustand/middleware": ZMW, "@tanstack/react-query": RQ, "react-hot-toast": TOAST,
  "@/services/productService": PRODUCT_SERVICE,
  "@/types": data("export const ProductProps = undefined;"), // type-only import in the real file
})};
const SRC = ${JSON.stringify(pathToFileURL(SRC).href)};
export async function resolve(spec, ctx, next) {
  if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true };
  if (spec.startsWith('@/')) {
    const rel = spec.slice(2);
    return { url: SRC + '/' + rel + (/\\.(ts|tsx|js|mjs|json)$/.test(rel) ? '' : '.ts'), shortCircuit: true };
  }
  if (spec.startsWith('.') && !/\\.(ts|tsx|js|mjs|json)$/.test(spec)) {
    try { return await next(spec, ctx); } catch { return next(spec + '.ts', ctx); }
  }
  return next(spec, ctx);
}`;
register(data(hooks));

// ---- mini React runtime ----
export function renderHook(fn) {
  const R = (globalThis.__R = { slots: [], i: 0, effects: [], render: null });
  const result = { current: undefined };
  R.render = () => {
    globalThis.__R = R;
    R.i = 0;
    R.effects = [];
    result.current = fn();
    for (const e of R.effects) e();
  };
  R.render();
  return result;
}
export function resetEnv({ product } = {}) {
  globalThis.__toasts = [];
  globalThis.__fetches = [];
  globalThis.__fetchProduct = async () => ({ data: product });
}
