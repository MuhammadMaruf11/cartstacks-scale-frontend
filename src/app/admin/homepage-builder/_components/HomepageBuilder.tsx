/* eslint-disable react-hooks/immutability */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Modal, Segmented, Spin, Tag } from "antd";
import toast from "react-hot-toast";
import { notify } from "@/lib/notify";
import {
  MdAdd,
  MdOpenInNew,
  MdPublish,
  MdSave,
  MdTabletMac,
  MdSmartphone,
  MdDesktopWindows,
} from "react-icons/md";
import {
  duplicateSection,
  createSection,
  SECTION_DEFS,
} from "@/components/Home/layout/registry";
import {
  HOME_PREVIEW_PATH,
  type HomeSectionInstance,
  type HomeSectionSettings,
  type HomeSectionType,
} from "@/components/Home/layout/types";
import type {
  BuilderToCanvas,
  CanvasToBuilder,
} from "@/components/Home/layout/protocol";
import {
  LayoutConflictError,
  loadLayouts,
  publishLayout,
  saveDraft,
  touchSession,
  legacySectionLayoutId,
  type LegacyProductSection,
  type LoadedLayouts,
} from "@/services/homeLayoutAdminService";
import AddSectionModal, { type InsertPosition } from "./AddSectionModal";
import SectionEditor from "./SectionEditor";
import SectionOutline from "./SectionOutline";
import { createSingleFlightGate, type SingleFlightGate } from "@/lib/singleFlight";

const DEVICES = {
  desktop: { label: "Desktop", width: "100%", icon: <MdDesktopWindows /> },
  tablet: { label: "Tablet", width: "820px", icon: <MdTabletMac /> },
  mobile: { label: "Mobile", width: "390px", icon: <MdSmartphone /> },
} as const;
type Device = keyof typeof DEVICES;

const snap = (s: HomeSectionInstance[]) => JSON.stringify(s);

