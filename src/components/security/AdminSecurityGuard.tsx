"use client";

import { useEffect, useState } from "react";

export default function AdminSecurityGuard() {
  const [isBlocked, setIsBlocked] = useState(false);

  useEffect(() => {
    const isLiveMode = process.env.NEXT_PUBLIC_APP_ENV === "live";

    if (!isLiveMode) return;

    // ১. রাইট ক্লিক ডিজেবল
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    // ২. কিবোর্ড শর্টকাট ব্লক
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "F12" ||
        (e.ctrlKey &&
          e.shiftKey &&
          (e.key === "I" || e.key === "J" || e.key === "C")) ||
        (e.ctrlKey && e.key === "U")
      ) {
        e.preventDefault();
        setIsBlocked(true);
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown);

    // ৩. Dynamic DevTools Detector
    const checkDevTools = () => {
      const widthThreshold = window.outerWidth - window.innerWidth > 200;
      const heightThreshold = window.outerHeight - window.innerHeight > 200;

      // DevTools ওপেন থাকলে ব্লক করবে, বন্ধ করলে অটোমেটিক আনব্লক করবে
      if (widthThreshold || heightThreshold) {
        setIsBlocked(true);
      } else {
        setIsBlocked(false);
      }
    };

    const interval = setInterval(checkDevTools, 500);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown);
      clearInterval(interval);
    };
  }, []);

  if (isBlocked) {
    return (
      <div className="fixed inset-0 z-999999 bg-secondary flex items-center justify-center text-white p-4">
        <div className="text-center p-8 bg-secondary/90 rounded-xl border border-slate-700 shadow-2xl max-w-md">
          <h1 className="text-2xl font-bold text-red-500 mb-2">
            Access Blocked!
          </h1>
          <p className="text-slate-300 text-sm mb-4">
            Developer tools and inspection are strictly prohibited in live
            production mode. Please close inspect/DevTools to continue.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="bg-primary hover:bg-primary/90 px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  return null;
}
