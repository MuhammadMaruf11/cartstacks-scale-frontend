/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState } from "react";
import { Table, Input, Button, Tag, Popconfirm, Tooltip, Empty } from "antd";
import { BiPlus, BiEdit, BiTrash, BiShieldQuarter } from "react-icons/bi";
import { FiSearch } from "react-icons/fi"; // সার্চ আইকন
import { useRoles, useDeleteRole } from "@/hooks/useRbac";
import { usePermissions } from "@/hooks/usePermissions";
import RoleFormModal from "./_components/RoleFormModal";

// ADMIN ROLE MANAGEMENT (section 9) — /admin/settings/roles.
export default function RolesPage() {
  const { data: roles, isLoading } = useRoles();
  const { mutate: deleteRole } = useDeleteRole();
  const { hasPermission } = usePermissions();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  const canManage = hasPermission("roles.manage");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles ?? [];
    return (roles ?? []).filter(
      (r: any) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q),
    );
  }, [roles, search]);

  function openCreate() {
    setEditingRoleId(null);
    setModalOpen(true);
  }
  function openEdit(id: string) {
    setEditingRoleId(id);
    setModalOpen(true);
  }

  const columns = [
    {
      title: "Role",
      key: "name",
      render: (_: any, r: any) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-text-secondary">{r.name}</span>
          {r.isSystem && (
            <Tooltip title="Protected system role — cannot be deactivated, deleted, or have its permissions edited">
              <Tag icon={<BiShieldQuarter />} color="gold">
                System
              </Tag>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (d: string | null) => (
        <span className="text-text-secondary/70">{d || "—"}</span>
      ),
    },
    {
      title: "Status",
      key: "isActive",
      render: (_: any, r: any) => (
        <Tag color={r.isActive ? "green" : "default"}>
          {r.isActive ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Users",
      dataIndex: "userCount",
      key: "userCount",
      align: "center" as const,
    },
    {
      title: "Permissions",
      dataIndex: "permissionCount",
      key: "permissionCount",
      align: "center" as const,
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (d: string) => new Date(d).toLocaleDateString(),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, r: any) =>
        canManage ? (
          <div className="flex items-center gap-2">
            <Button
              size="small"
              icon={<BiEdit />}
              onClick={() => openEdit(r.id)}
            >
              Edit
            </Button>
            {!r.isSystem && (
              <Popconfirm
                title="Delete this role?"
                description={
                  r.userCount > 0
                    ? `${r.userCount} user(s) are assigned — reassign them first.`
                    : "This cannot be undone."
                }
                okText="Delete"
                okButtonProps={{ danger: true, disabled: r.userCount > 0 }}
                onConfirm={() => deleteRole(r.id)}
              >
                <Button
                  size="small"
                  danger
                  icon={<BiTrash />}
                  disabled={r.userCount > 0}
                />
              </Popconfirm>
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      {/* টপ হেডার কার্ড */}
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">
            Roles & Permissions
          </h1>
          <p className="admin-page-desc">
            Manage administrative roles and their assigned access privileges.
          </p>
        </div>
        {canManage && (
          <Button
            type="primary"
            icon={<BiPlus />}
            onClick={openCreate}
            className="flex items-center h-10 px-4 font-medium"
          >
            Create Role
          </Button>
        )}
      </div>

      {/* টেবিল কার্ড এবং সার্চ বার */}
      <div className="admin-card space-y-4">
        <div className="max-w-md">
          {/* <Input.Search এর বদলে সাধারণ <Input> ব্যবহার করা হলো যাতে ডিজাইন ভেঙে না যায় */}
          <Input
            allowClear
            size="large"
            placeholder="Search roles by name or description..."
            prefix={<FiSearch className="text-text-muted mr-2" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg"
          />
        </div>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={filtered}
          loading={isLoading}
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: <Empty description="No roles found" />,
          }}
        />
      </div>

      <RoleFormModal
        open={modalOpen}
        roleId={editingRoleId}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
