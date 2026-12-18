// Plain GET form (works without JS, keeps the page server-rendered).
// `hidden` carries other active filters (e.g. ?shop=… / ?brand=…) through a
// search so searching doesn't silently drop them. `page` is never carried.
export default function SearchBox({
  action,
  defaultValue,
  placeholder,
  hidden,
  className = "w-full max-w-md",
}: {
  action: string;
  defaultValue?: string;
  placeholder: string;
  hidden?: Record<string, string | undefined>;
  className?: string;
}) {
  return (
    <form action={action} method="get" role="search" className={`flex gap-2 ${className}`}>
      {Object.entries(hidden ?? {}).map(
        ([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />,
      )}
      <input
        type="search"
        name="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={120}
        className="w-full rounded-lg border border-border-subtle px-4 py-2 text-sm outline-none focus:border-primary"
      />
      <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white">
        Search
      </button>
    </form>
  );
}
