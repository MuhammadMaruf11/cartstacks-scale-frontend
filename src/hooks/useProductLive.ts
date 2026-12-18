/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import siteConfig from "@/config/site.config";
import endpoints from "@/lib/endpoints";
import { getProductByIdClient } from "@/services/productService";

export function useProductLive<T extends { id?: string }>(initial: T): T {
  const [live, setLive] = useState<T | null>(null);
  const [mounted, setMounted] = useState(false);
  const productId = initial?.id;

  // Hydration মিসম্যাচ এড়াতে ক্লায়েন্টে মাউন্ট হওয়ার পর স্টেট সক্রিয় করা
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !productId || typeof EventSource === "undefined") return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const source = new EventSource(
      `${siteConfig.publicBaseUrl}${endpoints.products.liveStream}?productId=${encodeURIComponent(productId)}`,
    );

    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const fresh = await getProductByIdClient(productId);

          if (!cancelled && fresh) {
            const freshProduct = (fresh as any)?.data || fresh;
            setLive(freshProduct as T);
          }
        } catch (err) {
          // The product was deactivated / unpublished / deleted while the page
          // was open: keep showing it, but flag it so the purchase UI blocks
          // Add to Cart / Buy Now instead of letting checkout fail later.
          if ((err as any)?.response?.status === 404 && !cancelled) {
            setLive((prev) => ({ ...(prev ?? initial), isUnavailable: true }) as T);
          }
          console.error("❌ Failed to fetch fresh product:", err);
        }
      }, 300);
    };

    source.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data);

        const eventData = parsed?.data || parsed;

        if (eventData?.type === "product.changed") {
          if (!eventData.productId || eventData.productId === productId) {
            refresh();
          }
        }
      } catch (err) {
        console.error("❌ Error parsing SSE message:", err);
      }
    };

    return () => {
      cancelled = true;
      clearTimeout(timer);
      source.close();
    };
  }, [mounted, productId]);

  // যতক্ষণ না ক্লায়েন্টে মাউন্ট হচ্ছে, ততক্ষণ সার্ভার-রেন্ডার্ড initial ডেটা রিটার্ন করবে
  return (mounted ? live : null) ?? initial;
}
