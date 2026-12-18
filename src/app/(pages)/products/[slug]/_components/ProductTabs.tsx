/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import ProductReviews from "./ProductReviews";
import QuestionsSection from "@/components/common/QuestionsSection";
import { RICH_TEXT_CLASS } from "@/lib/richText";
import type { ShippingReturnsContent } from "@/lib/productPolicies";
import {
  DEFAULT_PRODUCT_TAB,
  PRODUCT_TABS,
  nextTabIndex,
  panelDomId,
  tabDomId,
  tabFromHash,
  type ProductTabId,
} from "@/lib/productTabs";

const HTML_CLASS =
  "break-words text-sm prose max-w-none [&_div]:w-full! [&_img]:max-w-full [&_img]:h-auto [&_img]:w-full!";

function ShippingReturnsPanel({ content, onAsk }: { content: ShippingReturnsContent; onAsk: () => void }) {
  const askLink = (
    <button type="button" onClick={onAsk} className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary">
      ask in Customer Questions
    </button>
  );
  return (
    <section aria-labelledby="shipping-heading" className="space-y-5">
      <h2 id="shipping-heading" className="text-lg font-bold text-primary">
        Shipping &amp; Returns Policy
      </h2>
      {content.mode === "combined" && <div className={RICH_TEXT_CLASS} dangerouslySetInnerHTML={{ __html: content.html }} />}
      {content.mode === "split" && (
        <>
          {content.shippingHtml && (
            <div>
              <h3 className="mb-2 text-base font-bold text-primary">Shipping</h3>
              <div className={RICH_TEXT_CLASS} dangerouslySetInnerHTML={{ __html: content.shippingHtml }} />
            </div>
          )}
          {content.returnsHtml && (
            <div>
              <h3 className="mb-2 text-base font-bold text-primary">Returns &amp; Refunds</h3>
              <div className={RICH_TEXT_CLASS} dangerouslySetInnerHTML={{ __html: content.returnsHtml }} />
              {content.hasRefundPage && (
                <p className="mt-3 text-sm">
                  <Link href="/refund" className="font-semibold text-secondary underline">
                    Read the full Refund Policy
                  </Link>
                </p>
              )}
            </div>
          )}
        </>
      )}
      {content.mode === "none" && (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-text-secondary">
          Shipping and returns details have not been published yet. If you need to know before ordering, you can {askLink} or{" "}
          <Link href="/contact" className="font-semibold text-secondary underline">
            contact us
          </Link>
          .
        </p>
      )}
      {content.mode === "unavailable" && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          We couldn&apos;t load the shipping and returns policy right now. Please refresh the page, or see our{" "}
          <Link href="/refund" className="font-semibold underline">
            Refund Policy
          </Link>
          .
        </p>
      )}
    </section>
  );
}

