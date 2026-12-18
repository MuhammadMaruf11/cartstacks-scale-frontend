"use client";

import dynamic from "next/dynamic";
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import endpoints from "@/lib/endpoints";
import siteConfig from "@/config/site.config";
import { authContextHeaders, getCsrfToken } from "@/lib/authTransport";

// SSR এভয়েড করার জন্য ডাইনামিক ইম্পোর্ট
const JoditEditor = dynamic(() => import("jodit-react"), { ssr: false });

interface RichTextEditorProps {
  value?: string;
  onChange?: (content: string) => void;
  placeholder?: string;
  height?: number;
  // When true, onChange also fires on every edit (not only on blur). Used where a Save/Send button can be
  // clicked while the editor still has focus (newsletter composer). Default false = unchanged behaviour.
  liveChange?: boolean;
}

// Lets a parent read the editor's CURRENT content synchronously (before it saves/sends), independent of blur
// timing or React state.
export interface RichTextEditorHandle {
  getValue: () => string | undefined;
}

const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(function RichTextEditor(
  { value, onChange, placeholder, height = 200, liveChange = false },
  ref,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const instance = useRef<any>(null);
  useImperativeHandle(ref, () => ({ getValue: () => (instance.current ? String(instance.current.value ?? "") : undefined) }), []);

  const config = useMemo(
    () => ({
      readonly: false,
      placeholder: placeholder || "Start typing...",
      height: height,
      buttons: [
        "source",
        "|",
        "bold",
        "italic",
        "underline",
        "strikethrough",
        "|",
        "ul",
        "ol",
        "|",
        "font",
        "fontsize",
        "brush",
        "paragraph",
        "|",
        "image",
        "table",
        "link",
        "|",
        "align",
        "undo",
        "redo",
        "|",
        "fullsize",
        "print",
      ],
      // EMBEDDED-DESCRIPTION-IMAGES FIX (see audit report, "Product
      // Description" section C/D): previously the "image" button had no
      // uploader configured at all, so Jodit's default behavior applied —
      // inserting a picked/pasted/dropped image straight into the HTML as
      // a base64 data: URI. That's exactly the "unnecessarily large raw
      // image data ... inside the database" the audit flagged: every image
      // is duplicated into the shortDescription/longDescription column
      // itself (bloating every read of the product, forever, since nothing
      // ever re-encodes it back down), instead of living once in the
      // project's existing Cloudinary storage the way the thumbnail/
      // gallery/variation images already do.
      //
      // This points the image button at the same shared upload endpoint
      // (`MediaController.uploadOne` — see media.module.ts) the rest of the
      // admin already uses for images, via the shared authenticated axios
      // instance so the admin's auth cookies are sent automatically. The
      // editor then inserts the returned Cloudinary URL as a normal <img
      // src="https://...">, not a data: URI.
      //
      // NOT VERIFIED end-to-end (no running browser/backend in this
      // environment) — Jodit's `uploader.process`/`isSuccess` callback
      // contract has varied slightly across jodit-react versions; confirm
      // against the installed version and adjust `process`'s return shape
      // if uploads don't visibly insert after this change.
      uploader: {
        url: `${siteConfig.publicBaseUrl}${endpoints.media.upload}`,
        insertImageAsBase64URI: false,
        withCredentials: true,
        pathVariableName: "path",
        filesVariableName: () => "file",
        headers: async () => authContextHeaders("admin", await getCsrfToken(siteConfig.publicBaseUrl)),
        format: "json",
        prepareData: (formData: FormData) => formData,
        isSuccess: (resp: { secureUrl?: string; url?: string }) =>
          !!(resp?.secureUrl || resp?.url),
        // Normalizes MediaController.uploadOne's response (the created
        // Media row, e.g. `{ secureUrl, url, ... }`) into the
        // `{ files, path, baseurl }` shape Jodit's default success handler
        // expects.
        process: (resp: { secureUrl?: string; url?: string }) => {
          const imageUrl = resp?.secureUrl || resp?.url || "";
          return {
            files: imageUrl ? [imageUrl] : [],
            path: "",
            baseurl: "",
            error: imageUrl ? 0 : 1,
            msg: "",
          };
        },
        // BUG FIX (see latest audit, item 3): a previous version of this
        // config overrode `defaultHandlerSuccess` with a custom function
        // that called `this.s.insertImage(url)`. Jodit does not bind `this`
        // to `{ s: Select }` when invoking this handler — the Select module
        // actually lives at `this.j.selection` on the real Uploader
        // instance, so `this.s` was `undefined` and every upload would have
        // thrown inside that handler and silently failed to insert the
        // image, even though the upload itself succeeded. Since Jodit's own
        // built-in `defaultHandlerSuccess` already does exactly this
        // correctly (it inserts every URL in `data.files`, which `process`
        // above already populates), the fix is simply to stop overriding it
        // rather than reimplement it against an undocumented internal API.
        error: (e: Error) => {
          // eslint-disable-next-line no-console
          console.error("Description image upload failed:", e);
        },
      },
      // Uses the real upload endpoint above for drag-and-drop/paste too,
      // rather than only the toolbar button's file picker.
      enableDragAndDropFileToEditor: true,
    }),
    [placeholder, height],
  );

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden bg-white">
      <JoditEditor
        value={value || ""}
        config={config}
        onBlur={(newContent) => onChange?.(newContent)}
        {...(liveChange ? { onChange: (newContent: string) => onChange?.(newContent) } : {})}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        {...({ editorRef: (e: any) => (instance.current = e) } as any)}
      />
    </div>
  );
});

export default RichTextEditor;