export default function HomepageBuilder() {
  const [boot, setBoot] = useState<{
    state: "loading" | "ready" | "error";
    error?: string;
  }>({
    state: "loading",
  });
  const [sections, setSections] = useState<HomeSectionInstance[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [device, setDevice] = useState<Device>("desktop");
  const [busy, setBusy] = useState<null | "save" | "publish">(null);

  // Persisted references
  const [savedSnap, setSavedSnap] = useState("[]");
  const [publishedSnap, setPublishedSnap] = useState<string | null>(null);
  const [baseRevision, setBaseRevision] = useState(0);
  const [source, setSource] = useState<LoadedLayouts["source"]>("default");
  const [legacy, setLegacy] = useState<LegacyProductSection[]>([]);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const loadGate = useRef<SingleFlightGate | null>(null);
  const saveGate = useRef<SingleFlightGate | null>(null);
  const publishGate = useRef<SingleFlightGate | null>(null);
  if (!loadGate.current) loadGate.current = createSingleFlightGate();
  if (!saveGate.current) saveGate.current = createSingleFlightGate();
  if (!publishGate.current) publishGate.current = createSingleFlightGate();
  const [frameReady, setFrameReady] = useState(false);
  const [frameKey, setFrameKey] = useState(0);

  const dirty = boot.state === "ready" && snap(sections) !== savedSnap;
  const unpublished =
    boot.state === "ready" &&
    (publishedSnap === null || snap(sections) !== publishedSnap);

  // ---------- load ----------
  const load = useCallback((signal?: AbortSignal) => loadGate.current!.run(async () => {
    setBoot({ state: "loading" });
    try {
      const r = await loadLayouts(signal);
      if (signal?.aborted) return;
      setSections(r.working.sections);
      setSavedSnap(snap(r.working.sections));
      setPublishedSnap(r.published ? snap(r.published.sections) : null);
      setBaseRevision(r.draftRevision);
      setSource(r.source);
      setLegacy(r.legacySections);
      setSelectedId(null);
      setBoot({ state: "ready" });
    } catch (err: any) {
      if (signal?.aborted) return;
      setBoot({
        state: "error",
        error:
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load the layout",
      });
    }
  }), []);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    // Deferring one microtask lets Strict Mode's development-only setup/cleanup
    // pass cancel before the initial network work begins.
    queueMicrotask(() => {
      if (active) void load(controller.signal);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [load]);

  // warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // ---------- talk to the preview iframe ----------
  const toCanvas = useCallback((msg: BuilderToCanvas) => {
    iframeRef.current?.contentWindow?.postMessage(msg, window.location.origin);
  }, []);

  useEffect(() => {
    if (!frameReady) return;
    toCanvas({
      type: "layout",
      sections: sections.map((s) => ({ id: s.id, enabled: s.enabled })),
      selectedId,
    });
  }, [sections, selectedId, frameReady, toCanvas]);

  // ---------- state helpers ----------
  const move = useCallback((id: string, dir: -1 | 1) => {
    setSections((prev) => {
      const i = prev.findIndex((s) => s.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }, []);

  const moveTo = useCallback(
    (id: string, targetId: string, position: "before" | "after") => {
      setSections((prev) => {
        if (id === targetId) return prev;
        const item = prev.find((s) => s.id === id);
        if (!item) return prev;
        const rest = prev.filter((s) => s.id !== id);
        const t = rest.findIndex((s) => s.id === targetId);
        if (t < 0) return prev;
        rest.splice(position === "before" ? t : t + 1, 0, item);
        return rest;
      });
    },
    [],
  );

  const toggle = useCallback((id: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    );
  }, []);

  // Saves the draft and, when asked, reloads the preview's server render
  // (needed whenever a section's CONTENT changes: add / duplicate / edit).
  const persist = useCallback(
    (
      next: HomeSectionInstance[],
      opts: { refresh: boolean; quiet?: boolean; force?: boolean },
    ) => {
      if (!opts.force && snap(next) === savedSnap) return Promise.resolve(true);
      if (saveGate.current!.busy) {
        notify.info("A draft save is already in progress. Please wait before saving again.");
        return Promise.resolve(false);
      }
      setBusy("save");
      return saveGate.current!.run(async () => {
        try {
          await touchSession();
          const saved = await saveDraft(next, baseRevision, {
            force: opts.force,
          });
          setBaseRevision(saved.revision);
          setSavedSnap(snap(next));
          if (!opts.quiet) toast.success("Draft saved");
          if (opts.refresh) toCanvas({ type: "refresh" });
          return true;
        } catch (err: any) {
          if (err instanceof LayoutConflictError) {
            Modal.confirm({
              title: "Draft changed elsewhere",
              content:
                "Someone else saved a newer draft after you opened the builder. Overwrite it with your version, or reload theirs (your unsaved changes are lost).",
              okText: "Overwrite with mine",
              cancelText: "Reload theirs",
              onOk: () => persist(next, { ...opts, force: true }),
              onCancel: () => void load(),
            });
          } else {
            toast.error(
              err?.response?.data?.message ||
                err?.message ||
                "Could not save the draft",
            );
          }
          return false;
        } finally {
          setBusy(null);
        }
      });
    },
    [baseRevision, toCanvas, load, savedSnap],
  );

  const edit = useCallback(
    (id: string) => {
      setSelectedId(id);
      setEditingId(id);
      toCanvas({ type: "scrollTo", id });
    },
    [toCanvas],
  );

  const duplicate = useCallback(
    async (id: string) => {
      const i = sections.findIndex((s) => s.id === id);
      if (i < 0) return;
      if (!SECTION_DEFS[sections[i].type].allowMultiple) {
        notify.info(SECTION_DEFS[sections[i].type].multipleNote || "Only one of this section makes sense.");
        return;
      }
      const copy = duplicateSection(sections[i]);
      const next = [...sections];
      next.splice(i + 1, 0, copy);
      setSections(next);
      setSelectedId(copy.id);
      await persist(next, { refresh: true });
    },
    [sections, persist],
  );

  const remove = useCallback(
    (id: string) => {
      const s = sections.find((x) => x.id === id);
      if (!s) return;
      Modal.confirm({
        title: `Remove “${SECTION_DEFS[s.type].label}” from the Homepage?`,
        content:
          "This only removes it from the layout. The products, categories, shops, banners and campaigns it shows are not deleted. You can add it again any time.",
        okText: "Remove",
        okButtonProps: { danger: true },
        onOk: async () => {
          const next = sections.filter((x) => x.id !== id);
          const prevSections = sections;
          setSections(next);
          setSelectedId((cur) => (cur === id ? null : cur));
          setEditingId((cur) => (cur === id ? null : cur));
          // Saved as a draft right away (like add / duplicate / edit); the live page changes only on Publish.
          const ok = await persist(next, { refresh: false, quiet: true });
          if (ok) toast.success("Section removed (draft saved)");
          else setSections(prevSections);
        },
      });
    },
    [sections, persist],
  );

  const add = useCallback(
    async (type: HomeSectionType, position: InsertPosition) => {
      const created = createSection(type);
      const next = [...sections];
      if (position === "start") next.unshift(created);
      else if (position.startsWith("after:")) {
        const i = next.findIndex((s) => s.id === position.slice(6));
        next.splice(i < 0 ? next.length : i + 1, 0, created);
      } else next.push(created);
      setSections(next);
      setSelectedId(created.id);
      setAddOpen(false);
      const ok = await persist(next, { refresh: true });
      if (ok) {
        // Open it straight away so the new section can be named and configured, and is easy to find.
        setEditingId(created.id);
        setTimeout(() => toCanvas({ type: "scrollTo", id: created.id }), 900);
      }
    },
    [sections, persist, toCanvas],
  );

  // Product Sections made in Settings → Product Sections become real builder sections.
  const importLegacy = useCallback(
    async (l: LegacyProductSection, position: InsertPosition) => {
      const created = createSection("product-section", {
        title: l.title || "Product Section",
        source: l.filterType === "subcategory" || l.filterType === "childCategory" ? "category" : l.filterType,
        categoryId: l.categoryId ?? null,
      });
      created.id = legacySectionLayoutId(l.id);
      if (sections.some((x) => x.id === created.id)) {
        notify.info("This Product Section is already on the Homepage.");
        return;
      }
      const next = [...sections];
      if (position === "start") next.unshift(created);
      else if (position.startsWith("after:")) {
        const i = next.findIndex((x) => x.id === position.slice(6));
        next.splice(i < 0 ? next.length : i + 1, 0, created);
      } else next.push(created);
      setSections(next);
      setSelectedId(created.id);
      setAddOpen(false);
      if (await persist(next, { refresh: true })) {
        toast.success(`“${created.settings.title}” added to the Homepage draft`);
        setTimeout(() => toCanvas({ type: "scrollTo", id: created.id }), 900);
      }
    },
    [sections, persist, toCanvas],
  );

  const importable = useMemo(
    () => legacy.filter((l) => !sections.some((x) => x.id === legacySectionLayoutId(l.id))),
    [legacy, sections],
  );

  const applySettings = useCallback(
    async (id: string, settings: HomeSectionSettings) => {
      const next = sections.map((s) => (s.id === id ? { ...s, settings } : s));
      setSections(next);
      const ok = await persist(next, { refresh: true });
      if (ok) setEditingId(null);
    },
    [sections, persist],
  );

  // ---------- messages coming back from the preview ----------
  useEffect(() => {
    const onMessage = (e: MessageEvent<CanvasToBuilder>) => {
      if (e.origin !== window.location.origin) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      const m = e.data;
      if (!m || typeof m !== "object") return;
      if (m.type === "ready") setFrameReady(true);
      else if (m.type === "select") setSelectedId(m.id);
      else if (m.type === "reorder") moveTo(m.id, m.targetId, m.position);
      else if (m.type === "action") {
        setSelectedId(m.id);
        if (m.action === "up") move(m.id, -1);
        else if (m.action === "down") move(m.id, 1);
        else if (m.action === "toggle") toggle(m.id);
        else if (m.action === "edit") edit(m.id);
        else if (m.action === "duplicate") void duplicate(m.id);
        else if (m.action === "delete") remove(m.id);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [move, moveTo, toggle, edit, duplicate, remove]);

  // ---------- save / publish ----------
  const onSaveDraft = () => void persist(sections, { refresh: true });

  const onPublish = () => {
    Modal.confirm({
      title: "Publish this layout to the live Homepage?",
      content:
        sections.filter((s) => s.enabled).length === 0
          ? "Warning: no section is visible, so the live Homepage would be empty."
          : "The public Homepage will use this exact order and these settings.",
      okText: "Publish",
      onOk: () => {
        if (publishGate.current!.busy) return;
        setBusy("publish");
        return publishGate.current!.run(async () => {
          try {
            await touchSession();
            const r = await publishLayout(sections, baseRevision);
            setBaseRevision(r.draft.revision);
            setSavedSnap(snap(sections));
            setPublishedSnap(snap(sections));
            if (r.cacheRefreshed)
              toast.success("Published — the live Homepage is updated");
            else
              notify.warning(
                "Published, but the storefront cache could not be refreshed automatically. The live Homepage may take up to a minute to update.",
                6,
              );
          } catch (err: any) {
            toast.error(
              err?.response?.data?.message || err?.message || "Publish failed",
            );
          } finally {
            setBusy(null);
          }
        });
      },
    });
  };

  const editingSection = useMemo(
    () => sections.find((s) => s.id === editingId) ?? null,
    [sections, editingId],
  );

  const editingPosition = useMemo(() => {
    const i = sections.findIndex((s) => s.id === editingId);
    if (i < 0) return undefined;
    const label = (x?: HomeSectionInstance) =>
      x ? `${String(x.settings.title ?? "").trim() || SECTION_DEFS[x.type].label}` : undefined;
    return { index: i, total: sections.length, before: label(sections[i - 1]), after: label(sections[i + 1]) };
  }, [sections, editingId]);

  // ---------- render ----------
  if (boot.state === "loading") {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spin size="large" description="Loading Homepage layout…" />
      </div>
    );
  }
  if (boot.state === "error") {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-badge-discount/30 bg-white p-6 text-center">
        <h2 className="admin-section-title">
          Could not load the Homepage layout
        </h2>
        <p className="mt-2 text-sm text-text-secondary/80">{boot.error}</p>
        <Button type="primary" className="mt-4" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }

  const dev = DEVICES[device];

  return (
    <div className="flex flex-col gap-3">
      {/* Top bar */}
      <div className="admin-page-header">

        <div className="min-w-0">
          <h1 className="admin-page-title">Homepage Builder</h1>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {dirty ? (
              <Tag color="orange">Unsaved changes</Tag>
            ) : (
              <Tag color="green">Draft saved</Tag>
            )}
            {unpublished ? (
              <Tag color="blue">
                {publishedSnap === null
                  ? "Not published yet"
                  : "Draft differs from live"}
              </Tag>
            ) : (
              <Tag color="green">Live is up to date</Tag>
            )}
            {source === "default" && (
              <Tag>Starting from the current Homepage</Tag>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={device}
            onChange={(v) => setDevice(v as Device)}
            options={(Object.keys(DEVICES) as Device[]).map((k) => ({
              value: k,
              label: (
                <span className="flex items-center gap-1">
                  {DEVICES[k].icon}
                  <span className="hidden sm:inline">{DEVICES[k].label}</span>
                </span>
              ),
            }))}
          />
          <Button icon={<MdAdd />} onClick={() => setAddOpen(true)}>
            Add section
          </Button>
          <Button
            icon={<MdOpenInNew />}
            href={`${HOME_PREVIEW_PATH}?clean=1`}
            target="_blank"
            title="Open the full draft Homepage in a new tab"
          >
            Preview
          </Button>
          <Button
            icon={<MdSave />}
            loading={busy === "save"}
            disabled={!dirty || busy !== null}
            onClick={onSaveDraft}
          >
            Save draft
          </Button>
          <Button
            type="primary"
            icon={<MdPublish />}
            loading={busy === "publish"}
            disabled={busy !== null}
            onClick={onPublish}
          >
            Publish
          </Button>
        </div>
      </div>

      {importable.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-badge-flash/30 bg-badge-flash/10 p-3 text-sm text-badge-flash">
          <span>
            {importable.length} Product Section{importable.length === 1 ? "" : "s"} created in Settings {importable.length === 1 ? "is" : "are"} not
            on the Homepage layout, so visitors cannot see {importable.length === 1 ? "it" : "them"}.
          </span>
          <Button size="small" onClick={() => setAddOpen(true)}>
            Review and add
          </Button>
        </div>
      )}
      <div className="grid gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Outline */}
        <aside className="admin-card max-h-[40vh] overflow-y-auto p-3 lg:max-h-[calc(100vh-14rem)]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="admin-section-title">
              Sections ({sections.length})
            </h2>
            {selectedId && (
              <Button size="small" onClick={() => edit(selectedId)}>
                Edit selected
              </Button>
            )}
          </div>
          <SectionOutline
            sections={sections}
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              toCanvas({ type: "scrollTo", id });
            }}
            onMove={move}
            onMoveTo={moveTo}
            onToggle={toggle}
            onEdit={edit}
            onDuplicate={(id) => void duplicate(id)}
            onDelete={remove}
          />
        </aside>

        {/* Live preview */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted p-2 shadow-sm">
          <div
            className="mx-auto h-[calc(100vh-14rem)] min-h-120 overflow-hidden rounded-lg bg-white shadow"
            style={{ width: dev.width, maxWidth: "100%" }}
          >
            <iframe
              key={frameKey}
              ref={iframeRef}
              title="Homepage preview"
              src={HOME_PREVIEW_PATH}
              className="h-full w-full border-0"
            />
          </div>
          <div className="mt-2 flex items-center justify-between px-1 text-xs text-text-secondary/80">
            <span>
              Real Homepage, draft layout. Click a section to select it; drag
              its handle to move it.
            </span>
            <button
              className="underline"
              onClick={() => {
                setFrameReady(false);
                setFrameKey((k) => k + 1);
              }}
            >
              Reload preview
            </button>
          </div>
        </div>
      </div>

      <AddSectionModal
        open={addOpen}
        sections={sections}
        defaultAfterId={selectedId}
        onCancel={() => setAddOpen(false)}
        onAdd={add}
        importable={importable}
        onImport={(l, pos) => void importLegacy(l, pos)}
      />
      <SectionEditor
        position={editingPosition}
        section={editingSection}
        saving={busy === "save"}
        onClose={() => setEditingId(null)}
        onApply={applySettings}
      />
    </div>
  );
}
