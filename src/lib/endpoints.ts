export const endpoints = {
  // PHASE 09B: full PostgreSQL backup jobs (pg_dump). Every route needs system.db_backup.
  dbBackup: {
    health: "/v1/db-backup/health",
    jobs: "/v1/db-backup/jobs",
    job: (id: string) => `/v1/db-backup/jobs/${encodeURIComponent(id)}`,
    download: (id: string) => `/v1/db-backup/jobs/${encodeURIComponent(id)}/download`,
    // PHASE 09CC: verification (09CB API). Needs system.db_backup.
    verify: (id: string) => `/v1/db-backup/jobs/${encodeURIComponent(id)}/verifications`,
    verifyLatest: (id: string) => `/v1/db-backup/jobs/${encodeURIComponent(id)}/verifications/latest`,
    verifyRun: (runId: string) => `/v1/db-backup/verification-runs/${encodeURIComponent(runId)}`,
  },
  // PHASE 09DBA-09DBD: scratch-only restore, validation and readiness. The backend enforces Super Admin + system.db_restore_rehearsal.
  dbRestore: {
    root: "/v1/db-restore-rehearsals",
    health: "/v1/db-restore-rehearsals/health",
    run: (id: string) => `/v1/db-restore-rehearsals/${encodeURIComponent(id)}`,
    validation: (id: string) => `/v1/db-restore-rehearsals/${encodeURIComponent(id)}/validation`,
    dataValidation: (id: string) => `/v1/db-restore-rehearsals/${encodeURIComponent(id)}/data-validation`,
    compat: (id: string) => `/v1/db-restore-rehearsals/${encodeURIComponent(id)}/app-compat`,
    readiness: (id: string) => `/v1/db-restore-rehearsals/${encodeURIComponent(id)}/recovery-report`,
    cleanup: (id: string) => `/v1/db-restore-rehearsals/${encodeURIComponent(id)}/cleanup`,
  },
  // PHASE 09A: order CSV archive (export only). Every route needs orders.csv_archive.
  csvArchive: {
    overview: "/v1/csv-archive/overview",
    orders: "/v1/csv-archive/orders",
    preview: "/v1/csv-archive/preview",
    archives: "/v1/csv-archive/archives",
    detail: (code: string) => `/v1/csv-archive/archives/${encodeURIComponent(code)}`,
    download: (code: string) => `/v1/csv-archive/archives/${encodeURIComponent(code)}/download`,
    // PHASE 09CC: verification (09CB API). Needs orders.csv_archive.
    verify: (code: string) => `/v1/csv-archive/archives/${encodeURIComponent(code)}/verifications`,
    verifyLatest: (code: string) => `/v1/csv-archive/archives/${encodeURIComponent(code)}/verifications/latest`,
    verifyRun: (runId: string) => `/v1/csv-archive/verification-runs/${encodeURIComponent(runId)}`,
  },
  // PHASE 11EH: order offloading (export -> verify -> remove, restore). Needs orders.offload / orders.offload_restore.
  orderOffloading: {
    overview: "/v1/order-offloading/overview",
    settings: "/v1/order-offloading/settings",
    orders: "/v1/order-offloading/orders",
    autoPreview: "/v1/order-offloading/auto/preview",
    autoRun: "/v1/order-offloading/auto/run",
    packages: "/v1/order-offloading/packages",
    runs: "/v1/order-offloading/runs",
    detail: (id: string) => `/v1/order-offloading/packages/${id}`,
    verify: (id: string) => `/v1/order-offloading/packages/${id}/verify`,
    offload: (id: string) => `/v1/order-offloading/packages/${id}/offload`,
    restore: (id: string) => `/v1/order-offloading/packages/${id}/restore`,
    download: (id: string) => `/v1/order-offloading/packages/${id}/download`,
  },
  auth: {
    login: "/v1/auth/login",
    adminLogin: "/v1/auth/admin/login",
    register: "/v1/auth/register",
    logout: "/v1/auth/logout",
    refreshToken: "/v1/auth/refresh",
    forgotPassword: "/v1/auth/forgot-password",
    resetPassword: "/v1/auth/reset-password",
    googleExchange: "/v1/auth/google/exchange",
    googleLink: "/v1/auth/google/link",
  },
  admin: {
    profile: "/v1/users/me",
    updateProfile: "/v1/users/me",
  },
  dashboard: {
    overview: "/v1/dashboard/overview",
    recentOrders: "/v1/dashboard/recent-orders",
    lowStock: "/v1/dashboard/low-stock",
    orderStats: "/v1/dashboard/order-stats",
    revenueTrend: "/v1/dashboard/revenue-trend",
    visitorAnalytics: "/v1/dashboard/visitor-analytics",
    topViewedProducts: "/v1/dashboard/top-viewed-products",
    topSellingProducts: "/v1/dashboard/top-selling-products",
  },
  users: {
    list: "/v1/users",
    detail: (id: string) => `/v1/users/${id}`,
    create: "/v1/users",
    update: (id: string) => `/v1/users/${id}`,
    delete: (id: string) => `/v1/users/${id}`,
    // ENDPOINT CONSTANT CONSISTENCY (FINAL V1 POLISH PASS, section 12) —
    // previously hardcoded inline in accountService.ts.
    changeMyPassword: "/v1/users/me/password",
    // MINI PHASE 00E2: upload / replace the signed-in customer's own profile image (multipart field "file").
    myImage: "/v1/users/me/image",
    superAdminProfile: "/v1/users/super-admin/me",
    superAdminProfileImage: "/v1/users/super-admin/me/image",
    superAdminProfilePassword: "/v1/users/super-admin/me/password",
  },
  customers: {
    list: "/v1/customers",
    detail: (id: string) => `/v1/customers/${id}`,
    orders: (id: string) => `/v1/customers/${id}/orders`,
  },
  media: {
    // Reuses the same shared Cloudinary upload endpoint the products/size-chart
    // admin forms use — see /mnt backend src/modules/media.
    upload: "/v1/media/upload",
    // MEDIA CENTER FEATURE (see emergency audit, Part 27) — same backend
    // module, just its list/delete endpoints.
    list: "/v1/media",
    remove: (id: string) => `/v1/media/${id}`,
    // MEDIA CENTER (Cloudinary-level management) — all list/detail/replace/
    // delete calls go through the backend; the Cloudinary secret never
    // reaches the browser. The public id contains slashes, so it is always
    // sent as a query parameter.
    // Phase 02: validates a pasted YouTube link and reports availability (metadata only).
    youtubePreview: "/v1/media/youtube/preview",
    cloudinaryAssets: "/v1/media/cloudinary/assets",
    cloudinaryFolders: "/v1/media/cloudinary/folders",
    cloudinaryAsset: "/v1/media/cloudinary/asset",
    cloudinaryRegister: "/v1/media/cloudinary/register",
    cloudinaryReplace: "/v1/media/cloudinary/replace",
  },
  // Basic accounting (Phase 3) — see backend docs/ACCOUNTING_DESIGN.md
  accounting: {
    meta: "/v1/accounting/meta",
    summary: "/v1/accounting/summary",
    sales: "/v1/accounting/sales",
    collections: "/v1/accounting/collections",
    transactions: "/v1/accounting/transactions",
    cashBank: "/v1/accounting/cash-bank",
    expenses: "/v1/accounting/expenses",
    expense: (id: string) => `/v1/accounting/expenses/${id}`,
    voidExpense: (id: string) => `/v1/accounting/expenses/${id}/void`,
    export: (dataset: string) => `/v1/accounting/export/${dataset}`,
  },
  reports: {
    sales: "/v1/reports/sales",
    orders: "/v1/reports/orders",
    products: "/v1/reports/products",
    inventory: "/v1/reports/inventory",
    customers: "/v1/reports/customers",
    purchases: "/v1/reports/purchases",
  },
  products: {
    list: "/v1/products",
    // Lightweight, paginated full-catalog search for admin product pickers
    picker: "/v1/products/picker",
    detail: (id: string) => `/v1/products/${id}`,
    bySlug: (slug: string) => `/v1/products/${slug}`,
    create: "/v1/products",
    update: (id: string) => `/v1/products/${id}`,
    // Purchase / order / cart reference counts per variation (bulk-delete safety)
    variationReferences: (id: string) => `/v1/products/${id}/variation-references`,
    delete: (id: string) => `/v1/products/${id}`,
    // LIGHTWEIGHT PUBLIC READ PATH (see latest audit, "Task 1") — separate
    // routes returning a smaller projection for the public storefront; the
    // admin panel keeps using the routes above (it needs the full shape to
    // populate the edit form).
    publicList: "/v1/products/public",
    // Real review-based / sales-based rankings (kind = top-rated | trending)
    publicRanked: (kind: "top-rated" | "trending") => `/v1/products/public/ranked/${kind}`,
    publicBySlug: (slug: string) => `/v1/products/public/${slug}`,
    // Public SSE stream: "this product changed" (live price / stock)
    liveStream: "/v1/products/live/stream",
    bulkUpload: "/v1/products/bulk-upload",
    // Phase 11B: product CSV import (preview -> confirm -> retry). Every route needs products.import.
    import: {
      template: "/v1/products/bulk-upload/template",
      sample: "/v1/products/bulk-upload/sample",
      preview: "/v1/products/bulk-upload/preview",
      list: "/v1/products/bulk-upload/imports",
      detail: (id: string) => `/v1/products/bulk-upload/imports/${id}`,
      failedRows: (id: string) => `/v1/products/bulk-upload/imports/${id}/failed-rows.csv`,
      // Phase 12A: row number + identifier + exact error, for every invalid / failed row
      errorReport: (id: string) => `/v1/products/bulk-upload/imports/${id}/error-report.csv`,
      fieldGuide: "/v1/products/bulk-upload/field-guide",
      confirm: (id: string) => `/v1/products/bulk-upload/imports/${id}/confirm`,
      retry: (id: string) => `/v1/products/bulk-upload/imports/${id}/retry`,
      discard: (id: string) => `/v1/products/bulk-upload/imports/${id}/discard`,
    },
    // Phase 12A: product CSV export (POST so a long list of selected ids fits). Needs products.export + products.view.
    export: "/v1/products/bulk-upload/export",
    // P7: explicit-id bulk actions (dryRun supported)
    bulkFlags: "/v1/products/bulk/flags",
    bulkCategory: "/v1/products/bulk/category",
    bulkDelete: "/v1/products/bulk/delete",
    // PRODUCT & CATALOG PHASE, sections C1/C2/C5
    updateFlags: (id: string) => `/v1/products/${id}/flags`,
    // MINI PHASE 10: Product List inline price / stock (separate narrow JSON endpoints; the server enforces permissions)
    updateVariationPrice: (id: string, variationId: string) => `/v1/products/${id}/variations/${variationId}/price`,
    updateVariationStock: (id: string, variationId: string) => `/v1/products/${id}/variations/${variationId}/stock`,
    bestSellingSuggestions: "/v1/products/best-selling/suggestions",
  },
  brands: {
    list: "/v1/brands",
    publicList: "/v1/brands/public",
    detail: (id: string) => `/v1/brands/${id}`,
    // Shops carrying a brand (GET) / replace the brand's shops (PUT)
    stores: (id: string) => `/v1/brands/${id}/stores`,
    publicDetail: (slug: string) => `/v1/brands/public/${slug}`,
    create: "/v1/brands",
    update: (id: string) => `/v1/brands/${id}`,
    delete: (id: string) => `/v1/brands/${id}`,
  },
  // Store == Shop / Branch / Business Outlet — see the Store model's own
  // comment in schema.prisma. Endpoint path stays `/stores` to match the
  // `stores.*` permission keys; UI labels can say "Shop".
  // Per-shop order numbering (admin). Suggest/check are used by the manual-order screen.
  orderNumbering: {
    overview: "/v1/order-numbering",
    shop: (storeId: string) => `/v1/order-numbering/shops/${storeId}`,
    suggest: "/v1/order-numbering/suggest",
    check: "/v1/order-numbering/check",
  },
  stores: {
    list: "/v1/stores",
    publicList: "/v1/stores/public",
    detail: (id: string) => `/v1/stores/${id}`,
    publicDetail: (slug: string) => `/v1/stores/public/${slug}`,
    // Categories / brands valid for a product assigned to ALL given shops
    catalogOptions: "/v1/stores/catalog-options",
    // Shop <-> Category / Brand (PUT = replace set) and Shop products
    categories: (id: string) => `/v1/stores/${id}/categories`,
    brands: (id: string) => `/v1/stores/${id}/brands`,
    products: (id: string) => `/v1/stores/${id}/products`,
    removeProducts: (id: string) => `/v1/stores/${id}/products/remove`,
    create: "/v1/stores",
    update: (id: string) => `/v1/stores/${id}`,
    delete: (id: string) => `/v1/stores/${id}`,
  },
  categories: {
    list: "/v1/categories",
    create: "/v1/categories",
    menu: "/v1/categories/menu",
    tree: "/v1/categories/tree",
    adminTree: "/v1/categories/admin/tree",
    detail: (id: string) => `/v1/categories/${id}`,
    // Shops a category is available in (GET) / replace them (PUT)
    stores: (id: string) => `/v1/categories/${id}/stores`,
    update: (id: string) => `/v1/categories/${id}`,
    delete: (id: string) => `/v1/categories/${id}`,
  },
  sizeCharts: {
    list: "/v1/size-charts",
    create: "/v1/size-charts",
    getById: (id: string) => `/v1/size-charts/${id}`,
    update: (id: string) => `/v1/size-charts/${id}`,
    delete: (id: string) => `/v1/size-charts/${id}`,
  },
  attributeCategories: {
    list: "/v1/attribute-categories",
    create: "/v1/attribute-categories",
    getById: (id: string) => `/v1/attribute-categories/${id}`,
    update: (id: string) => `/v1/attribute-categories/${id}`,
    delete: (id: string) => `/v1/attribute-categories/${id}`,
  },
  attributes: {
    list: "/v1/attributes",
    catalog: "/v1/attributes/catalog",
    create: "/v1/attributes",
    getById: (id: string) => `/v1/attributes/${id}`,
    update: (id: string) => `/v1/attributes/${id}`,
    delete: (id: string) => `/v1/attributes/${id}`,
  },
  inventory: {
    list: "/v1/inventory",
    summary: "/v1/inventory/summary",
    ledgerAll: "/v1/inventory/ledger",
    detail: (id: string) => `/v1/inventory/${id}`,
    ledger: (id: string) => `/v1/inventory/${id}/ledger`,
    update: (id: string) => `/v1/inventory/${id}`,
  },
  orders: {
    list: "/v1/orders",
    // Phase 11ED-A: the Deleted Orders list (needs orders.restore OR orders.delete; the normal list never returns deleted orders).
    deleted: "/v1/orders/deleted",
    // Phase 11EE: unified platform identity (list of platforms; look an order up by platform + platform order id).
    platforms: "/v1/orders/platforms",
    identity: "/v1/orders/identity",
    detail: (id: string) => `/v1/orders/${id}`,
    create: "/v1/orders",
    // Checkout preview: server-priced delivery charge / platform fee / total.
    quote: "/v1/orders/quote",
    update: (id: string) => `/v1/orders/${id}`,
    updateStatus: (id: string) => `/v1/orders/${id}/status`,
    // P7: advance several orders one step (dryRun supported)
    bulkStatus: "/v1/orders/bulk/status",
    // 11EG: bulk payment / edit (incl. platform assignment) / delete / restore / CSV export (explicit ids, dryRun supported)
    bulkPayment: "/v1/orders/bulk/payment-status",
    bulkEdit: "/v1/orders/bulk/edit",
    bulkDelete: "/v1/orders/bulk/delete",
    bulkRestore: "/v1/orders/bulk/restore",
    bulkExport: "/v1/orders/bulk/export",
    updatePaymentStatus: (id: string) => `/v1/orders/${id}/payment-status`,
    updatePaymentMethod: (id: string) => `/v1/orders/${id}/payment-method`,
    delete: (id: string) => `/v1/orders/${id}`,
    // Phase 11CC: restore a soft-deleted order (needs orders.restore; stock is never touched).
    restore: (id: string) => `/v1/orders/${id}/restore`,
    // Admin manual order creation (same server pipeline as checkout).
    adminCreate: "/v1/orders/admin",
    adminPreview: "/v1/orders/admin/preview",
    adminProducts: "/v1/orders/admin/products",
    history: (id: string) => `/v1/orders/${id}/history`,
    // Mini Phase 05: the customer's other orders, resolved server-side from this order (orders.view; live orders only).
    customerSummary: (id: string) => `/v1/orders/${id}/customer-summary`,
    customerOrders: (id: string) => `/v1/orders/${id}/customer-orders`,
    // PHASE 11EI: typed change history (orders.view; old/new detail withheld) and the full audit trail (orders.audit).
    events: (id: string) => `/v1/orders/${id}/events`,
    auditTrail: (id: string) => `/v1/orders/${id}/audit`,
    // MINI PHASE 00G: Super Admin only (GET = override state, POST = move to PROCESSING). No body.
    overrideProcessing: (id: string) => `/v1/orders/${id}/override/processing`,
    auditSearch: "/v1/orders/audit/events",
    // Item / quantity edit of a PENDING order (server recomputes totals and moves stock by the difference).
    updateItems: (id: string) => `/v1/orders/${id}/items`,
    // PHASE 11EK: the ONE create / edit for every order (Website and third-party). Reads use list / detail above.
    manage: {
      create: "/v1/orders/manage",
      update: (id: string) => `/v1/orders/manage/${id}`,
    },
    // PHASE 11EB: kind-specific order CRUD. A route of one kind never reads or changes an order of the other kind.
    // Website orders: storefront checkout + staff-entered manual orders (stock / coupon / payment workflows apply).
    website: {
      list: "/v1/orders/website",
      detail: (id: string) => `/v1/orders/website/${id}`,
      create: "/v1/orders/website",
      update: (id: string) => `/v1/orders/website/${id}`,
      updateItems: (id: string) => `/v1/orders/website/${id}/items`,
      updateStatus: (id: string) => `/v1/orders/website/${id}/status`,
      updatePaymentStatus: (id: string) => `/v1/orders/website/${id}/payment-status`,
    },
    // Third-party orders: placed on another platform, stock-neutral (create / bulk need orders.import).
    thirdParty: {
      list: "/v1/orders/third-party",
      detail: (id: string) => `/v1/orders/third-party/${id}`,
      create: "/v1/orders/third-party",
      bulk: "/v1/orders/third-party/bulk",
      update: (id: string) => `/v1/orders/third-party/${id}`,
      updateStatus: (id: string) => `/v1/orders/third-party/${id}/status`,
      updatePaymentStatus: (id: string) => `/v1/orders/third-party/${id}/payment-status`,
    },
    // Third-party bulk import (CSV). Every route needs orders.import.
    imports: {
      adapters: "/v1/orders/imports/adapters",
      // 11DC: static CSV downloads (header-only template, and a filled-in sample). Nothing is imported by them.
      template: "/v1/orders/imports/template",
      sample: "/v1/orders/imports/sample",
      preview: "/v1/orders/imports/preview",
      list: "/v1/orders/imports",
      detail: (id: string) => `/v1/orders/imports/${id}`,
      rows: (id: string) => `/v1/orders/imports/${id}/rows`,
      confirm: (id: string) => `/v1/orders/imports/${id}/confirm`,
      retry: (id: string) => `/v1/orders/imports/${id}/retry`,
      discard: (id: string) => `/v1/orders/imports/${id}/discard`,
    },
    // PHASE 08B: historical order import (legacy-system order history, read-only once imported). Every route needs orders.import.
    historicalImports: {
      defaults: "/v1/orders/historical-imports/defaults",
      sample: "/v1/orders/historical-imports/sample",
      preview: "/v1/orders/historical-imports/preview",
      list: "/v1/orders/historical-imports",
      detail: (id: string) => `/v1/orders/historical-imports/${id}`,
      rows: (id: string) => `/v1/orders/historical-imports/${id}/rows`,
      confirm: (id: string) => `/v1/orders/historical-imports/${id}/confirm`,
      retry: (id: string) => `/v1/orders/historical-imports/${id}/retry`,
      // PHASE 08C: recovery
      resume: (id: string) => `/v1/orders/historical-imports/${id}/resume`,
      retryRow: (id: string, rowId: string) => `/v1/orders/historical-imports/${id}/rows/${rowId}/retry`,
      discard: (id: string) => `/v1/orders/historical-imports/${id}/discard`,
    },
    // 11EF: CSV bulk order management (CREATE / UPDATE / DELETE, one CSV row per item). Every route needs orders.import.
    bulkCsv: {
      template: "/v1/orders/bulk-csv/template",
      sample: "/v1/orders/bulk-csv/sample",
      guide: "/v1/orders/bulk-csv/guide",
      preview: "/v1/orders/bulk-csv/preview",
      list: "/v1/orders/bulk-csv/batches",
      detail: (id: string) => `/v1/orders/bulk-csv/batches/${id}`,
      revalidate: (id: string) => `/v1/orders/bulk-csv/batches/${id}/revalidate`,
      confirm: (id: string) => `/v1/orders/bulk-csv/batches/${id}/confirm`,
      retry: (id: string) => `/v1/orders/bulk-csv/batches/${id}/retry`,
      discard: (id: string) => `/v1/orders/bulk-csv/batches/${id}/discard`,
      errorReport: (id: string) => `/v1/orders/bulk-csv/batches/${id}/error-report.csv`,
      failedRows: (id: string) => `/v1/orders/bulk-csv/batches/${id}/failed-rows.csv`,
    },
    myDashboard: "/v1/orders/my/dashboard",
    // ENDPOINT CONSTANT CONSISTENCY (FINAL V1 POLISH PASS, section 12) —
    // previously hardcoded inline in accountService.ts.
    myList: "/v1/orders/my",
    myDetail: (id: string) => `/v1/orders/my/${id}`,
    myTimeline: (id: string) => `/v1/orders/my/${id}/timeline`,
    // GUEST ORDER TRACKING FIX (see latest audit, item 6) — narrow, public,
    // verification-gated (order number + phone) lookup.
    track: "/v1/orders/track",
  },
  // ABANDONED-CART RECOVERY (admin dashboard + storefront recovery link)
  abandonedCarts: {
    stats: "/v1/abandoned-carts/stats",
    list: "/v1/abandoned-carts",
    settings: "/v1/abandoned-carts/settings",
    detail: (id: string) => `/v1/abandoned-carts/${id}`,
    send: (id: string) => `/v1/abandoned-carts/${id}/send`,
    disable: (id: string) => `/v1/abandoned-carts/${id}/disable`,
    retryEmail: (emailId: string) => `/v1/abandoned-carts/emails/${emailId}/retry`,
  },
  cartRecovery: {
    peek: "/v1/cart-recovery/peek",
    redeem: "/v1/cart-recovery/redeem",
    sync: "/v1/cart-recovery/sync",
  },
  // INCOMPLETE-CHECKOUT RECOVERY (Phase 10B: admin dashboard + storefront tracking / recovery link)
  incompleteCheckouts: {
    stats: "/v1/incomplete-checkouts/stats",
    list: "/v1/incomplete-checkouts",
    settings: "/v1/incomplete-checkouts/settings",
    detail: (id: string) => `/v1/incomplete-checkouts/${id}`,
    send: (id: string) => `/v1/incomplete-checkouts/${id}/send`,
    disable: (id: string) => `/v1/incomplete-checkouts/${id}/disable`,
    retryEmail: (emailId: string) => `/v1/incomplete-checkouts/emails/${emailId}/retry`,
  },
  checkoutRecovery: {
    track: "/v1/checkout-recovery/track",
    peek: "/v1/checkout-recovery/peek",
    redeem: "/v1/checkout-recovery/redeem",
  },
  cart: {
    get: "/v1/cart",
    add: "/v1/cart/add",
    update: "/v1/cart/update",
    remove: (id: string) => `/v1/cart/${id}`,
    clear: "/v1/cart/clear",
  },
  coupons: {
    list: "/v1/coupons",
    create: "/v1/coupons",
    validate: "/v1/coupons/validate",
    publicByIds: "/v1/coupons/public",
    mine: "/v1/coupons/my",
    detail: (id: string) => `/v1/coupons/${id}`,
    update: (id: string) => `/v1/coupons/${id}`,
    delete: (id: string) => `/v1/coupons/${id}`,
  },
  flashSale: {
    list: "/v1/flash-sale",
    create: "/v1/flash-sale",
    detail: (id: string) => `/v1/flash-sale/${id}`,
    update: (id: string) => `/v1/flash-sale/${id}`,
    delete: (id: string) => `/v1/flash-sale/${id}`,
    active: "/v1/flash-sale/active",
    activeProducts: "/v1/flash-sale/active/products",
  },
  campaign: {
    list: "/v1/campaigns",
    create: "/v1/campaigns",
    detail: (id: string) => `/v1/campaigns/${id}`,
    update: (id: string) => `/v1/campaigns/${id}`,
    delete: (id: string) => `/v1/campaigns/${id}`,
    // PHASE 06A — CSV export of the (filtered) campaign list
    export: "/v1/campaigns/export",
    active: "/v1/campaigns/active",
    activeProducts: "/v1/campaigns/active/products",
  },
  notifications: {
    list: "/v1/notifications",
    markRead: (id: string) => `/v1/notifications/${id}/read`,
    // MARK AS UNREAD + SSE STREAM (RBAC foundation phase, section 14-15)
    markUnread: (id: string) => `/v1/notifications/${id}/unread`,
    markAllRead: "/v1/notifications/read-all",
    unreadCount: "/v1/notifications/unread-count",
    stream: "/v1/notifications/stream",
  },
  platformFeatures: {
    client: "/v1/platform/features/client",
    admin: "/v1/platform/features",
  },
  integrationCredentials: {
    list: "/v1/integrations/credentials",
    status: (integration: string) => `/v1/integrations/credentials/${encodeURIComponent(integration)}`,
    set: (integration: string) => `/v1/integrations/credentials/${encodeURIComponent(integration)}`,
    rotate: (integration: string) => `/v1/integrations/credentials/${encodeURIComponent(integration)}/rotate`,
    remove: (integration: string, field: string) => `/v1/integrations/credentials/${encodeURIComponent(integration)}/${encodeURIComponent(field)}`,
    rekey: "/v1/integrations/credentials/rekey",
  },
  newsletter: {
    campaigns: "/v1/newsletter/campaigns",
    campaignDetail: (id: string) => `/v1/newsletter/campaigns/${id}`,
    campaignRecipients: (id: string) => `/v1/newsletter/campaigns/${id}/recipients`,
    retryFailed: (id: string) => `/v1/newsletter/campaigns/${id}/retry-failed`,
    providers: "/v1/newsletter/providers",
    preview: "/v1/newsletter/preview",
    contacts: "/v1/newsletter/contacts",
    contactDetail: (id: string) => `/v1/newsletter/contacts/${id}`,
    purchasers: "/v1/newsletter/purchasers",
    // PHASE 12B — subscriber CSV export & import
    subscriberCsv: {
      template: "/v1/newsletter/subscriber-csv/template",
      sample: "/v1/newsletter/subscriber-csv/sample",
      fieldGuide: "/v1/newsletter/subscriber-csv/field-guide",
      export: "/v1/newsletter/subscriber-csv/export",
      preview: "/v1/newsletter/subscriber-csv/preview",
      imports: "/v1/newsletter/subscriber-csv/imports",
      detail: (id: string) => `/v1/newsletter/subscriber-csv/imports/${id}`,
      errorReport: (id: string) => `/v1/newsletter/subscriber-csv/imports/${id}/error-report.csv`,
      confirm: (id: string) => `/v1/newsletter/subscriber-csv/imports/${id}/confirm`,
      retry: (id: string) => `/v1/newsletter/subscriber-csv/imports/${id}/retry`,
      discard: (id: string) => `/v1/newsletter/subscriber-csv/imports/${id}/discard`,
    },
    importPreview: "/v1/newsletter/import/preview",
    importCommit: "/v1/newsletter/import/commit",
    compliance: "/v1/newsletter/compliance/status",
    legacyConfirm: "/v1/newsletter/contacts/legacy/confirm",
    audiencePreview: "/v1/newsletter/audience/preview",
    contactConsent: (id: string) => `/v1/newsletter/contacts/${id}/consent`,
    contactWithdraw: (id: string) => `/v1/newsletter/contacts/${id}/withdraw`,
    suppressions: "/v1/newsletter/suppressions",
    campaignPause: (id: string) => `/v1/newsletter/campaigns/${id}/pause`,
    manualRecipients: "/v1/newsletter/manual-recipients",
    manualRecipientsImportPreview: "/v1/newsletter/manual-recipients/import/preview",
    manualRecipientsImportCommit: "/v1/newsletter/manual-recipients/import/commit",
    manualRecipient: (id: string) => `/v1/newsletter/manual-recipients/${id}`,
    manualRecipientConsent: (id: string) => `/v1/newsletter/manual-recipients/${id}/consent`,
    manualRecipientWithdraw: (id: string) => `/v1/newsletter/manual-recipients/${id}/withdraw`,
    manualRecipientHistory: (id: string) => `/v1/newsletter/manual-recipients/${id}/history`,
    customers: "/v1/newsletter/customers",
    campaignEvents: (id: string) => `/v1/newsletter/campaigns/${id}/events`,
    campaignHistory: (id: string) => `/v1/newsletter/campaigns/${id}/history`,
    campaignResume: (id: string) => `/v1/newsletter/campaigns/${id}/resume`,
    resolveUnknown: (id: string, recipientId: string) => `/v1/newsletter/campaigns/${id}/recipients/${recipientId}/resolve-unknown`,
  },
  deliveryCharge: {
    list: "/v1/delivery-charge",
    create: "/v1/delivery-charge",
    detail: (id: string) => `/v1/delivery-charge/${id}`,
    update: (id: string) => `/v1/delivery-charge/${id}`,
    delete: (id: string) => `/v1/delivery-charge/${id}`,
    calculate: (id: string) => `/v1/delivery-charge/${id}/calculate`,
    rules: "/v1/delivery-charge/rules",
    ruleDetail: (id: string) => `/v1/delivery-charge/rules/${id}`,
  },
  payments: {
    list: "/v1/payments",
    create: "/v1/payments",
    detail: (id: string) => `/v1/payments/${id}`,
    update: (id: string) => `/v1/payments/${id}`,
  },
  // Seller identity from verified backend config (INVOICE_SELLER_* env).
  seller: "/v1/settings/public/seller",
  // PHASE 12C-A: print documents (invoice batch, picking checklist, shipping label). Needs orders.print; the INVOICE type also
  // needs invoices.print (12C-A-F3), and printing an order that has no invoice yet also needs invoices.manage.
  print: {
    check: "/v1/print/check",
    documents: "/v1/print/documents",
    // 12CB: template list + a no-side-effect preview of the same document (no print log, no invoice issued)
    templates: "/v1/print/templates",
    preview: "/v1/print/preview",
    history: (orderId: string) => `/v1/print/history/${orderId}`,
  },
  // 12CC: invoice export shared by All Orders and Invoice Management (check = dry run, download = PDF / ZIP / print, preview = no side effects)
  invoiceExport: {
    templates: "/v1/invoice-export/templates",
    check: "/v1/invoice-export/check",
    download: "/v1/invoice-export/download",
    preview: "/v1/invoice-export/preview",
  },
  // 12CE: bulk invoice sending (check = dry run, send = send / retry / continue, deliveries = newest delivery per invoice, batchReport = CSV)
  invoiceSend: {
    status: "/v1/invoice-send/status",
    check: "/v1/invoice-send/check",
    send: "/v1/invoice-send/send",
    deliveries: "/v1/invoice-send/deliveries",
    batch: (batchId: string) => `/v1/invoice-send/batches/${encodeURIComponent(batchId)}`,
    batchReport: (batchId: string) => `/v1/invoice-send/batches/${encodeURIComponent(batchId)}/report`,
  },
  // 12CD: All Orders PDF export, separate from invoices (options = layouts + columns, check = dry run, download = PDF / print, preview = first orders)
  orderPdfExport: {
    options: "/v1/orders-pdf-export/options",
    check: "/v1/orders-pdf-export/check",
    download: "/v1/orders-pdf-export/download",
    preview: "/v1/orders-pdf-export/preview",
  },
  // 12C-A-F3 permissions: list/detail/eligible = invoices.view; create/generate/update = invoices.manage; pdf/pdfToken = invoices.export;
  // delete = invoices.delete. Customer PDF routes use the authenticated customer cookie context.
  invoices: {
    list: "/v1/invoices",
    create: "/v1/invoices",
    // 12C-A-F1: orders that can be invoiced now, and bulk issue for a selection
    eligibleOrders: "/v1/invoices/eligible-orders",
    generate: "/v1/invoices/generate",
    detail: (id: string) => `/v1/invoices/${id}`,
    pdf: (id: string) => `/v1/invoices/${id}/pdf`,
    myByOrder: (orderId: string) => `/v1/invoices/my/${orderId}`,
    myPdf: (orderId: string) => `/v1/invoices/my/${orderId}/pdf`,
  },
  banners: {
    list: "/v1/banners",
    create: "/v1/banners",
    detail: (id: string) => `/v1/banners/${id}`,
    update: (id: string) => `/v1/banners/${id}`,
    delete: (id: string) => `/v1/banners/${id}`,
  },
  categoryBanners: {
    list: "/v1/category-banners",
    create: "/v1/category-banners",
    detail: (id: string) => `/v1/category-banners/${id}`,
    update: (id: string) => `/v1/category-banners/${id}`,
    delete: (id: string) => `/v1/category-banners/${id}`,
  },
  popupModal: {
    list: "/v1/popup-modal",
    active: "/v1/popup-modal/active",
    create: "/v1/popup-modal",
    detail: (id: string) => `/v1/popup-modal/${id}`,
    update: (id: string) => `/v1/popup-modal/${id}`,
    delete: (id: string) => `/v1/popup-modal/${id}`,
  },
  policies: {
    list: "/v1/policies",
    byType: (type: string) => `/v1/policies/type/${type}`,
    create: "/v1/policies",
    detail: (id: string) => `/v1/policies/${id}`,
    update: (id: string) => `/v1/policies/${id}`,
    delete: (id: string) => `/v1/policies/${id}`,
  },
  contact: {
    messages: "/v1/contact",
    messageDetail: (id: string) => `/v1/contact/${id}`,
    submit: "/v1/contact",
    addresses: "/v1/contact/addresses",
    addressDetail: (id: string) => `/v1/contact/addresses/${id}`,
  },
  contactFormFields: {
    list: "/v1/contact-form-fields",
    create: "/v1/contact-form-fields",
    detail: (id: string) => `/v1/contact-form-fields/${id}`,
    update: (id: string) => `/v1/contact-form-fields/${id}`,
    delete: (id: string) => `/v1/contact-form-fields/${id}`,
  },
  // Public, login-free unsubscribe (token comes from the link in the email)
  unsubscribe: {
    info: "/v1/unsubscribe/info",
    confirm: "/v1/unsubscribe",
  },
  subscribers: {
    list: "/v1/subscribers",
    subscribe: "/v1/subscribers",
    delete: (id: string) => `/v1/subscribers/${id}`,
  },
  queries: {
    list: "/v1/queries",
    create: "/v1/queries",
    detail: (id: string) => `/v1/queries/${id}`,
    update: (id: string) => `/v1/queries/${id}`,
    delete: (id: string) => `/v1/queries/${id}`,
  },
  settings: {
    list: "/v1/settings",
    upsert: "/v1/settings",
    getByKey: (key: string) => `/v1/settings/${key}`,
    getPublicByKey: (key: string) => `/v1/settings/public/${key}`,
    update: (key: string) => `/v1/settings/${key}`,
  },
  analytics: {
    // Feeds the "Visitor Analytics" / "Top Viewed Products" cards on the
    // admin dashboard — see usePageViewTracker.ts on the storefront side.
    pageView: "/v1/analytics/page-view",
    // PHASE 04 - first-party visitor tracker: ONE batched endpoint for page views, durations and storefront events, see lib/visitorTracker.ts.
    collect: "/v1/analytics/collect",
    // MINI PHASE 14B - storefront product events (view / click / add-to-cart), see lib/productEventTracker.ts.
    productEvent: "/v1/analytics/product-event",
    // Admin Product List metrics (needs product_analytics.view): one batched request per page of products.
    productsSummary: "/v1/analytics/products/summary",
    // PHASE 05B/05C - Visitor Analytics dashboard (needs visitor_analytics.view). Phase 05A reporting API: overview (05B), traffic sources + audience (05C).
    visitorsOverview: "/v1/analytics/visitors/overview",
    visitorsTrafficSources: "/v1/analytics/visitors/traffic-sources",
    visitorsAudience: "/v1/analytics/visitors/audience",
    // PHASE 05D - page lists (popular / landing / exit, paged) and event analytics.
    visitorsPages: "/v1/analytics/visitors/pages",
    visitorsPagesLanding: "/v1/analytics/visitors/pages/landing",
    visitorsPagesExit: "/v1/analytics/visitors/pages/exit",
    visitorsEvents: "/v1/analytics/visitors/events",
    visitorsDataExport: "/v1/analytics/visitors/data-export",
    visitorsRetentionPreview: "/v1/analytics/visitors/retention/preview",
    visitorsRetentionCleanup: "/v1/analytics/visitors/retention/cleanup",
    visitorsManage: "/v1/analytics/visitors/manage",
    visitorManageDetail: (id: string) => `/v1/analytics/visitors/manage/visitors/${encodeURIComponent(id)}`,
    visitorManageDelete: (id: string) => `/v1/analytics/visitors/manage/visitors/${encodeURIComponent(id)}`,
    visitorsBulkDeletePreview: "/v1/analytics/visitors/manage/bulk-delete/preview",
    visitorsBulkDelete: "/v1/analytics/visitors/manage/bulk-delete",
    visitorsDataExportAudit: "/v1/analytics/visitors/data-export/audit",
  },
  // Customer questions & answers about products / categories
  questions: {
    public: "/v1/questions/public",
    list: "/v1/questions",
    detail: (id: string) => `/v1/questions/${id}`,
  },
  // REVIEWS & WISHLIST (Prompt 5–6)
  reviews: {
    // public: visible reviews + rating summary of a product
    forProduct: (productId: string) => `/v1/reviews/product/${productId}`,
    // customer: can I review this product? (verified completed purchase)
    eligibility: (productId: string) => `/v1/reviews/product/${productId}/eligibility`,
    create: "/v1/reviews",
    mine: "/v1/reviews/my",
    minePending: "/v1/reviews/my/pending",
    updateMine: (id: string) => `/v1/reviews/my/${id}`,
    addImages: (id: string) => `/v1/reviews/my/${id}/images`,
    removeImage: (id: string, imageId: string) => `/v1/reviews/my/${id}/images/${imageId}`,
    setImageStatus: (imageId: string) => `/v1/reviews/images/${imageId}/status`,
    // admin moderation
    adminList: "/v1/reviews",
    setVisibility: (id: string) => `/v1/reviews/${id}/visibility`,
    delete: (id: string) => `/v1/reviews/${id}`,
  },
  wishlist: {
    list: "/v1/wishlist",
    ids: "/v1/wishlist/ids",
    add: "/v1/wishlist",
    remove: (productId: string) => `/v1/wishlist/${productId}`,
  },
  // bikubuy RBAC FOUNDATION PHASE — database-driven roles/permissions.
  rbac: {
    me: "/v1/rbac/me",
    roles: "/v1/rbac/roles",
    roleDetail: (id: string) => `/v1/rbac/roles/${id}`,
    permissions: "/v1/rbac/permissions",
    setUserRole: (userId: string) => `/v1/rbac/users/${userId}/role`,
  },
} as const;

export default endpoints;
