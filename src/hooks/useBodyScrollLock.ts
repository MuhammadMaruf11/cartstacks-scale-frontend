"use client";

import { useEffect } from "react";

// Single, shared body scroll lock. Ref-counted so stacked overlays (e.g. the
// cart drawer + a quick view) don't unlock each other, and it restores the
// exact previous inline overflow value instead of blindly writing "unset".
let lockCount = 0;
let previousOverflow = "";

export function useBodyScrollLock(active: boolean = true) {
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    const body = document.body;
    if (lockCount === 0) {
      previousOverflow = body.style.overflow;
      body.style.overflow = "hidden";
    }
    lockCount += 1;
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) body.style.overflow = previousOverflow;
    };
  }, [active]);
}
