/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState } from "react";
import {
  Table,
  Button,
  Tag,
  Select,
  Switch,
  Popconfirm,
  Input,
  Empty,
} from "antd";
import { BiPlus } from "react-icons/bi";
import { FiSearch } from "react-icons/fi";
import {
  useAccounts,
  useUpdateAccount,
  useDeactivateAccount,
  AdminAccount,
} from "@/hooks/useAccounts";
import { useRoles, useSetUserRole } from "@/hooks/useRbac";
import { usePermissions } from "@/hooks/usePermissions";
import CreateAccountModal from "./_components/CreateAccountModal";

// USER MANAGEMENT (section 11) — admin/staff accounts assigned
// database-driven roles. This backend endpoint already existed
// (UsersController); there was no frontend page for it before this phase.
export default function AccountsPage() {
  const { data, isLoading } = useAccounts({ limit: 100 });
  const { data: roles } = useRoles();
  const { mutate: setUserRole } = useSetUserRole();
  const { mutate: updateAccount } = useUpdateAccount();
  const { mutate: deactivateAccount } = useDeactivateAccount();
  const { hasPermission } = usePermissions();

  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const canUpdate = hasPermission("accounts.update");
  const canDelete = hasPermission("accounts.delete");
  const canCreate = hasPermission("accounts.create");

  // সেফলি অ্যাকাউন্টস অ্যারে এক্সট্রাক্ট করা (নেস্টেড ডেটা ও সরাসরি অ্যারে উভয়ই সাপোর্ট করবে)
  const rawAccountsData =
    (data as any)?.data?.data ?? (data as any)?.data ?? data;
  const accounts: AdminAccount[] = Array.isArray(rawAccountsData)
    ? rawAccountsData
    : [];

  // সার্চ ফিল্টার লজিক (name বা email দিয়ে ফিল্টার করার জন্য)
  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (acc: any) =>
        acc.name?.toLowerCase().includes(q) ||
        acc.email?.toLowerCase().includes(q) ||
        (acc.phone ?? "").toLowerCase().includes(q),
    );
  }, [accounts, search]);

  // roles যদি সরাসরি অ্যারে হয় অথবা { data: [...] } আকারে নেস্টেড থাকে, দুটোই হ্যান্ডেল করবে
  const rolesArray = Array.isArray(roles)
    ? roles
    : ((roles as any)?.data ?? []);

  const activeRoleOptions = rolesArray
    .filter((r: any) => r.isActive)
    .map((r: any) => ({ value: r.id, label: r.name }));

  const columns = [
    { title: "Name", dataIndex: "name", key: "name" },
    { title: "Email", dataIndex: "email", key: "email" },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
      render: (p: string | null) => p || "—",
    },
    {
      title: "Role",
      key: "role",
      render: (_: any, r: AdminAccount) => {
        const currentRoleId = r.rbacUserRoles?.[0]?.role?.id;
        const isSystemHolder = r.rbacUserRoles?.[0]?.role?.isSystem;
        return (
          <Select
            size="small"
            className="min-w-40"
            value={currentRoleId}
            placeholder={r.role}
            disabled={!canUpdate || isSystemHolder}
            options={activeRoleOptions}
            onChange={(roleId) => setUserRole({ userId: r.id, roleId })}
          />
        );
      },
    },
    {
      title: "Status",
      key: "isActive",
      render: (_: any, r: AdminAccount) =>
        canUpdate ? (
          <Switch
            checked={r.isActive}
            onChange={(checked) =>
              updateAccount({ id: r.id, payload: { isActive: checked } })
            }
          />
        ) : (
          <Tag color={r.isActive ? "green" : "default"}>
            {r.isActive ? "Active" : "Inactive"}
          </Tag>
        ),
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (d: string) => new Date(d).toLocaleDateString(),
    },
    ...(canDelete
      ? [
          {
            title: "Actions",
            key: "actions",
            render: (_: any, r: AdminAccount) => (
              <Popconfirm
                title="Deactivate this account?"
                onConfirm={() => deactivateAccount(r.id)}
                okText="Deactivate"
                okButtonProps={{ danger: true }}
              >
                <Button size="small" danger disabled={!r.isActive}>
                  Deactivate
                </Button>
              </Popconfirm>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* টপ হেডার কার্ড */}
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">
            Accounts
          </h1>
          <p className="admin-page-desc">
            Staff and admin accounts — assign each one a role to control what
            they can access.
          </p>
        </div>
        {canCreate && (
          <Button
            type="primary"
            icon={<BiPlus />}
            onClick={() => setCreateOpen(true)}
            className="flex items-center h-10 px-4 font-medium"
          >
            Create Account
          </Button>
        )}
      </div>

      {/* সার্চ বার এবং টেবিল কার্ড */}
      <div className="admin-card space-y-4">
        <div className="max-w-md">
          <Input
            allowClear
            size="large"
            placeholder="Search accounts by name, email or phone..."
            prefix={<FiSearch className="text-text-muted mr-2" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg"
          />
        </div>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredAccounts}
          loading={isLoading}
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: <Empty description="No accounts found" />,
          }}
        />
      </div>

      <CreateAccountModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
    </div>
  );
}