export default function ProductTabs({ product, shippingReturns }: { product: any; shippingReturns: ShippingReturnsContent }) {
  const base = useId();
  const [active, setActive] = useState<ProductTabId>(DEFAULT_PRODUCT_TAB);
  // Panels stay mounted after their first visit (hidden), so a half-typed question survives a tab switch.
  const [visited, setVisited] = useState<Set<ProductTabId>>(() => new Set([DEFAULT_PRODUCT_TAB]));
  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const select = useCallback((id: ProductTabId) => {
    setActive(id);
    setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  }, []);

  // Deep links such as /products/x#questions open that tab.
  useEffect(() => {
    const open = () => {
      const id = tabFromHash(window.location.hash);
      if (!id) return;
      select(id);
      root.current?.scrollIntoView({ block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [select]);

  const updateEdges = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges]);

  // keep the active tab visible in the scrollable bar (phones)
  useEffect(() => {
    const el = document.getElementById(tabDomId(base, active));
    el?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [active, base]);

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const next = nextTabIndex(e.key, index, PRODUCT_TABS.length);
    if (next === null) return;
    e.preventDefault();
    const id = PRODUCT_TABS[next].id;
    select(id);
    document.getElementById(tabDomId(base, id))?.focus();
  };

  const panelProps = (id: ProductTabId) => ({
    id: panelDomId(base, id),
    role: "tabpanel" as const,
    "aria-labelledby": tabDomId(base, id),
    hidden: active !== id,
    tabIndex: 0,
    className: "pt-6 focus-visible:outline-2 focus-visible:outline-primary",
  });

  const specs = Array.isArray(product.specifications) ? product.specifications : [];
  const loginCallback = product?.slug ? `/products/${product.slug}#questions` : undefined;

  return (
    <div ref={root} id="product-info" className="scroll-mt-40 rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-6">
      <div className="relative">
        <div
          ref={listRef}
          onScroll={updateEdges}
          role="tablist"
          aria-label="Product information"
          className="flex gap-1 overflow-x-auto border-b border-border-subtle [scrollbar-width:none] sm:gap-6 [&::-webkit-scrollbar]:hidden"
        >
          {PRODUCT_TABS.map((t, i) => {
            const on = active === t.id;
            return (
              <button
                key={t.id}
                id={tabDomId(base, t.id)}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={panelDomId(base, t.id)}
                tabIndex={on ? 0 : -1}
                onClick={() => select(t.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={`relative -mb-px min-h-12 shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary sm:px-0 ${
                  on ? "border-primary text-primary" : "border-transparent text-text-secondary hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {edges.left && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-linear-to-r from-white to-transparent" />}
        {edges.right && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-linear-to-l from-white to-transparent" />}
      </div>

      <div {...panelProps("description")}>
        {visited.has("description") &&
          (product.longDescription || product.shortDescription ? (
            <div className="overflow-x-auto">
              <div className={HTML_CLASS} dangerouslySetInnerHTML={{ __html: product.longDescription || product.shortDescription }} />
            </div>
          ) : (
            <p className="text-sm text-text-secondary">No description available for this product.</p>
          ))}
      </div>

      <div {...panelProps("shipping")}>
        {visited.has("shipping") && <ShippingReturnsPanel content={shippingReturns} onAsk={() => select("questions")} />}
      </div>

      <div {...panelProps("faq")}>
        {visited.has("faq") && (
          <div className="space-y-8">
            <section aria-labelledby="specs-heading">
              <h3 id="specs-heading" className="mb-3 text-base font-bold text-primary">
                Specifications
              </h3>
              {specs.length > 0 ? (
                <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm">
                  {specs.map((spec: any) => (
                    <div key={spec.id} className="contents">
                      <dt className="text-text-secondary">{spec.name}</dt>
                      <dd className="min-w-0 break-words font-medium text-foreground">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-text-secondary">No specifications available.</p>
              )}
            </section>
            <div className="border-t border-border-subtle pt-6">
              <QuestionsSection
                bare
                target={{ productId: product.id }}
                source="ADMIN_FAQ"
                showAskForm={false}
                pageSize={10}
                anchorId="faq-list"
                heading="Frequently Asked Questions"
                intro="Official answers written by the CartStacks Scale team."
                emptyText="No FAQ has been published for this product yet."
                footer={
                  <p className="text-sm text-text-secondary">
                    Can&apos;t find your answer?{" "}
                    <button type="button" onClick={() => select("questions")} className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary">
                      Ask a question
                    </button>
                    .
                  </p>
                }
              />
            </div>
          </div>
        )}
      </div>

      <div {...panelProps("questions")}>
        {visited.has("questions") && (
          <QuestionsSection
            bare
            target={{ productId: product.id }}
            source="CUSTOMER"
            anchorId="questions"
            heading="Customer Questions"
            intro="Questions asked by shoppers about this product, answered by the CartStacks Scale team. For official product FAQ, see the FAQ & Specifications tab."
            emptyText="No customer questions have been answered yet. Be the first to ask."
            loginCallback={loginCallback}
          />
        )}
      </div>

      <div {...panelProps("reviews")}>
        {visited.has("reviews") && <ProductReviews productId={product?.id} productName={product?.name} productSlug={product?.slug} />}
      </div>
    </div>
  );
}
