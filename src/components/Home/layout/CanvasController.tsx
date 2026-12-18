"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { BuilderToCanvas, CanvasAction, CanvasToBuilder } from "./protocol";

// Runs inside the admin preview iframe only. It makes the page inert (no
// navigation, no add-to-cart, no newsletter submit), applies the builder's
// order / visibility instantly with plain DOM writes, and reports selection,
// toolbar clicks and drag-and-drop back to the parent builder.
export default function CanvasController() {
  const router = useRouter();

  useEffect(() => {
    const root = () => document.querySelector<HTMLElement>("[data-home-layout]");
    const frames = () =>
      Array.from(root()?.querySelectorAll<HTMLElement>(":scope > [data-frame-id]") ?? []);
    const post = (msg: CanvasToBuilder) => window.parent.postMessage(msg, window.location.origin);

    let last: Extract<BuilderToCanvas, { type: "layout" }> | null = null;
    const setAttr = (el: HTMLElement, k: string, v: string) => {
      if (el.getAttribute(k) !== v) el.setAttribute(k, v);
    };

    const apply = () => {
      const idx = new Map(last?.sections.map((s, i) => [s.id, i]) ?? []);
      frames().forEach((f) => {
        const id = f.dataset.frameId!;
        if (last) {
          const i = idx.get(id);
          if (i === undefined) {
            setAttr(f, "data-removed", "true");
          } else {
            f.removeAttribute("data-removed");
            if (f.style.order !== String(i)) f.style.order = String(i);
            setAttr(f, "data-hidden", String(!last.sections[i].enabled));
          }
          setAttr(f, "data-selected", String(id === last.selectedId));
        }
        const content = f.querySelector(":scope > .bf-content");
        setAttr(f, "data-empty", String(!!content && content.childElementCount === 0));
      });
    };

    const onMessage = (e: MessageEvent<BuilderToCanvas>) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const m = e.data;
      if (!m || typeof m !== "object") return;
      if (m.type === "layout") {
        last = m;
        apply();
      } else if (m.type === "refresh") {
        router.refresh();
      } else if (m.type === "scrollTo") {
        document
          .querySelector(`[data-frame-id="${CSS.escape(m.id)}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };

    // --- inert preview: capture every click/submit before the page sees it ---
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      const frame = t.closest<HTMLElement>("[data-frame-id]");
      const actionEl = t.closest<HTMLElement>("[data-action]");
      if (frame && actionEl) {
        post({
          type: "action",
          action: actionEl.dataset.action as CanvasAction,
          id: frame.dataset.frameId!,
        });
      } else if (frame) {
        post({ type: "select", id: frame.dataset.frameId! });
      }
    };
    const onSubmit = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    // --- drag-and-drop (native HTML5; the toolbar buttons are the fallback) ---
    let dragId: string | null = null;
    const clearDrop = () =>
      document
        .querySelectorAll("[data-drop]")
        .forEach((el) => el.removeAttribute("data-drop"));
    const endDrag = () => {
      dragId = null;
      clearDrop();
      document.body.classList.remove("bf-dragging");
    };
    const onDragStart = (e: DragEvent) => {
      const handle = (e.target as Element | null)?.closest("[data-drag-handle]");
      const frame = handle?.closest<HTMLElement>("[data-frame-id]");
      if (!handle || !frame) return;
      dragId = frame.dataset.frameId!;
      e.dataTransfer?.setData("text/plain", dragId);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      document.body.classList.add("bf-dragging");
    };
    const targetAt = (e: DragEvent) => {
      const frame = (e.target as Element | null)?.closest<HTMLElement>("[data-frame-id]");
      if (!frame || frame.dataset.frameId === dragId) return null;
      const r = frame.getBoundingClientRect();
      return { frame, position: e.clientY < r.top + r.height / 2 ? "before" : "after" } as const;
    };
    const onDragOver = (e: DragEvent) => {
      if (!dragId) return;
      e.preventDefault();
      const t = targetAt(e);
      clearDrop();
      if (t) t.frame.setAttribute("data-drop", t.position);
    };
    const onDrop = (e: DragEvent) => {
      if (!dragId) return;
      e.preventDefault();
      const t = targetAt(e);
      if (t) post({ type: "reorder", id: dragId, targetId: t.frame.dataset.frameId!, position: t.position });
      endDrag();
    };

    window.addEventListener("message", onMessage);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragend", endDrag);

    // Re-apply after router.refresh() replaces frame attributes / content.
    const target = root();
    let raf = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    });
    if (target) observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "data-hidden"] });
    apply();
    post({ type: "ready" });

    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("dragstart", onDragStart);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("dragend", endDrag);
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [router]);

  return null;
}
