export interface SubMenuItem {
  name: string;
  slug: string;
}
export interface MenuGroup {
  title: string;
  slug?: string;
  items?: SubMenuItem[];
}

export interface MenuItem {
  name: string;
  slug: string;
  groups?: MenuGroup[];
  children?: SubMenuItem[];
}

export const MENU_ITEMS: MenuItem[] = [
  {
    name: "COMBO DEALS",
    slug: "combo-deals",
    groups: [
      {
        title: "PAJAMA",
        slug: "pajama",
        items: []
      },
      {
        title: "LOW CUT COMBO",
        slug: "low-cut-combo",
        items: [
          {
            name: "KUCHI LOW CUT BAGGY COMBO",
            slug: "kuchi-low-cut-baggy-combo",
          },
          { name: "THREE STEP COMBO", slug: "three-step-combo" },
          { name: "ELITE DUO", slug: "elite-duo" },
        ],
      },
      {
        title: "T-SHIRT",
        slug: "t-shirt",
        items: [{ name: "DROPSHOLDER", slug: "dropsholder-t-shirts" }],
      },
      {
        title: "BAGGY",
        slug: "baggy",
        items: []
      },
    ],
  },
  {
    name: "WINTER FASHION",
    slug: "winter-fashion",
    groups: [
      { title: "JACKETS", slug: "jackets", items: [] },
      {
        title: "HOODIE",
        slug: "hoodie",
        items: [
          { name: "CUSTOM PRINT HOODIE", slug: "custom-print-hoodie" },
          { name: "BOLD HOODIE", slug: "bold-hoodie" },
        ],
      },
      {
        title: "HALF ZIPPER SWEATER",
        slug: "half-zipper-sweater",
        items: [],
      },
      {
        title: "SWEATSHIRT",
        slug: "sweatshirt",
        items: [],
      },
    ],
  },
  {
    name: "SHIRTS",
    slug: "shirts",
    groups: [
      {
        title: "FULL SLEEVE SHIRT",
        slug: "full-sleeve-shirt",
        items: [{ name: "CHECK SHIRT", slug: "check-shirt" }],
      },
      {
        title: "HALF SHIRT",
        slug: "half-shirt",
        items: [],
      },
    ],
  },
  {
    name: "PANTS",
    slug: "pants",
    groups: [
      {
        title: "LOW CUT BAGGY",
        slug: "low-cut-baggy",
        items: [
          { name: "SOLID", slug: "solid" },
          { name: "TRIPOL EDITION BAGGY", slug: "tripol-edition-baggy" },
          { name: "DOUBLE FLOW BAGGY", slug: "double-flow-baggy" },
          { name: "KUCCHI LOW CUT BAGGY", slug: "kucchi-low-cut-baggy" },
        ],
      },
      {
        title: "MEN'S PAJAMA",
        slug: "mens-pajama",
        items: [{ name: "BOOTCUT", slug: "bootcut" }],
      },
      {
        title: "CARGO BAGGY",
        slug: "cargo-baggy",
        items: [],
      },
      {
        title: "BAGGY",
        slug: "baggy",
        items: [
          { name: "UPER PANEL", slug: "uper-panel" },
          { name: "EXPORT BAGGY", slug: "export-baggy" },
          { name: "FORMAL", slug: "formal" },
          { name: "BOOTCUT", slug: "bootcut" },
        ],
      },
      {
        title: "CARGO",
        slug: "cargo",

        items: [],
      },
      {
        title: "FORMAL",
        slug: "formal",
        items: [],
      },
      {
        title: "POLO T-SHIRT",
        slug: "polo-t-shirt",
        items: [],
      },
    ],
  },
  {
    name: "T-SHIRTS",
    slug: "t-shirts",
    groups: [
      {
        title: "DROPSHOLDER T-SHIRTS",
        slug: "dropsholder-t-shirts",
        items: [],
      },
      {
        title: "POLO SHIRT",
        slug: "polo-shirt",
        items: [],
      },
      {
        title: "ZIPPER POLO",
        slug: "zipper-polo",
        items: [],
      },
      {
        title: "US POLO SHIRT",
        slug: "us-polo-shirt",
        items: [],
      },
      {
        title: "JERSEY",
        slug: "jersey",
        items: [],
      },
      {
        title: "OLD MONEY POLO",
        slug: "old-money-polo",
        items: [],
      },
    ],
  },
  {
    name: "ACCESSORIES",
    slug: "accessories",
    groups: [
      {
        title: "WATCH",
        slug: "watch",
        items: [],
      },
    ],
  },
  {
    name: "WOMEN'S COLLECTION",
    slug: "womens-collection",
    groups: [
      {
        title: "FORMAL SETS",
        slug: "formal-sets",
        items: [],
      },
    ],
  },
];
