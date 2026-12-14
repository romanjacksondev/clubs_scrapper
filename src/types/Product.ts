export interface Product {
  name: string;
  productUrl: string;
  imageUrl?: string | null;
  price: number;
  currency: string;
  /** True if at least one variant is in stock, false if explicitly sold out, null/undefined if unknown */
  inStock?: boolean | null;
  /** Canonical available adult sizes (e.g. ['S', 'M', 'L', 'XL']) */
  availableSizes?: string[];
}
