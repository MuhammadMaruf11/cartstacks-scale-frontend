// Product CSV import / export permission model for the admin UI. PURE (no React) so it can be unit-tested.
// This only decides what is SHOWN; the backend enforces products.import / products.export (+ products.view) on every
// route, and products.create / products.update / flag permissions per imported row. Nothing here names a role.
export interface ProductImportAccess {
  canImport: boolean;
  /** exporting needs products.export AND products.view (an export shows what the list shows) */
  canExport: boolean;
  /** the field guide is open to anybody who may import or export */
  canSeeGuide: boolean;
}

export function deriveProductImportAccess(has: (key: string) => boolean): ProductImportAccess {
  const canImport = has("products.import");
  const canExport = has("products.export") && has("products.view");
  return { canImport, canExport, canSeeGuide: canImport || has("products.export") };
}
