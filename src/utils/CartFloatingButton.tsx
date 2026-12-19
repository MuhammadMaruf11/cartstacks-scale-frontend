"use client";
import { useCartStore } from "@/store/cart.store";
import { HiOutlineShoppingBag } from "react-icons/hi";

export default function CartFloatingButton({
  onClick,
}: {
  onClick: () => void;
}) {
  const items = useCartStore((state) => state.items);
  const total = items.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );

  return (
    <button
      onClick={onClick}
      type="button"
      aria-label={`Open cart with ${items.length} ${items.length === 1 ? "item" : "items"}, subtotal ৳${total.toLocaleString("en-BD")}`}
      className="fixed right-4 bottom-[calc(var(--mobile-nav-height)+1rem)] z-50 hidden min-h-14 items-center gap-3 rounded-full border border-white/15 bg-primary px-5 py-3 text-white shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:flex"
    >
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15"><HiOutlineShoppingBag aria-hidden="true" className="text-xl" /><span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-primary">{items.length > 99 ? "99+" : items.length}</span></span>
      <span className="flex flex-col items-start leading-tight"><span className="text-xs font-semibold">View cart</span><span className="text-[11px] text-white/80">৳ {total.toLocaleString("en-BD")}</span></span>
    </button>
  );
}
