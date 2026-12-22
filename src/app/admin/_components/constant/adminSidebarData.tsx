import { CgProductHunt } from "react-icons/cg";
import { GrDashboard, GrStatusDisabledSmall } from "react-icons/gr";
import {
  MdAdminPanelSettings,
  MdBackup,
  MdDashboardCustomize,
  MdInventory,
  MdPermMedia,
  MdTune,
  MdWeb,
} from "react-icons/md";
import {
  FiUsers,
  FiBarChart2,
  FiDollarSign,
  FiShoppingCart,
} from "react-icons/fi";
import { BiHome, BiShieldQuarter } from "react-icons/bi";
import { RESTORE_REHEARSAL_UI_ENABLED } from "@/lib/featureFlags";

export interface SidebarItem {
  icon: React.ReactNode;
  name: string;
  path: string;
  activeBase?: string;
  permission?: string;
  superAdminOnly?: boolean;
  /** Optional backend registry id; presentation only, never authorization. */
  moduleId?: string;
  children?: {
    icon?: React.ReactNode;
    name: string;
    path: string;
    permission?: string;
    superAdminOnly?: boolean;
    moduleId?: string;
    /** 11EK: visible when the user holds AT LEAST ONE of these keys (e.g. Create Order: orders.create OR orders.import). */
    anyPermission?: string[];
  }[];
}

