// Deterministic catalogue used by BOTH the in-browser fake API and the test's independent expectation code.
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const CAT = { electronics: id(1), phones: id(2), laptops: id(3), fashion: id(4), shirts: id(5), empty: id(6) };
export const BRAND = { acme: id(101), globex: id(102), initech: id(103) };
export const categoryTree = [
  { id: CAT.electronics, name: "Electronics", children: [{ id: CAT.phones, name: "Phones", children: [] }, { id: CAT.laptops, name: "Laptops", children: [] }] },
  { id: CAT.fashion, name: "Fashion", children: [{ id: CAT.shirts, name: "Shirts", children: [] }] },
  { id: CAT.empty, name: "Empty Category", children: [] },
];
export const brands = [
  { id: BRAND.acme, name: "Acme" },
  { id: BRAND.globex, name: "Globex" },
  { id: BRAND.initech, name: "Initech" },
];
export const parentOf = { [CAT.phones]: CAT.electronics, [CAT.laptops]: CAT.electronics, [CAT.shirts]: CAT.fashion };
const leaves = [CAT.phones, CAT.laptops, CAT.shirts];
const brandIds = [BRAND.acme, BRAND.globex, BRAND.initech];
export const products = Array.from({ length: 40 }, (_, i) => ({
  id: id(1000 + i),
  slug: `p-${i}`,
  name: `${["Phone", "Laptop", "Shirt"][i % 3]} Model ${i}`,
  categoryId: leaves[i % 3],
  brandId: brandIds[i % 3 === 0 ? (i % 2) : i % 3 === 1 ? 1 : 2],
  price: 100 + ((i * 137) % 900), // 100..999, whole
  stock: i % 4 === 0 ? 0 : 5 + i,
  sold: (i * 7) % 23,
  createdRank: i, // higher = newer
}));
