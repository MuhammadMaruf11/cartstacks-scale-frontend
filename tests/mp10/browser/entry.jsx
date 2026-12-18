import { createRoot } from "react-dom/client";
import { useState } from "react";
import InlineNumberEditor from "@/app/admin/products/_components/ProductsComp/InlineNumberEditor";
import { replaceProductRow } from "@/lib/inlineProductEdit";

const params = new URLSearchParams(location.search);
const canEdit = params.get("edit") !== "0";
const INITIAL = [
  { id: "p1", name: "Tee", variations: [{ id: "v1", price: 1000, stock: 10 }] },
  { id: "p2", name: "Cap", variations: [{ id: "v2", price: 500, stock: 3 }] },
];

function Page() {
  const [cache, setCache] = useState({ success: true, data: { data: INITIAL, meta: { total: 2, page: 1 } } });
  const [selected, setSelected] = useState(["p2"]);
  const [search, setSearch] = useState("");
  window.__applyProduct = (product) => setCache((c) => replaceProductRow(c, product));
  window.__cache = cache;
  const rows = cache.data.data;
  return (
    <div className="p-2">
      <input data-testid="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" className="mb-2 border px-2" />
      <div data-testid="selected">{selected.join(",")}</div>
      {rows.map((r) => (
        <div key={r.id} data-testid={`row-${r.id}`} className="mb-2 flex flex-wrap items-start gap-3 border p-2">
          <input type="checkbox" aria-label={`Select ${r.name}`} checked={selected.includes(r.id)} onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} />
          <span>{r.name}</span>
          <div data-testid={`price-${r.id}`}>
            <InlineNumberEditor kind="price" productId={r.id} variationId={r.variations[0].id} current={r.variations[0].price} label="sell price" canEdit={canEdit}>
              <span data-testid={`price-val-${r.id}`}>৳{r.variations[0].price}</span>
            </InlineNumberEditor>
          </div>
          <div data-testid={`stock-${r.id}`}>
            <InlineNumberEditor kind="stock" productId={r.id} variationId={r.variations[0].id} current={r.variations[0].stock} label="stock" canEdit={canEdit}>
              <span data-testid={`stock-val-${r.id}`}>{r.variations[0].stock} in stock</span>
            </InlineNumberEditor>
          </div>
        </div>
      ))}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Page />);
