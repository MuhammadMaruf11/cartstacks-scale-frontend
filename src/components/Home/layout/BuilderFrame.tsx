import type { ReactNode } from "react";
import {
  MdArrowDownward,
  MdArrowUpward,
  MdContentCopy,
  MdDeleteOutline,
  MdDragIndicator,
  MdEdit,
  MdVisibility,
  MdVisibilityOff,
} from "react-icons/md";
import { SECTION_DEFS } from "./registry";
import { scheduleState } from "./schedule";
import type { HomeSectionInstance } from "./types";
import "./builder.css";

// Wrapper drawn around every section in the admin preview ONLY. It is plain
// markup: the CanvasController (client) wires selection, drag-and-drop and the
// toolbar buttons through the data-* attributes below, and the parent builder
// owns all state. The real section component is rendered untouched inside.
export default function BuilderFrame({
  section,
  index,
  children,
}: {
  section: HomeSectionInstance;
  index: number;
  children: ReactNode;
}) {
  const def = SECTION_DEFS[section.type];
  const btn = "bf-btn";
  return (
    <div
      className="bf-frame"
      data-frame-id={section.id}
      data-hidden={String(!section.enabled)}
      style={{ order: index }}
    >
      <div className="bf-toolbar-wrap">
        <div className="bf-toolbar">
          <span
            className="bf-handle"
            draggable
            data-drag-handle
            title="Drag to move this section anywhere on the page"
          >
            <MdDragIndicator />
          </span>
          <span className="bf-label">
            {def.label}
            {(() => {
              const st = scheduleState(section.settings);
              return st === "upcoming" ? " · not live yet" : st === "ended" ? " · ended" : st === "live" ? " · scheduled" : "";
            })()}
          </span>
          <button type="button" className={btn} data-action="up" title="Move up">
            <MdArrowUpward />
          </button>
          <button type="button" className={btn} data-action="down" title="Move down">
            <MdArrowDownward />
          </button>
          <button type="button" className={btn} data-action="edit" title="Edit settings">
            <MdEdit />
          </button>
          <button type="button" className={btn} data-action="toggle" title="Show / hide">
            <span className="bf-when-visible"><MdVisibility /></span>
            <span className="bf-when-hidden"><MdVisibilityOff /></span>
          </button>
          {def.allowMultiple && (
            <button type="button" className={btn} data-action="duplicate" title="Duplicate">
              <MdContentCopy />
            </button>
          )}
          <button type="button" className={`${btn} bf-danger`} data-action="delete" title="Remove from layout">
            <MdDeleteOutline />
          </button>
        </div>
      </div>
      <div className="bf-hidden-note">
        {def.label} — hidden (not shown on the live Homepage)
      </div>
      <div className="bf-content">{children}</div>
      <div className="bf-empty">
        {def.label} — nothing to show yet (no matching data). It renders nothing on the live Homepage until it has content.
      </div>
    </div>
  );
}
