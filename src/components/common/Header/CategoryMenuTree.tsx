import Link from "next/link";
import { MenuItem } from "@/types";

// Renders a category branch of ANY depth: each level indents under its parent.
// (The header menu used to hardcode exactly category → group → item.)
export function CategoryMenuTree({ nodes, depth = 0 }: { nodes: MenuItem[]; depth?: number }) {
  if (!nodes.length) return null;
  return (
    <ul className={depth === 0 ? "space-y-2" : "mt-1 ml-3 space-y-1 border-l border-white/20 pl-3"}>
      {nodes.map((n) => (
        <li key={n.slug}>
          <Link
            href={`/categories/${n.slug}`}
            className="text-gray-400 hover:text-white transition text-sm uppercase"
          >
            {n.name}
          </Link>
          {n.children && n.children.length > 0 && (
            <CategoryMenuTree nodes={n.children} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}
