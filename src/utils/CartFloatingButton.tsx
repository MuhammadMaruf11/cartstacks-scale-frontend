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
      className="fixed right-0 top-1/2 -translate-y-1/2 bg-primary text-white p-3 rounded-l-lg z-50 shadow-lg lg:flex hidden flex-col items-center"
    >
      <HiOutlineShoppingBag className="text-2xl" />
      <span className="text-xs font-bold">{items.length} ITEMS</span>
      <span className="text-xs">৳ {total.toFixed(2)}</span>
    </button>
  );
}
