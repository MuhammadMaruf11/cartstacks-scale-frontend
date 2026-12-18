/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button } from "antd";
import RemoteEntitySelect from "@/components/admin/RemoteEntitySelect";
import { ShopDetail, useSetShopBrands } from "@/hooks/useShopEcosystem";
import { usePermissions } from "@/hooks/usePermissions";

// Which brands this Shop carries. Assigning an EXISTING brand never creates a
// duplicate record — the same brand is simply linked to more shops.
export default function ShopBrandsTab({ shop }: { shop: ShopDetail }) {
  const { mutate: save, isPending } = useSetShopBrands(shop.id);
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("stores.update");

  const linked = useMemo(() => (shop.brands ?? []).map((b) => b.id), [shop.brands]);
  const [selected, setSelected] = useState<string[]>(linked);
  useEffect(() => setSelected(linked), [linked.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Labels of the already-linked brands are known up front; any other brand
  // comes from the server-searched picker (no fixed brand-count cap).
  const linkedOptions = useMemo(
    () =>
      (shop.brands ?? []).map((b) => ({
        value: b.id,
        label: b.isActive === false ? `${b.name} (inactive)` : b.name,
      })),
    [shop.brands],
  );

  const dirty = selected.slice().sort().join(",") !== linked.slice().sort().join(",");

  return (
    <div className="space-y-4">
      <Alert
        type="info"
        showIcon
        title="Products in this shop can only use brands linked here."
        description="A brand can be carried by several shops. It cannot be removed from a shop while products in that shop still use it."
      />
      <RemoteEntitySelect
        kind="brand"
        multiple
        aria-label="Brands this shop carries"
        placeholder="Search and select the brands this shop carries"
        extraOptions={linkedOptions}
        value={selected}
        disabled={!canEdit}
        onChange={(v: string[]) => setSelected(v ?? [])}
      />
      {canEdit && (
        <div className="flex gap-2">
          <Button type="primary" disabled={!dirty} loading={isPending} onClick={() => save(selected)}>
            Save brands
          </Button>
          <Button disabled={!dirty} onClick={() => setSelected(linked)}>
            Reset
          </Button>
        </div>
      )}
    </div>
  );
}
