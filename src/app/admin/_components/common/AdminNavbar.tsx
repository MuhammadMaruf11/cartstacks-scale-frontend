/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Popover,
  Badge,
  Empty,
  Spin,
  Dropdown,
  Modal,
  Descriptions,
  Avatar,
} from "antd";
import type { MenuProps } from "antd";
import { useLogout } from "@/hooks/useLogout";
import { BiBell, BiUser, BiCog, BiLogOut } from "react-icons/bi";
import { MdMenuOpen, MdMenu } from "react-icons/md";
import { useMyPermissions } from "@/hooks/useRbac";
import { useAdminStore } from "../../store/useAdminStore";
import { useAdminSession } from "@/hooks/useAdminSession";
import { customerAvatarSrc, customerInitials } from "@/lib/customerOrders";
import AdminBreadcrumb from "./AdminBreadcrumb";
import { formatAdminDate } from "../../utils/format";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAdminNotifications,
  useMarkNotificationRead,
  useMarkNotificationUnread,
  useMarkAllNotificationsRead,
} from "@/hooks/useAdminNotifications";
import { useNotificationStream } from "@/hooks/useNotificationStream";
import { usePermissions } from "@/hooks/usePermissions";

interface Props {
  toggleSidebar: () => void;
  isSidebarOpen: boolean;
}

