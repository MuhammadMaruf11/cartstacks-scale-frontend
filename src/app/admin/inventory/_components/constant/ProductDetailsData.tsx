export interface ProductVariant {
  barcode: string;
  color?: string;
  size: string;
  purchasePrice: number;
  sellingPrice: number;
  discountedSellingPrice: number;
  qty: number;
}

export interface StockBranchDetail {
  sl: number;
  branch: string;
  inQuantity: { total: string; variants: { size: string; barcode: string; qty: number }[] };
  outQuantity: { total: string; variants: { size: string; barcode: string; qty: number }[] };
  stockQuantity: { total: string; variants: { size: string; barcode: string; qty: number }[] };
}

export interface ProductDetailType {
  id: string;
  productDetails: {
    name: string;
    category: string;
    brand: string;
    unit: string;
    price: number;
    discount: number;
    image: string;
    variants: ProductVariant[];
  }[];
  stockDetails: StockBranchDetail[];
}

export const PRODUCT_DETAIL_DATA: ProductDetailType = {
  id: "1",
  productDetails: [
    {
      name: "2 Pes Dzeen Signature Baggy",
      category: "Combo Deals",
      brand: "Dzeen",
      unit: "Pics",
      price: 1349,
      discount: 0,
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=60",
      variants: [
        { barcode: "50350907", size: "M", purchasePrice: 0, sellingPrice: 2480, discountedSellingPrice: 1349, qty: 0 },
        { barcode: "50350911", size: "L", purchasePrice: 0, sellingPrice: 2480, discountedSellingPrice: 1349, qty: 0 },
        { barcode: "50350915", size: "XL", purchasePrice: 0, sellingPrice: 2480, discountedSellingPrice: 1349, qty: 0 },
        { barcode: "50350919", size: "XXL", purchasePrice: 0, sellingPrice: 2480, discountedSellingPrice: 1349, qty: 0 },
      ],
    }
  ],
  stockDetails: [
    {
      sl: 1,
      branch: "Dzeen",
      inQuantity: {
        total: "40 Pics",
        variants: [
          { size: "M", barcode: "50350907", qty: 10 },
          { size: "L", barcode: "50350911", qty: 10 },
          { size: "XL", barcode: "50350915", qty: 10 },
          { size: "XXL", barcode: "50350919", qty: 10 },
        ]
      },
      outQuantity: {
        total: "40 Pics",
        variants: [
          { size: "M", barcode: "50350907", qty: 10 },
          { size: "L", barcode: "50350911", qty: 10 },
          { size: "XL", barcode: "50350915", qty: 10 },
          { size: "XXL", barcode: "50350919", qty: 10 },
        ]
      },
      stockQuantity: {
        total: "0 Pics",
        variants: [
          { size: "M", barcode: "50350907", qty: 0 },
          { size: "L", barcode: "50350911", qty: 0 },
          { size: "XL", barcode: "50350915", qty: 0 },
          { size: "XXL", barcode: "50350919", qty: 0 },
        ]
      }
    }
  ]
};