import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluatePriceEdit, priceAfterRegularEdit } from "./priceEdit.ts";

test("price edit validates whole values and recalculates flat or zero discount", () => {
  assert.deepEqual(evaluatePriceEdit("1000", "800"), { valid: true, regular: 1000, final: 800, discount: 200, discountType: "FLAT" });
  assert.deepEqual(evaluatePriceEdit("800", "800"), { valid: true, regular: 800, final: 800, discount: 0, discountType: "NONE" });
  for (const [regular, final] of [["-1", "0"], ["100", "101"], ["1.5", "1"], ["NaN", "1"], ["", "0"], ["9007199254740992", "1"]]) assert.deepEqual(evaluatePriceEdit(regular, final), { valid: false });
});

test("changing regular price keeps an existing final discount but follows regular price when there was no discount", () => {
  assert.deepEqual(priceAfterRegularEdit("1000", "1000", "1200"), ["1200", "1200"]);
  assert.deepEqual(priceAfterRegularEdit("1000", "800", "1200"), ["1200", "800"]);
});

test("Product List mounts the authorized price modal and refreshes the matching row after save", () => {
  const table = readFileSync(new URL("../app/admin/products/_components/ProductsComp/ProductTable.tsx", import.meta.url), "utf8");
  const modal = readFileSync(new URL("../app/admin/products/_components/ProductsComp/PriceEditModal.tsx", import.meta.url), "utf8");
  assert.match(table, /canEditPrice = canInlineEdit\("price", hasAllPermissions\)/);
  const priceCell = table.slice(table.indexOf("function PriceCell("), table.indexOf("function StockCell("));
  assert.match(priceCell, /if \(!canEdit \|\| vs\.length === 0\) return summary/);
  assert.match(priceCell, /<PriceEditModal productId=\{record\.id\}/);
  assert.match(modal, /aria-label="Regular price"/);
  assert.match(modal, /aria-label="Final selling price"/);
  assert.match(modal, /disabled=\{!valid\}/);
  assert.match(modal, /replaceProductRow\(old, result\.product\)/);
  assert.match(modal, /updateVariationPrice\(productId, variation\.id\)/);
});
