// src/app/admin/_components/ui/SearchNCreate.tsx
import { Input } from "antd";
import Link from "next/link";
import { CgSearch, CgAdd } from "react-icons/cg";

interface SearchNCreateProps {
  searchText: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  title: string;
  url: string;
}

export default function SearchNCreate({
  searchText,
  onSearchChange,
  searchPlaceholder = "Search...",
  title,
  url,
}: SearchNCreateProps) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
        <div className="w-full sm:w-64">
          <Input
            placeholder={searchPlaceholder}
            value={searchText}
            onChange={(e) => onSearchChange(e.target.value)}
            size="large"
            prefix={<CgSearch className="text-text-muted mr-2 text-lg" />}
            className="rounded-lg"
            allowClear
          />
        </div>
      </div>
      <div className="flex gap-2">
        <Link
          href={url}
          className="admin-btn admin-btn-primary"
        >
          <CgAdd className="w-5 h-5 mr-1.5" />
          Add New {title}
        </Link>
      </div>
    </div>
  );
}
