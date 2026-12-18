/* eslint-disable @typescript-eslint/no-explicit-any */
export interface CategoryPayload {
  id?: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  // Transient — a File/UploadFile the admin just picked, not a real
  // persisted field. See schemas/categorySchema.ts.
  imageFile?: any;
  parentId?: string | null;
  isActive?: boolean;
  sortOrder?: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  parent?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  children?: CategoryPayload[];
  createdAt?: string;
  updatedAt?: string;
}

