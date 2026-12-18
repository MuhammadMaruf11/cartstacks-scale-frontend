/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Modal } from "antd";
import Image from "next/image";
import Link from "next/link";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import {
  readDismissedPopupId,
  rememberDismissedPopup,
  shouldShowPublicPopup,
} from "@/lib/popupGuard";

// Popups closed during this page's lifetime. Kept in memory as well as in sessionStorage, so a closed popup
// can not come back (e.g. after the shell remounts) even when sessionStorage is unavailable.
const dismissedInMemory = new Set<string>();

// Fetches whichever PopupModal is currently active (isActive + within its
// startsAt/endsAt window, checked server-side) and shows it once per
// browser session — mounted globally so it can appear on any public page.
// It never shows in the Homepage Builder preview (see lib/popupGuard).
export default function PublicPopupModal() {
  const pathname = usePathname();
  const [popup, setPopup] = useState<any | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [inFrame, setInFrame] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInFrame(window.self !== window.top);
    } catch {
      setInFrame(true); // a cross-origin parent: we are embedded
    }
  }, []);

  const allowed = shouldShowPublicPopup({ pathname, inFrame });

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    clientApi
      .get(endpoints.popupModal.active)
      .then(({ data }) => {
        const record = data?.data ?? data;
        if (cancelled || !record?.id) return;
        if (
          dismissedInMemory.has(record.id) ||
          readDismissedPopupId() === record.id
        )
          return;
        setPopup(record);
        setIsOpen(true);
      })
      .catch(() => {
        // No active popup configured — fail silently, this is expected most of the time.
      });
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  // Close FIRST, remember afterwards: a storage failure must never keep the popup on screen.
  const handleClose = () => {
    setIsOpen(false);
    if (popup?.id) {
      dismissedInMemory.add(popup.id);
      rememberDismissedPopup(popup.id);
    }
  };

  if (!allowed || !popup) return null;

  return (
    <Modal
      getContainer={() =>
        document.querySelector<HTMLElement>("[data-storefront-theme]") ??
        document.body
      }
      open={isOpen}
      onCancel={handleClose}
      footer={null}
      centered
      width={480}
      closable
      mask={{ closable: true }}
      keyboard
    >
      <div className="text-center space-y-4 pt-4">
        {popup.image && (
          <div className="relative w-full aspect-video">
            <Image
              src={popup.image}
              alt={popup.title ?? "Promotion"}
              fill
              className="object-cover rounded-lg"
            />
          </div>
        )}
        {popup.title && <h2 className="text-xl font-bold">{popup.title}</h2>}
        {popup.content && <p className="text-gray-600">{popup.content}</p>}
        {popup.link && (
          <Link
            href={popup.link}
            onClick={handleClose}
            className="inline-block bg-black! text-white! px-6 py-2.5 rounded-lg font-medium"
          >
            Shop Now
          </Link>
        )}
        <div>
          <button
            type="button"
            onClick={handleClose}
            className="text-sm text-gray-500 underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
