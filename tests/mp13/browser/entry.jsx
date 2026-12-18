import { createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import ImageFileField from "@/components/ui/image-uploader/ImageFileField";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";
import ImageSpecHint from "@/components/ui/image-uploader/ImageSpecHint";
import MediaUploadModal from "@/app/admin/media/_components/MediaUploadModal";
import { IMAGE_SPECS } from "@/lib/imageSpecs";

const dump = (v) => JSON.stringify(v, (k, x) => (x instanceof File ? `File(${x.name})` : x));
const Box = ({ id, children, value }) => h("section", { id }, children, h("pre", { "data-value": id }, dump(value)));
const SAVED = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40' fill='red'/></svg>");

function Variant() { const [v, setV] = useState(SAVED); return h(Box, { id: "variant", value: v }, h(ImageFileField, { spec: "variantImage", value: v, onChange: (x) => setV(x ?? undefined) })); }
function Category() { const [v, setV] = useState([{ uid: "-1", name: "image.png", status: "done", url: SAVED }]); return h(Box, { id: "category", value: v }, h(ImageFileField, { emit: "array", spec: "categoryImage", value: v, onChange: setV })); }
function Chart() { const [v, setV] = useState([{ uid: "-1", name: "image.png", status: "done", url: SAVED }]); return h(Box, { id: "chart", value: v }, h(ImageFileField, { emit: "array", allowRemove: false, spec: "sizeChart", value: v, onChange: setV })); }
function ChartNew() { const [v, setV] = useState([]); return h(Box, { id: "chartnew", value: v }, h(ImageFileField, { emit: "array", allowRemove: false, spec: "sizeChart", value: v, onChange: setV })); }
function Gallery() { const [v, setV] = useState([SAVED + "1", SAVED + "2"]); return h(Box, { id: "gallery", value: v }, h(ImageFileField, { multiple: true, maxCount: 3, spec: "productImage", value: v, onChange: setV })); }
function Instant() { const [v, setV] = useState(undefined); return h(Box, { id: "instant", value: v }, h(ImageUploadField, { folder: "popup", spec: "popup", label: "Popup image", value: v, onChange: setV, emptyValue: "" })); }
function Compact() { const [v, setV] = useState(undefined); return h(Box, { id: "compact", value: v }, h(ImageUploadField, { folder: "swatches", spec: "swatch", compact: true, allowUrl: true, value: v, onChange: setV })); }
function Specs() { return h("section", { id: "specs" }, Object.keys(IMAGE_SPECS).map((k) => h("div", { key: k, "data-spec": k }, h(ImageSpecHint, { spec: k })))); }
function Media() { const [n, setN] = useState(0); return h("section", { id: "media" }, h(MediaUploadModal, { open: true, onClose() {}, onUploaded: () => setN((x) => x + 1) }), h("pre", { "data-value": "media-uploaded" }, String(n))); }

createRoot(document.getElementById("root")).render(h("div", null, h(Variant), h(Category), h(Chart), h(ChartNew), h(Gallery), h(Instant), h(Compact), h(Specs), h(Media)));
