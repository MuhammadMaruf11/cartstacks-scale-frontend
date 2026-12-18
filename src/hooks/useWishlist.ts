/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";
import { useCustomerSession } from "@/hooks/useCustomerSession";

// WISHLIST (Prompt 5–6) — server-persisted, per logged-in customer. There is
// deliberately no guest/local wishlist: a guest who taps a heart is sent to
// log in and returned to the same page.

export interface WishlistEntry {
  id: string;
  productId: string;
  addedAt: string;
  /** false when the product is no longer public (deactivated / unpublished) */
  available: boolean;
  inStock: boolean;
  productName: string | null;
  /** public product-list shape (same as every other product list); null if unavailable */
  product: any | null;
}

const idsKey = (customerId: string | null) => ["wishlist", "ids", customerId] as const;

/** Saved product ids — one shared query drives every heart on the page. */
export const useWishlistIds = () => {
  const { customerId } = useCustomerSession();
  return useQuery({
    queryKey: idsKey(customerId),
    queryFn: async (): Promise<string[]> => {
      const res = await clientApi.get(endpoints.wishlist.ids);
      return res.data?.data?.data ?? res.data?.data ?? [];
    },
    enabled: !!customerId,
    staleTime: 60_000,
    retry: false,
  });
};

export const useWishlist = (page = 1, limit = 12) => {
  const { customerId } = useCustomerSession();
  return useQuery({
    queryKey: ["wishlist", "list", customerId, page, limit],
    queryFn: async () => {
      const res = await clientApi.get(endpoints.wishlist.list, { params: { page, limit } });
      const body = res.data?.data ?? res.data;
      return {
        data: (body?.data ?? []) as WishlistEntry[],
        meta: body?.meta as { total: number; page: number; limit: number; totalPages: number },
      };
    },
    enabled: !!customerId,
    retry: false,
  });
};

/** Add/remove with optimistic UI, rollback on failure and duplicate-click protection. */
export function useWishlistToggle(productId?: string) {
  const { isLoggedIn, customerId } = useCustomerSession();
  const { data: ids } = useWishlistIds();
  const qc = useQueryClient();
  const router = useRouter();
  const inFlight = useRef(false);

  const isWished = !!productId && !!ids?.includes(productId);

  const toggle = useCallback(async () => {
    if (!productId || inFlight.current) return;

    if (!isLoggedIn) {
      // read at click time (no useSearchParams: this hook lives in cards that
      // render on statically generated pages)
      const callback = `${window.location.pathname}${window.location.search}`;
      toast("Please log in to use your wishlist.", { icon: "♡" });
      router.push(`/account/login?callbackUrl=${encodeURIComponent(callback)}`);
      return;
    }

    inFlight.current = true;
    const key = idsKey(customerId);
    const previous = qc.getQueryData<string[]>(key) ?? [];
    const adding = !previous.includes(productId);
    qc.setQueryData<string[]>(key, adding ? [productId, ...previous] : previous.filter((i) => i !== productId));

    try {
      if (adding) await clientApi.post(endpoints.wishlist.add, { productId });
      else await clientApi.delete(endpoints.wishlist.remove(productId));
      toast.success(adding ? "Added to wishlist" : "Removed from wishlist");
      qc.invalidateQueries({ queryKey: ["wishlist", "list"] });
      // re-sync with the server (an in-flight ids fetch started before this
      // click could otherwise overwrite the optimistic state with stale data)
      qc.invalidateQueries({ queryKey: key });
    } catch (err) {
      qc.setQueryData<string[]>(key, previous); // roll back the optimistic change
      toast.error(apiErrorMessage(err, "Could not update your wishlist"));
      // the product may have been deactivated, or the list changed elsewhere
      qc.invalidateQueries({ queryKey: key });
    } finally {
      inFlight.current = false;
    }
  }, [productId, isLoggedIn, customerId, qc, router]);

  return { isWished, toggle, isLoggedIn };
}

/** Remove from the wishlist page (also used for unavailable entries). */
export function useRemoveFromWishlist() {
  const { customerId } = useCustomerSession();
  const qc = useQueryClient();
  return useCallback(
    async (productId: string) => {
      try {
        await clientApi.delete(endpoints.wishlist.remove(productId));
        qc.setQueryData<string[]>(idsKey(customerId), (cur) => (cur ?? []).filter((i) => i !== productId));
        await qc.invalidateQueries({ queryKey: ["wishlist", "list"] });
        toast.success("Removed from wishlist");
      } catch (err) {
        toast.error(apiErrorMessage(err, "Could not remove this item"));
      }
    },
    [customerId, qc],
  );
}
