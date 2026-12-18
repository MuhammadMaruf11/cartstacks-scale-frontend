/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useState } from "react";
import { AutoComplete, Input, Spin } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import { trackProductClick } from "@/lib/productEventTracker";
import { trackSearchEvent } from "@/lib/storefrontEvents";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/useDebounce";
import { useTranslation } from "@/hooks/useTranslation";
import { searchProducts } from "@/services/searchPublicService";

interface Props {
  className?: string;
  inputClassName?: string;
  ifPrefix?: boolean;
  ifSuffix?: boolean;
  placeholder?: string;
  /** "home" = reference-design look used by the Homepage header (English-only). */
  variant?: "default" | "home";
}

export default function SearchBox({ className, inputClassName, ifPrefix, ifSuffix, placeholder, variant = "default" }: Props) {
  const t = useTranslation();
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");
  const debouncedSearch = useDebounce(searchValue, 500);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["product-search", debouncedSearch],
    queryFn: () => searchProducts(debouncedSearch),
    enabled: debouncedSearch.trim().length > 0,
  });

  // PHASE 04 - one "search" event per settled term (with its result count). Never the typed-but-unfinished text: it waits for
  // the debounce AND the results; the tracker drops a repeat of the same term for a minute and refuses contact/payment-looking text.
  useEffect(() => {
    const term = debouncedSearch.trim();
    if (term.length >= 2 && !isFetching) trackSearchEvent(term, results.length);
  }, [debouncedSearch, isFetching, results.length]);

  const options = debouncedSearch.trim()
    ? results.map((product: any) => ({
        value: product.slug,
        label: (
            <div className="flex min-w-0 items-center gap-2 py-1">
            {product.thumbnail && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
            )}
            <span className="line-clamp-2 min-w-0 break-words text-sm">{product.name}</span>
          </div>
        ),
      }))
    : [];

  const handleSelect = (slug: string) => {
    // MINI PHASE 14B - opening a product from the search suggestions is a listing click-through.
    trackProductClick(results.find((p: any) => p.slug === slug)?.id);
    router.push(`/products/${slug}`);
    setSearchValue("");
  };

  const submitSearch = () => {
    if (searchValue.trim()) router.push(`/products?search=${encodeURIComponent(searchValue)}`);
  };

  if (variant === "home") {
    return (
      <div
        className={`flex min-h-11 items-center overflow-hidden rounded-xl border border-border-subtle bg-white transition-shadow focus-within:border-primary/50 focus-within:shadow-[0_0_0_3px_rgb(236_79_17/0.12)] ${className ?? ""}`}
      >
        <AutoComplete
          className="min-w-0 flex-1"
          options={options}
          onSelect={handleSelect}
          onSearch={(value) => setSearchValue(value)}
          notFoundContent={
            isFetching ? (
              <Spin size="small" />
            ) : debouncedSearch.trim() ? (
              <span className="text-gray-400 text-sm">No products found</span>
            ) : null
          }
        >
          <Input
            variant="borderless"
            aria-label="Search products"
            placeholder={placeholder || "Search products..."}
            className="h-11 bg-transparent! px-3 text-sm! text-text-secondary!"
            onPressEnter={submitSearch}
          />
        </AutoComplete>
        <button
          type="button"
          onClick={submitSearch}
          aria-label="Search"
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center bg-primary px-4 text-white transition-colors hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white"
        >
          <SearchOutlined />
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      <AutoComplete
        className="w-full"
        options={options}
        onSelect={handleSelect}
        onSearch={(value) => setSearchValue(value)}
        notFoundContent={
          isFetching ? (
            <Spin size="small" />
          ) : debouncedSearch.trim() ? (
            <span className="text-gray-400 text-sm">No products found</span>
          ) : null
        }
      >
        <Input
          placeholder={placeholder || t("search")}
          prefix={ifPrefix && <SearchOutlined className="text-gray-400" />}
          suffix={ifSuffix && <SearchOutlined className="text-gray-400" />}
          className={inputClassName + " rounded-full py-2 px-4 bg-white text-black border-none"}
          allowClear
          onPressEnter={submitSearch}
        />
      </AutoComplete>
    </div>
  );
}
