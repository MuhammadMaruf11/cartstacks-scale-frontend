// postMessage protocol between the admin builder (parent) and the preview
// iframe (same origin). Both sides ignore anything not from their own origin /
// expected window.

export type BuilderToCanvas =
  | { type: "layout"; sections: { id: string; enabled: boolean }[]; selectedId: string | null }
  | { type: "refresh" }
  | { type: "scrollTo"; id: string };

export type CanvasAction = "up" | "down" | "edit" | "toggle" | "duplicate" | "delete";

export type CanvasToBuilder =
  | { type: "ready" }
  | { type: "select"; id: string }
  | { type: "action"; action: CanvasAction; id: string }
  | { type: "reorder"; id: string; targetId: string; position: "before" | "after" };
