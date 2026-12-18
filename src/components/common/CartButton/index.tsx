"use client";

import CartDrawer from "@/components/ui/CartDrawer";
import CartFloatingButton from "@/utils/CartFloatingButton";
import { useCartDrawerStore } from "@/store/cartDrawer.store";

const CartButton = () => {
  const { isOpen, open, close } = useCartDrawerStore();
  return (
    <>
      <CartFloatingButton onClick={open} />
      <CartDrawer isOpen={isOpen} onClose={close} />
    </>
  );
};

export default CartButton;
