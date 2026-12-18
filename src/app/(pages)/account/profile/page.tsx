
"use client";

import { useEffect, useMemo, useState } from "react";
import { Skeleton, Form, Input, Button } from "antd";
import {
  MdPerson,
  MdLock,
  MdMail,
  MdPhone,
  MdCheckCircle,
} from "react-icons/md";
import { useRequireCustomerAuth } from "@/hooks/useRequireCustomerAuth";
import ProfileImageUploader from "@/components/Account/ProfileImageUploader";
import BdAddressFields from "@/components/common/BdAddressFields";
import { sanitizeSelection, validateAddressSelection, type AddressSelection } from "@/lib/bdAddress";
import {
  useMyProfile,
  useUpdatePassword,
  useUpdateProfile,
} from "@/hooks/useAccountAuth";

export default function AccountProfilePage() {
  const { isChecking } = useRequireCustomerAuth();
  const { data, isLoading, isError, refetch } = useMyProfile();
  const { mutate: updatePassword, isPending: isPasswordPending } =
    useUpdatePassword();
  const { mutate: updateProfile, isPending: isProfilePending } =
    useUpdateProfile();
  const [passwordForm] = Form.useForm();
  const [profileForm] = Form.useForm();

  const profile = data?.data ?? data;

  // MINI PHASE 12: the saved Division / District / Thana. `stored` is what the profile holds, passed through
  // sanitizeSelection so stale / mismatched / unknown ids never crash or show an invalid combination (the longest valid
  // part is shown, with a note). `draft` is the customer's unsaved edit; null = untouched, so the form shows `stored`.
  const stored = useMemo(
    () =>
      sanitizeSelection({
        divisionId: profile?.addressDivisionId,
        districtId: profile?.addressDistrictId,
        thanaId: profile?.addressThanaId,
      }),
    [profile?.addressDivisionId, profile?.addressDistrictId, profile?.addressThanaId],
  );
  const [draft, setDraft] = useState<AddressSelection | null>(null);
  const [areaError, setAreaError] = useState<string | null>(null);
  const selection: AddressSelection = draft ?? stored.selection;
  const hasLegacyAddressOnly =
    !!profile?.address && !profile?.addressDivisionId && !profile?.addressDistrictId && !profile?.addressThanaId;
  const areaNotice =
    draft !== null
      ? null
      : stored.dropped
        ? "Part of your saved area could not be matched. Please choose your Division, District and Thana/Upazila again."
        : hasLegacyAddressOnly
          ? "Your saved address was entered before area selection existed. Choose your area to complete it; your address text is kept as it is."
          : null;

  const sameSelection = (a: AddressSelection, b: AddressSelection) =>
    (a.divisionId || "") === (b.divisionId || "") &&
    (a.districtId || "") === (b.districtId || "") &&
    (a.thanaId || "") === (b.thanaId || "");

  useEffect(() => {
    if (profile) {
      profileForm.setFieldsValue({
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        address: profile.address,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  if (isChecking || isLoading) {
    return (
      <div className="bg-white border border-border-subtle rounded-2xl p-6 shadow-xs space-y-4">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (isError) {
    return <div role="alert" className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
      <p>We couldn’t load your profile.</p>
      <button type="button" className="mt-2 underline" onClick={() => void refetch()}>Try again</button>
    </div>;
  }

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="pb-2 border-b border-border-subtle">
        <h1 className="text-2xl font-bold tracking-tight text-secondary">
          Profile Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Manage your personal information and update account security
        </p>
      </div>

      {/* User Header Summary Card */}
      {profile && (
        <div className="bg-primary text-white rounded-2xl p-5 sm:p-6 shadow-xs">
          {/* MINI PHASE 00E2: avatar + upload/change (own image only); falls back to the initial when there is no image. */}
          <ProfileImageUploader name={profile.name} image={profile.image}>
            <div className="min-w-0">
              <h2 className="text-lg font-bold leading-snug">
                {profile.name || "Customer"}
              </h2>
              <p className="text-xs text-gray-300 mt-0.5 break-all">{profile.email}</p>
            </div>
          </ProfileImageUploader>
        </div>
      )}

      {/* Profile Information Section */}
      <div className="bg-white border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="font-semibold text-base text-slate-900 flex items-center gap-2 border-b border-border-subtle pb-3">
          <MdPerson size={20} className="text-primary" /> Personal Details
        </h2>

        <Form
          form={profileForm}
          layout="vertical"
          onFinish={(values) => {
            // Only touch the saved area when the customer actually changed it: an untouched (or legacy / stale) saved
            // area is never rewritten by saving other fields. A cleared area is sent as null.
            const payload: Parameters<typeof updateProfile>[0] = { ...values };
            if (draft !== null && !sameSelection(draft, stored.selection)) {
              const check = validateAddressSelection(draft);
              if (!check.ok) {
                setAreaError(check.problems[0]);
                return;
              }
              payload.addressDivisionId = draft.divisionId || null;
              payload.addressDistrictId = draft.districtId || null;
              payload.addressThanaId = draft.thanaId || null;
            }
            setAreaError(null);
            updateProfile(payload, { onSuccess: () => setDraft(null) });
          }}
          className="pt-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Form.Item
              name="name"
              label={
                <span className="text-xs font-semibold text-slate-700">
                  Full Name
                </span>
              }
              rules={[{ required: true, message: "Name is required" }]}
            >
              <Input
                prefix={<MdPerson className="text-slate-400 mr-1" />}
                placeholder="Enter your full name"
                className="py-2.5! rounded-xl!"
              />
            </Form.Item>

            <Form.Item
              name="email"
              label={
                <span className="text-xs font-semibold text-slate-700">
                  Email Address
                </span>
              }
              rules={[
                {
                  required: true,
                  type: "email",
                  message: "A valid email is required",
                },
              ]}
            >
              <Input
                prefix={<MdMail className="text-slate-400 mr-1" />}
                placeholder="Enter your email"
                className="py-2.5! rounded-xl!"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="phone"
            label={
              <span className="text-xs font-semibold text-slate-700">
                Phone Number
              </span>
            }
          >
            <Input
              prefix={<MdPhone className="text-slate-400 mr-1" />}
              placeholder="e.g. 01700000000"
              className="py-2.5! rounded-xl!"
            />
          </Form.Item>

          {/* Same cascading fields as Checkout (optional here: the profile never required an address). */}
          <BdAddressFields
            idPrefix="profile-address"
            required={false}
            value={selection}
            onChange={(next) => {
              setDraft(next);
              setAreaError(null);
            }}
            notice={areaNotice}
            errors={{ thana: areaError ?? undefined }}
          />

          <Form.Item
            name="address"
            label={
              <span className="text-xs font-semibold text-slate-700">
                Default Shipping Address
              </span>
            }
          >
            <Input.TextArea
              rows={3}
              placeholder="Used to pre-fill your checkout address next time"
              className="rounded-xl! py-2!"
            />
          </Form.Item>

          <div className="flex justify-end pt-2">
            <Button
              type="primary"
              htmlType="submit"
              loading={isProfilePending}
              icon={<MdCheckCircle size={18} />}
              className="bg-primary! hover:bg-black! rounded-xl! h-10! text-sm font-medium px-6"
            >
              Save Profile Changes
            </Button>
          </div>
        </Form>
      </div>

      {/* Security Section (Change Password) */}
      <div className="bg-white border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="font-semibold text-base text-slate-900 flex items-center gap-2 border-b border-border-subtle pb-3">
          <MdLock size={20} className="text-primary" /> Security & Password
        </h2>

        <Form
          form={passwordForm}
          layout="vertical"
          onFinish={(values) =>
            updatePassword(values, {
              onSuccess: () => passwordForm.resetFields(),
            })
          }
          className="pt-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Form.Item
              name="currentPassword"
              label={
                <span className="text-xs font-semibold text-slate-700">
                  Current Password
                </span>
              }
              rules={[
                {
                  required: true,
                  message: "Please enter your current password",
                },
              ]}
            >
              <Input.Password
                placeholder="••••••••"
                className="py-2.5! rounded-xl!"
              />
            </Form.Item>

            <Form.Item
              name="newPassword"
              label={
                <span className="text-xs font-semibold text-slate-700">
                  New Password
                </span>
              }
              rules={[
                { required: true, message: "New password is required" },
                { min: 6, message: "Password must be at least 6 characters" },
              ]}
            >
              <Input.Password
                placeholder="••••••••"
                className="py-2.5! rounded-xl!"
              />
            </Form.Item>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="primary"
              htmlType="submit"
              loading={isPasswordPending}
              className="bg-primary! hover:bg-black! rounded-xl! h-10! text-sm font-medium px-6"
            >
              Update Password
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}
