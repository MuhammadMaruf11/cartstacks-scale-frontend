// MINI PHASE 00D-A (D1) browser harness entry. REAL: ImageUploadField + imageSpecs. STAND-INS: antd, icons, toasts, mediaService (see ../../mp13/browser/stubs.jsx).
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";
import { IMAGE_SPECS, specAspectCss } from "@/lib/imageSpecs";

const SAVED = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40' fill='red'/></svg>");
const field = (id, spec, extra = {}) => h("section", { id, key: id }, h(ImageUploadField, { folder: "x", spec, value: SAVED, onChange() {}, hideHint: true, ...extra }));

// CONTROL: the frame exactly as it was BEFORE the D1 fix (aspect-ratio + maxHeight 260 on a w-full frame). Proves the defect is measurable.
const control = h("section", { id: "control" },
  h("div", { className: "relative mx-auto flex w-full items-center justify-center", style: { aspectRatio: specAspectCss(IMAGE_SPECS.heroBanner), maxHeight: 260 } },
    h("img", { src: SAVED, alt: "", className: "h-full w-full object-cover" })));

createRoot(document.getElementById("root")).render(
  h("div", null, field("hero", "heroBanner"), field("popup", "popup"), field("product", "productImage"), field("chart", "sizeChart"), field("logo", "headerLogo", { contain: true }), control),
);
