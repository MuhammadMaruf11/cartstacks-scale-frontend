"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Avatar, Button, Card, Form, Input, Result, Skeleton, Spin, Typography, message } from "antd";
import { BiUser } from "react-icons/bi";
import { accountService } from "@/services/accountService";
import { useAdminSession } from "@/hooks/useAdminSession";
import { useLogout } from "@/hooks/useLogout";
import { apiErrorMessage } from "@/lib/apiError";
import {
  PROFILE_IMAGE_ACCEPT,
  PROFILE_IMAGE_HINT,
  profileImageErrorMessage,
  validateProfileImage,
} from "@/lib/customerProfileImage";

type Profile = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  image?: string | null;
};

function unwrapProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const outer = value as { data?: unknown };
  const profile = outer.data && typeof outer.data === "object" ? outer.data : value;
  return profile as Profile;
}

export default function SuperAdminProfileSettingsPage() {
  const queryClient = useQueryClient();
  const session = useAdminSession();
  const logout = useLogout();
  const [profileForm] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const fileInput = useRef<HTMLInputElement>(null);
  const isDashboardRole = ["SUPER_ADMIN", "ADMIN", "STAFF"].includes(session.user?.role ?? "");
  const profileQueryKey = ["admin", "me", session.user?.id] as const;

  const profileQuery = useQuery({
    queryKey: profileQueryKey,
    queryFn: accountService.getDashboardProfile,
    enabled: isDashboardRole && !!session.user?.id,
    retry: false,
  });
  const profile = unwrapProfile(profileQuery.data);

  useEffect(() => {
    if (!profile) return;
    profileForm.setFieldsValue({
      name: profile.name,
      phone: profile.phone ?? "",
      address: profile.address ?? "",
    });
  }, [profile, profileForm]);

  const refreshProfile = async () => {
    await queryClient.invalidateQueries({ queryKey: profileQueryKey });
    await queryClient.invalidateQueries({ queryKey: ["auth-session", "admin"] });
  };

  const updateProfile = useMutation({
    mutationFn: accountService.updateDashboardProfile,
    onSuccess: async () => {
      message.success("Profile saved.");
      await refreshProfile();
    },
    onError: (error) => message.error(apiErrorMessage(error, "Could not save profile.")),
  });

  const uploadImage = useMutation({
    mutationFn: accountService.uploadDashboardProfileImage,
    onSuccess: async () => {
      message.success("Profile photo updated.");
      await refreshProfile();
    },
    onError: (error) => message.error(profileImageErrorMessage(error)),
  });

  const removeImage = useMutation({
    mutationFn: accountService.removeDashboardProfileImage,
    onSuccess: async () => {
      message.success("Profile photo removed.");
      await refreshProfile();
    },
    onError: (error) => message.error(apiErrorMessage(error, "Could not remove profile photo.")),
  });

  const changePassword = useMutation({
    mutationFn: accountService.updateDashboardPassword,
    onSuccess: () => {
      passwordForm.resetFields();
      message.success("Password changed. Please sign in again.");
      logout.mutate();
    },
    onError: (error) => message.error(apiErrorMessage(error, "Could not change password.")),
  });

  if (session.isPending || (!session.user && !session.isForbidden)) {
    return <div className="flex min-h-64 items-center justify-center"><Spin size="large" /></div>;
  }
  if (!isDashboardRole) {
    return <Result status="403" title="Dashboard account required" />;
  }

  if (profileQuery.isLoading) {
    return <div className="space-y-5"><Typography.Title level={2}>Profile settings</Typography.Title><Card><Skeleton active paragraph={{ rows: 5 }} /></Card></div>;
  }
  if (profileQuery.isError || !profile) {
    return <Result status="error" title="Profile could not be loaded" extra={<Button onClick={() => profileQuery.refetch()}>Try again</Button>} />;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <div>
        <Typography.Title level={2} className="mb-1!">Profile settings</Typography.Title>
        <Typography.Paragraph type="secondary" className="mb-0!">
          Update your contact details, profile photo, and password.
        </Typography.Paragraph>
      </div>

      <Card title="Profile photo" className="admin-card">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar size={96} src={profile.image || undefined} icon={<BiUser />} />
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInput}
                aria-label="Choose profile photo"
                type="file"
                accept={PROFILE_IMAGE_ACCEPT}
                className="sr-only"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  const validationMessage = validateProfileImage(file);
                  if (validationMessage) {
                    message.error(validationMessage);
                    return;
                  }
                  if (file) uploadImage.mutate(file);
                }}
              />
              <Button onClick={() => fileInput.current?.click()} loading={uploadImage.isPending}>
                {profile.image ? "Change photo" : "Upload photo"}
              </Button>
              {profile.image && (
                <Button danger disabled={removeImage.isPending} loading={removeImage.isPending} onClick={() => removeImage.mutate()}>
                  Remove photo
                </Button>
              )}
            </div>
            <Typography.Text type="secondary">{PROFILE_IMAGE_HINT}. The server checks file contents before storage.</Typography.Text>
          </div>
        </div>
      </Card>

      <Card title="Personal information" className="admin-card">
        <Alert
          className="mb-5!"
          type="info"
          showIcon
          title="Login email is read-only"
          description="Email changes require verification of the new address. This installation has no email-change verification flow, so the login email cannot be changed here."
        />
        <Form form={profileForm} layout="vertical" onFinish={(values: { name: string; phone?: string; address?: string }) => updateProfile.mutate({
          name: values.name.trim(),
          phone: values.phone?.trim() || null,
          address: values.address?.trim() || null,
        })}>
          <Form.Item label="Display name" name="name" rules={[{ required: true, whitespace: true, message: "Enter your display name." }, { min: 2, message: "Use at least 2 characters." }, { max: 120, message: "Use 120 characters or fewer." }]}>
            <Input autoComplete="name" maxLength={120} />
          </Form.Item>
          <Form.Item label="Login email">
            <Input value={profile.email} disabled autoComplete="email" />
          </Form.Item>
          <Form.Item label="Phone (optional)" name="phone" rules={[{ max: 40, message: "Use 40 characters or fewer." }]}>
            <Input autoComplete="tel" maxLength={40} />
          </Form.Item>
          <Form.Item label="Address (optional)" name="address" rules={[{ max: 500, message: "Use 500 characters or fewer." }]}>
            <Input.TextArea autoComplete="street-address" rows={3} maxLength={500} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={updateProfile.isPending}>Save profile</Button>
        </Form>
      </Card>

      <Card title="Change password" className="admin-card">
        <Typography.Paragraph type="secondary">
          Your current password is required. Changing it revokes active refresh sessions and signs you out.
        </Typography.Paragraph>
        <Form form={passwordForm} layout="vertical" onFinish={(values: { currentPassword: string; newPassword: string }) => changePassword.mutate({ currentPassword: values.currentPassword, newPassword: values.newPassword })}>
          <Form.Item label="Current password" name="currentPassword" rules={[{ required: true, message: "Enter your current password." }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item label="New password" name="newPassword" rules={[{ required: true, message: "Enter a new password." }, { min: 6, message: "Use at least 6 characters." }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item label="Confirm new password" name="confirmPassword" dependencies={["newPassword"]} rules={[
            { required: true, message: "Confirm your new password." },
            ({ getFieldValue }) => ({ validator: async (_rule, value) => {
              if (!value || getFieldValue("newPassword") === value) return;
              throw new Error("The passwords do not match.");
            } }),
          ]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={changePassword.isPending}>Change password</Button>
        </Form>
      </Card>
    </div>
  );
}