export const ADMIN_SIDEBAR_DATA: SidebarItem[] = [
  // --- Core & Dashboard ---
  {
    icon: <GrDashboard />,
    name: "Dashboard",
    path: "/admin/dashboard",
  },
  {
    icon: <BiHome />,
    name: "View Site",
    path: "/",
  },
  {
    icon: <MdDashboardCustomize />,
    name: "Homepage Builder",
    path: "/admin/homepage-builder",
  },

  // --- Catalog & Products ---
  {
    icon: <CgProductHunt />,
    name: "Products",
    path: "/admin/products/list",
    activeBase: "/admin/products",
    children: [
      { name: "Product List", path: "/admin/products/list" },
      { name: "Add Product", path: "/admin/products/create" },
      {
        name: "Bulk Upload",
        path: "/admin/products/bulk-upload",
        permission: "products.import",
      },
      { name: "Categories", path: "/admin/products/categories" },
      {
        name: "Attribute Groups",
        path: "/admin/products/attribute-categories",
      },
      { name: "Attributes", path: "/admin/products/attributes" },
      { name: "Size Charts", path: "/admin/products/size-charts" },
      {
        name: "Brands",
        path: "/admin/products/brands",
        permission: "brands.view",
      },
      {
        name: "Shops",
        path: "/admin/products/stores",
        permission: "stores.view",
      },
      {
        name: "Reviews",
        path: "/admin/products/reviews",
        permission: "reviews.view",
      },
      {
        name: "Questions",
        path: "/admin/products/questions",
        permission: "questions.view",
      },
      {
        name: "Best Selling",
        path: "/admin/products/best-selling",
        permission: "products.manage_best_selling",
      },
    ],
  },

  // --- Media Center ---
  {
    icon: <MdPermMedia />,
    name: "Media Center",
    path: "/admin/media",
    permission: "media.view",
  },

  // --- Inventory Management ---
  {
    icon: <MdInventory />,
    name: "Inventory",
    path: "/admin/inventory",
    permission: "inventory.view",
    children: [
      { name: "Stock Management", path: "/admin/inventory/stock" },
      { name: "Stock History", path: "/admin/inventory/history" },
    ],
  },

  // --- Orders & Sales ---
  {
    icon: <GrStatusDisabledSmall />,
    name: "Order Management",
    path: "/admin/sales",
    children: [
      {
        name: "All Orders",
        path: "/admin/sales/orders",
        permission: "orders.view",
      },
      // 11EK: same rule as the Create Order page itself (canCreate || canImport): website orders need orders.create, other platforms orders.import.
      {
        name: "Create Order",
        path: "/admin/sales/orders/create",
        anyPermission: ["orders.create", "orders.import"],
      },
      {
        name: "Bulk CSV Orders",
        path: "/admin/sales/orders/bulk-csv",
        permission: "orders.import",
      },
      // PHASE 08B: historical order import (Phase 08A API; every route needs orders.import).
      {
        name: "Historical Order Import",
        path: "/admin/sales/orders/historical-import",
        permission: "orders.import",
      },
      // 11EK: the per-status entries (Pending to Refunds, Deleted) are filters of All Orders; their old URLs redirect there. 12CF restored this
      // after the entries had crept back into the sidebar.
      {
        name: "Order Offloading",
        path: "/admin/sales/orders/offloading",
        permission: "orders.offload",
      },
      // PHASE 09A: export-only CSV archive of historical orders (own permission, sensitive, not granted to Staff by default).
      {
        name: "Order CSV Archive",
        path: "/admin/sales/orders/csv-archive",
        permission: "orders.csv_archive",
      },
      { name: "Invoices", path: "/admin/sales/invoices", permission: "invoices.view" },
    ],
  },

  // --- Abandoned-cart recovery (own permission; hidden without abandoned_carts.view) ---
  {
    icon: <FiShoppingCart />,
    name: "Abandoned Carts",
    path: "/admin/abandoned-carts",
    permission: "abandoned_carts.view",
    moduleId: "abandoned_carts",
  },

  // --- Incomplete-checkout recovery (Phase 10B; own permission; hidden without incomplete_checkouts.view) ---
  {
    icon: <FiShoppingCart />,
    name: "Incomplete Checkouts",
    path: "/admin/incomplete-checkouts",
    permission: "incomplete_checkouts.view",
    moduleId: "incomplete_checkouts",
  },

  // --- Visitor analytics (Phase 05B; own permission; hidden without visitor_analytics.view) ---
  {
    icon: <FiBarChart2 />,
    name: "Visitor Analytics",
    path: "/admin/visitor-analytics",
    permission: "visitor_analytics.view",
  },

  // --- Customers & Reports ---
  {
    icon: <FiUsers />,
    name: "Customers",
    path: "/admin/customers",
  },
  {
    icon: <FiBarChart2 />,
    name: "Reports",
    path: "/admin/reports",
  },

  // --- Accounting ---
  {
    icon: <FiDollarSign />,
    name: "Accounting",
    path: "/admin/accounting",
    permission: "accounting.view",
    children: [
      { name: "Overview", path: "/admin/accounting" },
      { name: "Sales", path: "/admin/accounting/sales" },
      { name: "Collections", path: "/admin/accounting/collections" },
      { name: "Transactions", path: "/admin/accounting/transactions" },
      { name: "Expenses", path: "/admin/accounting/expenses" },
      { name: "Cash & bank", path: "/admin/accounting/cash-bank" },
    ],
  },

  // --- Roles & Access Control ---
  {
    icon: <MdAdminPanelSettings />,
    name: "Roles & Accounts",
    path: "/admin/settings/accounts",
    children: [
      {
        icon: <FiUsers />,
        name: "Accounts",
        path: "/admin/settings/accounts",
        permission: "accounts.view",
      },
      {
        icon: <BiShieldQuarter />,
        name: "Roles & Permissions",
        path: "/admin/settings/roles",
        permission: "roles.view",
      },
    ],
  },

  // --- Page Setup & CMS ---
  {
    icon: <MdWeb />,
    name: "Page Settings",
    path: "/admin/settings",
    children: [
      { name: "Header Setup", path: "/admin/settings/header-setup" },
      { name: "Footer Setup", path: "/admin/settings/footer-setup" },
      { name: "Coupon Setup", path: "/admin/settings/coupon" },
      { name: "Delivery Charge", path: "/admin/settings/delivery-charge" },
      { name: "Payment Gateway", path: "/admin/settings/payment-gateway" },
      { name: "Subscribers", path: "/admin/settings/subscribers" },
      { name: "Newsletter", path: "/admin/settings/newsletter", moduleId: "newsletter" },
      { name: "Popup Setup", path: "/admin/settings/popup-modal" },
      { name: "Flash Sale", path: "/admin/settings/flash-sale" },
      { name: "Campaign", path: "/admin/settings/campaign" },
      { name: "Banner Setup", path: "/admin/settings/banner" },
      { name: "Product Sections", path: "/admin/settings/product-sections" },
      { name: "Contact Form", path: "/admin/settings/contact-form" },
      { name: "Contact Address", path: "/admin/settings/contact-address" },
      { name: "Contact Message", path: "/admin/settings/contact-message" },
      { name: "FAQ Management", path: "/admin/settings/queries-setup" },
      { name: "About Setup", path: "/admin/settings/about-setup" },
      { name: "Policy Setup", path: "/admin/settings/policy-setup" },
    ],
  },

  // --- System & Global Site Settings ---
  {
    icon: <MdTune />,
    name: "Site Settings",
    path: "/admin/settings",
    children: [
      { name: "Basic Information", path: "/admin/settings/basic-information" },
      { name: "Invoice Business", path: "/admin/settings/invoice-business" },
      {
        name: "Ecommerce Tracking",
        path: "/admin/settings/ecommerce-tracking",
      },
      { name: "Theme Colors", path: "/admin/settings/theme-colors", superAdminOnly: true },
      {
        name: "Social Media Settings",
        path: "/admin/settings/social-media-link",
      },
      { name: "Global SEO", path: "/admin/settings/seo-setup" },
      { name: "Cookies Agreement", path: "/admin/settings/cookies-agreement" },
      { name: "Custom Script", path: "/admin/settings/custom-script" },
      {
        name: "Duplicate Order Block",
        path: "/admin/settings/duplicate-order-block",
      },
      { name: "Order Numbering", path: "/admin/settings/order-numbering" },
      { name: "Platform Features", path: "/admin/settings/platform-features", permission: "platform.features.view" },
      { name: "Integration Credentials", path: "/admin/settings/integration-credentials", superAdminOnly: true },
    ],
  },

  // --- Maintenance / Database ---
  {
    icon: <MdBackup />,
    name: "Database Backup",
    path: "/admin/settings/backups",
    children: [
      { name: "Backup History", path: "/admin/settings/backups", permission: "system.db_backup" },
      { name: "Full Database Backup", path: "/admin/settings/database-backup", permission: "system.db_backup" },
      ...(RESTORE_REHEARSAL_UI_ENABLED
        ? [{ name: "Database Restore Rehearsal", path: "/admin/settings/restore-rehearsal", permission: "system.db_restore_rehearsal" }]
        : []),
    ],
  },
];