function NotificationBell({ enabled }: { enabled: boolean }) {
  const { hasPermission } = usePermissions();
  const canMarkRead = hasPermission("notifications.mark_read");
  const canMarkUnread = hasPermission("notifications.mark_unread");
  const { data, isLoading } = useAdminNotifications({ limit: 10 }, enabled);
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markUnread } = useMarkNotificationUnread();
  const { mutate: markAllRead } = useMarkAllNotificationsRead();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // AUTHENTICATED REALTIME NOTIFICATIONS (RBAC correction pass, item 1) —
  // the 60s polling in useAdminNotifications above stays exactly as-is as
  // the source of truth/fallback; this only shortens how long a new
  // notification takes to appear when the stream is connected, by
  // invalidating the same query react-query already owns rather than
  // maintaining a second, separate copy of the notification list. A
  // duplicate/late SSE frame just triggers one extra (idempotent) refetch.
  useNotificationStream(() => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }, enabled);

  const notifications = data?.data?.data ?? data?.data ?? [];
  const unreadCount =
    data?.data?.meta?.unreadCount ?? data?.meta?.unreadCount ?? 0;

  const content = (
    <div className="w-[min(20rem,calc(100vw-2rem))] max-h-96 overflow-y-auto">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle">
        <span className="font-semibold text-sm">Notifications</span>
        {unreadCount > 0 && canMarkRead && (
          <button
            onClick={() => markAllRead()}
            className="text-xs text-primary hover:underline"
          >
            Mark all read
          </button>
        )}
      </div>
      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spin size="small" />
        </div>
      ) : notifications.length === 0 ? (
        <Empty description="No notifications yet" className="py-6" />
      ) : (
        notifications.map((n: any) => (
          <div
            key={n.id}
            className={`px-3 py-2.5 border-b border-border-subtle text-sm flex items-start justify-between gap-2 ${
              n.isRead
                ? "text-text-muted"
                : "bg-primary/5 text-text-secondary font-medium"
            }`}
          >
            <div
              role="button"
              tabIndex={0}
              className="cursor-pointer flex-1"
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.click()}
              onClick={() => {
                if (!n.isRead && canMarkRead) markRead(n.id);
                if (n.link) {
                  setOpen(false);
                  router.push(n.link);
                }
              }}
            >
              <p>{n.message}</p>
              <p className="text-xs text-text-muted mt-1">
                {formatAdminDate(n.createdAt, true)}
              </p>
            </div>
            {/* MUST BE ABLE TO MARK AS UNREAD (section 14) — the old system
                had no way to do this at all. */}
            {n.isRead && canMarkUnread && (
              <button
                onClick={() => markUnread(n.id)}
                className="text-[11px] text-primary hover:underline whitespace-nowrap mt-0.5"
              >
                Mark unread
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
    >
      <button
        type="button"
        aria-label="Notifications"
        className="rounded-lg p-2 text-text-secondary hover:bg-surface-muted"
      >
        <Badge count={unreadCount} size="small">
          <BiBell className="h-5 w-5 text-text-secondary" />
        </Badge>
      </button>
    </Popover>
  );
}

function AdminIdentity() {
  // The admin-context session is the authenticated account for this panel.
  const { user: adminUser } = useAdminSession();
  const { data: access } = useMyPermissions();
  const roles: string[] = (access?.roles ?? []).map(
    (r: { name: string }) => r.name,
  );
  const name: string = adminUser?.name || adminUser?.email || "Account";
  const avatarSrc = customerAvatarSrc(adminUser?.image ?? null);
  const [failedAvatarSrc, setFailedAvatarSrc] = useState<string | null>(null);
  const avatarFailed = !!avatarSrc && failedAvatarSrc === avatarSrc;

  const router = useRouter();
  const { mutate: logout, isPending } = useLogout(); // the same logout flow as the sidebar button
  const [profileOpen, setProfileOpen] = useState(false);

  const items: MenuProps["items"] = [
    {
      key: "profile",
      icon: <BiUser />,
      label: "Profile",
      onClick: () => setProfileOpen(true),
    },
    ...[{
          key: "profile-settings",
          icon: <BiUser />,
          label: "Profile settings",
          onClick: () => router.push("/admin/settings/profile"),
        }],
    {
      key: "settings",
      icon: <BiCog />,
      label: "Settings",
      onClick: () => router.push("/admin/settings/basic-information"),
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <BiLogOut />,
      danger: true,
      disabled: isPending,
      label: isPending ? "Signing out…" : "Logout",
      onClick: () => logout(),
    },
  ];

  return (
    <div className="flex items-center gap-2 border-l border-border-subtle pl-3">
      <Dropdown menu={{ items }} trigger={["click"]} placement="bottomRight">
        <button
          type="button"
          aria-label={`Account menu${adminUser?.name ? ` for ${adminUser.name}` : ""}`}
          aria-haspopup="menu"
          className="flex items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <div className="hidden text-right sm:block">
            <p className="max-w-40 truncate text-sm font-medium text-text-secondary">
              {name}
            </p>
            {roles.length > 0 && (
              <p className="max-w-40 truncate text-xs text-text-muted">
                {roles.join(", ")}
              </p>
            )}
          </div>
          <Avatar
            size={36}
            src={!avatarFailed ? avatarSrc : undefined}
            onError={() => {
              setFailedAvatarSrc(avatarSrc ?? null);
              return false;
            }}
            className="bg-primary text-white"
          >
            {adminUser ? customerInitials(adminUser.name) : <BiUser />}
          </Avatar>
        </button>
      </Dropdown>
      <Modal
        open={profileOpen}
        onCancel={() => setProfileOpen(false)}
        footer={null}
        title="My profile"
        destroyOnHidden
      >
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label="Name">{adminUser?.name || "—"}</Descriptions.Item>
          <Descriptions.Item label="Email">
            {adminUser?.email || "—"}
          </Descriptions.Item>
          {adminUser?.phone && (
            <Descriptions.Item label="Phone">{adminUser.phone}</Descriptions.Item>
          )}
          <Descriptions.Item label="Role">
            {roles.length ? roles.join(", ") : "—"}
          </Descriptions.Item>
        </Descriptions>
      </Modal>
    </div>
  );
}

export default function AdminNavbar({ toggleSidebar, isSidebarOpen }: Props) {
  const { openMobileNav } = useAdminStore();
  const { hasPermission } = usePermissions();
  const canViewNotifications = hasPermission("notifications.view");
  return (
    <header className="print:hidden flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={openMobileNav}
          aria-label="Open menu"
          className="rounded-lg p-2 text-text-secondary hover:bg-surface-muted lg:hidden"
        >
          <MdMenu className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          className="hidden rounded-lg p-2 text-text-secondary hover:bg-surface-muted lg:block"
        >
          <MdMenuOpen
            className={`h-5 w-5 ${isSidebarOpen ? "" : "rotate-180"}`}
          />
        </button>
        <AdminBreadcrumb />
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {canViewNotifications && <NotificationBell enabled={canViewNotifications} />}
        <AdminIdentity />
      </div>
    </header>
  );
}
