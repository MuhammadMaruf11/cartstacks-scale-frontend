// Stand-in for hooks/useInlineProductSave.ts: the "server" is window.__server(kind, productId, variationId, payload) set by the test,
// and the "cache" is the page's own state, patched with the REAL replaceProductRow.
export function useInlineProductSave(kind, productId, variationId) {
  return {
    save: (p) => window.__server(kind, productId, variationId, p),
    applyProduct: (product) => window.__applyProduct(product),
  };
}
