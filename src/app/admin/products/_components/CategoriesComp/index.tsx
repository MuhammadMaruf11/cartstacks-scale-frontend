"use client";

import { useMemo, useState } from "react";
import { Button } from "antd";
import { useDebounce } from "@/hooks/useDebounce";
import { useCategoryAdminTree } from "@/hooks/useCategories";
import TableError from "@/app/admin/_components/ui/TableError";
import SearchNCreate from "@/app/admin/_components/common/SearchNCreate";
import { CategoryNode, asTree, flatten } from "@/lib/categoryTree";
import CategoryTable from "./CategoryTable";

// Keeps a node when it matches OR any descendant matches (so a deep match is
// always shown together with its whole path), at any depth.
const filterTree = (nodes: CategoryNode[], q: string): CategoryNode[] =>
  nodes.flatMap((n) => {
    const kids = filterTree(n.children ?? [], q);
    const hit = n.name.toLowerCase().includes(q) || n.slug.toLowerCase().includes(q);
    return hit || kids.length > 0 ? [{ ...n, children: hit ? n.children ?? [] : kids }] : [];
  });

const CategoriesContainer = () => {
  const [searchText, setSearchText] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const q = useDebounce(searchText, 300).trim().toLowerCase();

  const { data, isLoading, error, refetch } = useCategoryAdminTree();
  const tree = useMemo(() => asTree(data), [data]);
  const visible = useMemo(() => (q ? filterTree(tree, q) : tree), [tree, q]);
  const total = useMemo(() => flatten(tree).length, [tree]);

  // while searching, show every match's path expanded
  const expandedKeys = q ? flatten(visible).map((n) => n.id) : expanded;

  if (error) return <TableError onRetry={() => refetch()} />;

  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Categories</h1>
        <div className="admin-page-desc text-sm text-text-secondary/80">
          {total} categories across all levels — expand a row to see what is below it. Use
          “Add child” to nest a category at any depth.
        </div>
</div>
      </div>

      <div className="admin-card">
        <SearchNCreate
          searchText={searchText}
          onSearchChange={setSearchText}
          searchPlaceholder="Search categories..."
          url="/admin/products/categories/create"
          title="Category"
        />
        <div className="mb-3 flex gap-2">
          <Button size="small" onClick={() => setExpanded(flatten(tree).filter((n) => n.children?.length).map((n) => n.id))}>
            Expand all
          </Button>
          <Button size="small" onClick={() => setExpanded([])}>
            Collapse all
          </Button>
        </div>
        <CategoryTable
          tree={visible}
          isLoading={isLoading}
          expandedKeys={expandedKeys}
          onExpandedChange={setExpanded}
        />
      </div>
    </div>
  );
};

export default CategoriesContainer;
