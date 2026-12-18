export interface SubMenuItem {
  category_name: string;
  slug: string;
}
export interface MenuGroup {
  category_name: string;
  slug?: string;
  child_categories?: SubMenuItem[];
}

// Header category menu — recursive, any depth (see CategoriesService.findMenu).
export interface MenuItem {
  name: string;
  slug: string;
  children?: MenuItem[];
}
