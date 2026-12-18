/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Input,
  Modal,
  Popconfirm,
  Spin,
  Tag,
  Upload,
} from "antd";
import toast from "react-hot-toast";
import { notify } from "@/lib/notify";
import {
  CloudUploadOutlined,
  CopyOutlined,
  DeleteOutlined,
  LinkOutlined,
  PlusCircleOutlined,
} from "@ant-design/icons";
import {
  CloudinaryAssetDetail,
  CloudinaryAssetItem,
  deleteCloudinaryAsset,
  fetchCloudinaryAsset,
  registerCloudinaryAsset,
  replaceCloudinaryAsset,
} from "@/services/mediaService";

export const formatBytes = (n?: number) => {
  if (!n && n !== 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

interface Props {
  asset: CloudinaryAssetItem | null;
  onClose: () => void;
  /** called after anything that changed Cloudinary or the Media table */
  onChanged: () => void;
  canUpdate: boolean;
  canDelete: boolean;
  canForceDelete: boolean;
}

const errorOf = (err: any) => {
  const body = err?.response?.data;
  return {
    status: err?.response?.status as number | undefined,
    message: (Array.isArray(body?.message) ? body.message.join(", ") : body?.message) as
      | string
      | undefined,
    references: body?.references as string[] | undefined,
  };
};

export default function MediaAssetDrawer({
  asset,
  onClose,
  onChanged,
  canUpdate,
  canDelete,
  canForceDelete,
}: Props) {
  const publicId = asset?.publicId;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["cloudinary-asset", publicId],
    queryFn: () => fetchCloudinaryAsset(publicId as string),
    enabled: !!publicId,
  });
  const detail: CloudinaryAssetDetail | undefined = data?.data ?? data;
  const merged: Partial<CloudinaryAssetItem> & CloudinaryAssetDetail = {
    ...(asset ?? {}),
    ...(detail ?? {}),
  } as any;
  const missing = !!detail?.missingInCloudinary;
  const references = detail?.references ?? [];

  const [busy, setBusy] = useState<"replace" | "register" | "delete" | null>(null);
  const [pendingReplace, setPendingReplace] = useState<{ file: File; preview: string } | null>(null);
  const [inUse, setInUse] = useState<string[] | null>(null);
  const [confirmText, setConfirmText] = useState("");

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied");
  };

  const handleRegister = async () => {
    if (!publicId) return;
    setBusy("register");
    try {
      await registerCloudinaryAsset(publicId);
      toast.success("Registered in the Media table");
      await refetch();
      onChanged();
    } catch (err) {
      toast.error(errorOf(err).message || "Could not register this asset");
    } finally {
      setBusy(null);
    }
  };

  const handleReplace = async () => {
    if (!publicId || !pendingReplace) return;
    setBusy("replace");
    try {
      const res = await replaceCloudinaryAsset(publicId, pendingReplace.file);
      const body = res?.data ?? res;
      if (body?.warning) notify.warning(body.warning, 8);
      else toast.success("Image replaced. It may take a moment to refresh everywhere.");
      URL.revokeObjectURL(pendingReplace.preview);
      setPendingReplace(null);
      await refetch();
      onChanged();
    } catch (err) {
      toast.error(errorOf(err).message || "Replace failed — the existing image was not changed");
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (force = false) => {
    if (!publicId) return;
    setBusy("delete");
    try {
      const res = await deleteCloudinaryAsset(publicId, force);
      const body = res?.data ?? res;
      if (body?.warning) notify.warning(body.warning, 10);
      else toast.success(missing ? "Stale record removed" : "Asset deleted");
      setInUse(null);
      setConfirmText("");
      onChanged();
      onClose();
    } catch (err) {
      const e = errorOf(err);
      if (e.status === 409 && e.references?.length) {
        setInUse(e.references);
      } else {
        toast.error(e.message || "Delete failed — nothing was changed");
      }
    } finally {
      setBusy(null);
    }
  };

  const items = [
    { key: "pid", label: "Public ID", children: <span className="break-all text-xs">{merged.publicId}</span> },
    { key: "folder", label: "Folder", children: merged.folder || "—" },
    { key: "format", label: "Format", children: merged.format?.toUpperCase() || "—" },
    {
      key: "dim",
      label: "Dimensions",
      children: merged.width && merged.height ? `${merged.width} × ${merged.height}px` : "—",
    },
    { key: "size", label: "File size", children: formatBytes(merged.bytes) },
    {
      key: "created",
      label: "Uploaded",
      children: merged.createdAt ? new Date(merged.createdAt).toLocaleString() : "—",
    },
    {
      key: "reg",
      label: "Media table",
      children: merged.registered ? (
        <Tag color="green">Registered</Tag>
      ) : (
        <Tag color="orange">Not registered</Tag>
      ),
    },
  ];

  return (
    <>
      <Drawer
        open={!!asset}
        onClose={onClose}
        size={520}
        title={merged.filename || "Asset"}
        destroyOnHidden
      >
        {isLoading && !asset ? (
          <div className="flex justify-center py-16">
            <Spin />
          </div>
        ) : (
          <div className="space-y-5">
            {missing && (
              <Alert
                type="error"
                showIcon
                title="This asset no longer exists in Cloudinary"
                description="Only a leftover record remains in the Media table. You can remove that stale record."
              />
            )}

            {!missing && merged.secureUrl && (
              <div className="flex max-h-80 items-center justify-center overflow-hidden rounded-lg border border-border-subtle bg-surface-bg">
                <img
                  src={merged.secureUrl}
                  alt={merged.filename || "asset"}
                  className="max-h-80 w-auto max-w-full object-contain"
                />
              </div>
            )}

            {!missing && <Descriptions column={1} size="small" bordered items={items} />}

            {!missing && (
              <div>
                <p className="mb-1 text-sm font-medium text-text-secondary">Used in</p>
                {isLoading ? (
                  <Spin size="small" />
                ) : references.length === 0 ? (
                  <p className="text-sm text-text-secondary/70">
                    No references found in products, banners, categories, brands, shops, popups,
                    campaigns, size charts, attribute options or site settings.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {references.map((r) => (
                      <Tag key={r} color="blue">
                        {r}
                      </Tag>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-text-muted">
                  Detected by the image&apos;s public ID in known fields. Images pasted elsewhere
                  (e.g. other rich text) can&apos;t be detected.
                </p>
              </div>
            )}

            {!missing && merged.secureUrl && (
              <div className="flex flex-wrap gap-2">
                <Button icon={<CopyOutlined />} onClick={() => copy(merged.secureUrl as string)}>
                  Copy URL
                </Button>
                <Button
                  icon={<LinkOutlined />}
                  href={merged.secureUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open original
                </Button>
              </div>
            )}

            {/* ----------------------------------------------------- actions */}
            <div className="space-y-3 border-t border-border-subtle pt-4">
              {!missing && !merged.registered && canUpdate && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-badge-flash/10 p-3">
                  <p className="text-sm text-text-secondary/80">
                    This asset exists in Cloudinary but isn&apos;t recorded in the application&apos;s
                    Media table.
                  </p>
                  <Button
                    icon={<PlusCircleOutlined />}
                    loading={busy === "register"}
                    onClick={handleRegister}
                  >
                    Register
                  </Button>
                </div>
              )}

              {!missing && canUpdate && (
                <Upload
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  showUploadList={false}
                  maxCount={1}
                  beforeUpload={(file) => {
                    setPendingReplace({ file, preview: URL.createObjectURL(file) });
                    return false;
                  }}
                >
                  <Button icon={<CloudUploadOutlined />} loading={busy === "replace"}>
                    Replace image…
                  </Button>
                </Upload>
              )}

              {canDelete && (
                <>
                  {references.length > 0 && !missing ? (
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => setInUse(references)}
                    >
                      Delete…
                    </Button>
                  ) : (
                    <Popconfirm
                      title={missing ? "Remove the stale record?" : "Delete this asset from Cloudinary?"}
                      description={
                        missing
                          ? "The file is already gone from Cloudinary."
                          : "This permanently deletes the image and can't be undone."
                      }
                      okText="Delete"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => handleDelete(false)}
                    >
                      <Button danger icon={<DeleteOutlined />} loading={busy === "delete"}>
                        {missing ? "Remove stale record" : "Delete asset"}
                      </Button>
                    </Popconfirm>
                  )}
                </>
              )}
              {!canDelete && !canUpdate && (
                <p className="text-xs text-text-muted">You have view-only access to the Media Center.</p>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* ------------------------------------------------- replace confirm */}
      <Modal
        open={!!pendingReplace}
        title="Replace this image?"
        okText="Replace"
        confirmLoading={busy === "replace"}
        onOk={handleReplace}
        onCancel={() => {
          if (pendingReplace) URL.revokeObjectURL(pendingReplace.preview);
          setPendingReplace(null);
        }}
      >
        <div className="flex items-center justify-center gap-4 py-2">
          <div className="text-center">
            <img
              src={merged.thumbUrl}
              alt="current"
              className="mx-auto h-28 w-28 rounded border border-border-subtle object-cover"
            />
            <p className="mt-1 text-xs text-text-secondary/70">Current</p>
          </div>
          <span className="text-text-muted">→</span>
          <div className="text-center">
            {pendingReplace && (
              <img
                src={pendingReplace.preview}
                alt="new"
                className="mx-auto h-28 w-28 rounded border border-primary/20 object-cover"
              />
            )}
            <p className="mt-1 text-xs text-text-secondary/70">New</p>
          </div>
        </div>
        <p className="text-sm text-text-secondary/80">
          The image keeps the same Cloudinary ID and link, so every place that uses it will show the
          new image. The old image can&apos;t be recovered afterwards.
        </p>
      </Modal>

      {/* -------------------------------------------------- in-use / force */}
      <Modal
        open={!!inUse}
        title="This asset is still in use"
        onCancel={() => {
          setInUse(null);
          setConfirmText("");
        }}
        footer={
          canForceDelete ? (
            <div className="flex justify-end gap-2">
              <Button
                onClick={() => {
                  setInUse(null);
                  setConfirmText("");
                }}
              >
                Cancel
              </Button>
              <Button
                danger
                type="primary"
                disabled={confirmText !== "DELETE"}
                loading={busy === "delete"}
                onClick={() => handleDelete(true)}
              >
                Delete anyway
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => {
                setInUse(null);
              }}
            >
              Close
            </Button>
          )
        }
      >
        <p className="mb-2 text-sm text-text-secondary">It is currently used in:</p>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(inUse ?? []).map((r) => (
            <Tag key={r} color="blue">
              {r}
            </Tag>
          ))}
        </div>
        {canForceDelete ? (
          <>
            <Alert
              type="warning"
              showIcon
              className="mb-3"
              title="Deleting it will break the image everywhere it is used."
            />
            <p className="mb-1 text-sm text-text-secondary/80">
              Type <b>DELETE</b> to confirm:
            </p>
            <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          </>
        ) : (
          <Alert
            type="info"
            showIcon
            title="Deletion is blocked"
            description="Remove the image from those places first, or ask an administrator who has the “Force delete media” permission."
          />
        )}
      </Modal>
    </>
  );
}
