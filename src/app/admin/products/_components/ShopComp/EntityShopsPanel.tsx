/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Alert, Button, Skeleton, Tag } from "antd";
import {
  LinkedShop,
  useEntityStores,
  useSetEntityStores,
} from "@/hooks/useShopEcosystem";
import RemoteEntitySelect from "@/components/admin/RemoteEntitySelect";
import { usePermissions } from "@/hooks/usePermissions";

// Assign / unassign a Category or Brand to Shops from its OWN admin screen.
// The same record is linked to many shops — never duplicated. Removal is
// refused by the backend (409) while products in that shop still depend on it.
export default function EntityShopsPanel({
  kind,
  id,
}: {
  kind: "category" | "brand";
  id: string;
}) {
  const { data: linked, isLoading } = useEntityStores(kind, id);
  const { mutate: save, isPending } = useSetEntityStores(kind, id);
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("stores.update");

  const linkedShops = useMemo<LinkedShop[]>(() => linked ?? [], [linked]);
  const linkedIds = useMemo(() => linkedShops.map((s) => s.id), [linkedShops]);
  const [selected, setSelected] = useState<string[]>(linkedIds);
  useEffect(() => setSelected(linkedIds), [linkedIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Labels of the already-linked shops are known up front; any other shop is
  // found through the server-searched picker (no fixed shop-count cap).
  const linkedOptions = linkedShops.map((s) => ({
    value: s.id,
    label: s.isActive ? s.name : `${s.name} (hidden)`,
  }));

  const dirty =
    selected.slice().sort().join(",") !== linkedIds.slice().sort().join(",");

  if (isLoading) return <Skeleton active />;

  return (
    <div className="space-y-4">
      <Alert
        type="info"
        showIcon
        title={
          kind === "category"
            ? "A category linked to a shop also covers all of its sub-categories there."
            : "The same brand can be carried by several shops."
        }
        description="Removing a shop is refused while products in that shop still use this."
      />
      <RemoteEntitySelect
        kind="store"
        multiple
        aria-label="Shops that carry this"
        placeholder="Search and select the shops that carry this"
        extraOptions={linkedOptions}
        value={selected}
        disabled={!canEdit}
        onChange={(v: string[]) => setSelected(v ?? [])}
      />
      {canEdit && (
        <div className="flex gap-2">
          <Button
            type="primary"
            disabled={!dirty}
            loading={isPending}
            onClick={() => save(selected)}
          >
            Save shops
          </Button>
          <Button disabled={!dirty} onClick={() => setSelected(linkedIds)}>
            Reset
          </Button>
        </div>
      )}
      {linkedShops.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-medium text-text-secondary">
            Currently in
          </p>
          <div className="flex flex-wrap gap-2">
            {linkedShops.map((s) => (
              <Link key={s.id} href={`/admin/products/stores/${s.id}`}>
                <Tag
                  color={s.isActive ? "blue" : "default"}
                  className="cursor-pointer"
                >
                  {s.name}
                  {typeof s.productCount === "number"
                    ? ` · ${s.productCount} product(s)`
                    : ""}
                </Tag>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
