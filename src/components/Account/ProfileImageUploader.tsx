"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "antd";
import toast from "react-hot-toast";
import { MdPhotoCamera, MdCheckCircle, MdClose } from "react-icons/md";
import { useUploadProfileImage } from "@/hooks/useAccountAuth";
import {
  PROFILE_IMAGE_ACCEPT,
  PROFILE_IMAGE_HINT,
  formatProfileImageSize,
  profileImageErrorMessage,
  validateProfileImage,
} from "@/lib/customerProfileImage";

// MINI PHASE 00E2: avatar + "Upload / Change image" for the signed-in customer's OWN profile (the request carries no user id;
// the backend takes it from the session token). Choosing a file shows a local preview and nothing is sent until "Save photo".
// Checks here are for instant feedback only - the backend re-validates and stays authoritative.
export default function ProfileImageUploader({
  name,
  image,
  children,
}: {
  name?: string | null;
  image?: string | null;
  children?: React.ReactNode; // identity text (name / email) shown above the controls
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const { mutate, isPending } = useUploadProfileImage();

  // release the object URL when it is replaced or the component unmounts
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const shown = preview ?? (image && image !== brokenSrc ? image : null);
  const initial = name ? name.charAt(0).toUpperCase() : "U";

  const reset = () => {
    setFile(null);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    setSaved(false);
    if (!picked) return;
    const problem = validateProfileImage(picked);
    if (problem) {
      setError(problem);
      reset();
      return;
    }
    setError(null);
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  };

  const onSave = () => {
    if (!file || isPending) return;
    setError(null);
    mutate(file, {
      onSuccess: () => {
        reset();
        setSaved(true);
        toast.success("Profile image updated!");
      },
      onError: (err) => setError(profileImageErrorMessage(err)),
    });
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 min-w-0">
      <div className="relative shrink-0">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/10 flex items-center justify-center text-2xl font-bold text-white border border-white/20 overflow-hidden">
          {shown ? (
            <img
              src={shown}
              alt={preview ? "Selected profile image preview" : `${name || "Customer"} profile image`}
              className={`w-full h-full object-cover ${isPending ? "opacity-60" : ""}`}
              onError={() => { if (!preview && image) setBrokenSrc(image); }}
            />
          ) : (
            <span aria-hidden="true">{initial}</span>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-2">
        {children}
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={PROFILE_IMAGE_ACCEPT}
          onChange={onPick}
          disabled={isPending}
          className="sr-only"
          aria-describedby={`${inputId}-hint ${inputId}-status`}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            htmlType="button"
            icon={<MdPhotoCamera size={16} />}
            disabled={isPending}
            onClick={() => inputRef.current?.click()}
            className="rounded-xl! h-9!"
            aria-label={shown ? "Change profile image" : "Upload profile image"}
          >
            {image || file ? "Change image" : "Upload image"}
          </Button>
          {file && (
            <>
              <Button
                type="primary"
                htmlType="button"
                loading={isPending}
                icon={<MdCheckCircle size={16} />}
                onClick={onSave}
                className="bg-white! text-primary! hover:bg-gray-200! rounded-xl! h-9!"
              >
                {isPending ? "Uploading…" : "Save photo"}
              </Button>
              <Button
                htmlType="button"
                icon={<MdClose size={16} />}
                disabled={isPending}
                onClick={() => { reset(); setError(null); }}
                className="rounded-xl! h-9!"
              >
                Cancel
              </Button>
            </>
          )}
        </div>
        <p id={`${inputId}-hint`} className="text-[11px] text-gray-300">
          {file ? `${file.name} · ${formatProfileImageSize(file.size)}` : PROFILE_IMAGE_HINT}
        </p>
        <div id={`${inputId}-status`} aria-live="polite" role="status" className="text-xs">
          {error && <p className="text-red-200 font-medium" role="alert">{error}</p>}
          {!error && saved && <p className="text-green-200 font-medium">Your profile image has been updated.</p>}
        </div>
      </div>
    </div>
  );
}
