import React, { Suspense } from "react";
import CheckoutComp from "./_components";

// CART/BUY-NOW SEPARATION FIX (see latest audit, Priority 3) —
// CheckoutComp now reads `?mode=buy-now` via useSearchParams(), which
// Next.js's App Router requires to be wrapped in a Suspense boundary (it
// otherwise fails the production build with "useSearchParams() should be
// wrapped in a suspense boundary"). The fallback only flashes briefly —
// useSearchParams() resolves on the client almost immediately.
const CheckoutPage = () => {
  return (
    <div className="pt-32 pb-8">
      <Suspense fallback={<div className="text-center py-12">Loading checkout…</div>}>
        <CheckoutComp />
      </Suspense>
    </div>
  );
};

export default CheckoutPage;
