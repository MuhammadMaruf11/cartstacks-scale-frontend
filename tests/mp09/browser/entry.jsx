/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/immutability */
import { createRoot } from "react-dom/client";
import { useState } from "react";
import MobileBottomNav from "@/components/common/MobileBottomNav";
import ProductCard from "@/components/common/ProductsCard";
import ProductTile from "@/components/Home/ProductTile";
import ShopCard from "@/components/shop/ShopCard";
import ProductsLoading from "@/app/(pages)/products/loading";
import CategoriesLoading from "@/app/(pages)/categories/loading";
import CategorySlugLoading from "@/app/(pages)/categories/[slug]/loading";
import Image from "next/image";

const C = __MP09_CLASSES__;
const params = new URLSearchParams(location.search);
const scenario = params.get("s") ?? "footer";

// Inline SVG "photos" with deliberately different natural ratios; a centred red circle makes distortion measurable.
const svg = (w, h) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="#2563eb"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 6}" fill="#00ff00"/></svg>`)}`;
window.__svg = svg;
const delayed = (w, h) => `/img/${w}x${h}.svg?d=${params.get("delay") ?? 0}`; // routed by the test with an optional delay

function FooterPage() {
  const [h, setH] = useState(Number(params.get("h") ?? 6000));
  window.__setHeight = setH;
  return (
    <div>
      <div
        data-testid="content"
        style={{
          height: h,
          background: "linear-gradient(#fff,#e2e8f0)",
          position: "relative",
        }}
      >
        <input
          data-testid="field"
          placeholder="Phone"
          style={{
            position: "absolute",
            top: 300,
            left: 8,
            width: 160,
            height: 32,
            border: "1px solid #999",
          }}
        />
        <button
          data-testid="focusable-button"
          style={{ position: "absolute", top: 360, left: 8 }}
        >
          Plain button
        </button>
      </div>
      <button
        data-testid="place-order"
        style={{ display: "block", width: "100%", height: 48 }}
      >
        Place order
      </button>
      <div
        className={C.spacer}
        aria-hidden="true"
        data-testid="mobile-nav-spacer"
      />
      {params.get("bars") !== "0" && (
        <>
          <div data-testid="sticky-bar" className={C.stickyBar}>
            <div style={{ height: 24 }}>Add to cart bar</div>
          </div>
          <button data-testid="cookie-pill" className={C.cookiePill}>
            Manage cookie preferences
          </button>
        </>
      )}
      <MobileBottomNav />
    </div>
  );
}

function CardsPage() {
  const delay = params.get("delay") ?? "0";
  const mk = (w, h) => `${svg(w, h)}`;
  // ProductsCard only renders http(s) images (data: URIs fall back to the placeholder), so these go through the routed https://img.test host.
  // Even index = portrait 200x400 source, odd index = landscape 400x200 source.
  const products = Array.from({ length: 4 }, (_, i) => ({
    id: `p${i}`,
    slug: `p${i}`,
    name: `Product ${i}`,
    image: `https://img.test/p${i}.svg?d=${delay}`,
    price: 1200,
    costPrice: 1000,
  }));
  return (
    <div className="px-4 py-4">
      <div
        data-testid="product-grid"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      >
        {products.map((p) => (
          <div key={p.id} data-testid="product-card-cell">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      <h3>Tiles</h3>
      <div className="flex flex-wrap gap-3">
        {["rail", "flash", "wide", "grid"].map((v) => (
          <div
            key={v}
            data-testid={`tile-${v}`}
            className={v === "grid" ? "w-40" : ""}
          >
            <ProductTile
              variant={v}
              name={`Tile ${v}`}
              href="/x"
              image={mk(500, 200)}
              price="৳ 10"
              actions={<span />}
            />
          </div>
        ))}
      </div>
      <h3>Shop card</h3>
      <div data-testid="shop-card-cell" style={{ width: 320 }}>
        <ShopCard
          shop={{
            slug: "s",
            name: "Shop",
            coverImage: "https://img.test/cover.svg",
            logo: "https://img.test/logo.svg",
            description: "Demo shop",
            _count: { products: 5, categories: 2, brands: 1 },
          }}
        />
      </div>
      <h3>Skeletons</h3>
      <div data-testid="skeleton-products">
        <ProductsLoading />
      </div>
      <div data-testid="skeleton-categories">
        <CategoriesLoading />
      </div>
      <div data-testid="skeleton-category-slug">
        <CategorySlugLoading />
      </div>
    </div>
  );
}

function BannersPage() {
  return (
    <div className="px-4 py-4">
      {C.banners.map((b) => (
        <div
          key={b.name}
          data-testid={`banner-${b.name}`}
          data-name={b.name}
          style={{ marginBottom: 16 }}
        >
          <div className={b.cls} data-role="box">
            <Image
              data-role="img"
              alt=""
              src={svg(1600, 400)}
              width={1600}
              height={400}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
              }}
              className="object-cover"
            />
            {b.name === "category-header" && (
              <div className={C.categoryOverlay.box} data-role="overlay">
                <h1 className={C.categoryOverlay.h1}>
                  Men&apos;s Fashion &amp; Accessories Collection
                </h1>
                <p className={C.categoryOverlay.p}>
                  Shirts, trousers, watches, belts, wallets and everything else
                  you need to complete the look this season.
                </p>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// Negative control for the layout-shift test: an image WITHOUT a reserved box DOES shift the text below it when it loads.
function ControlPage() {
  return (
    <div className="p-4">
      <img
        data-testid="control-img"
        alt=""
        src="https://img.test/ctl.svg?d=300"
        style={{ width: "100%", height: "auto", display: "block" }}
      />
      <p data-testid="control-text" style={{ margin: 0 }}>
        Text that sits right below an unsized image.
      </p>
    </div>
  );
}

const root = createRoot(document.getElementById("root"));
const view =
  scenario === "cards" ? (
    <CardsPage />
  ) : scenario === "banners" ? (
    <BannersPage />
  ) : scenario === "control" ? (
    <ControlPage />
  ) : (
    <FooterPage />
  );
root.render(view);
window.__unmount = () => root.unmount();
window.__navigate = (p) => {
  history.pushState(null, "", p);
  dispatchEvent(new Event("mp09-nav"));
};
window.__ready = true;
