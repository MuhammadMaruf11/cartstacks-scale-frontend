// Next.js fetch-cache tags for storefront data that Campaign / Flash Sale changes affect
// (their own lists AND every product payload that carries a promotional price).
// Admin saves call /api/storefront-revalidate, which expires this tag immediately.
export const PROMOTIONS_TAG = "promotions";
