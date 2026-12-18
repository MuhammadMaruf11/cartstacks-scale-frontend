/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Modal, Input, Switch, Form } from "antd";
import PermissionPicker from "./PermissionPicker";
import {
  usePermissionsCatalog,
  useRole,
  useCreateRole,
  useUpdateRole,
} from "@/hooks/useRbac";

interface Props {
  open: boolean;
  roleId?: string | null; // null/undefined => create mode
  onClose: () => void;
}

// ROLE MANAGEMENT UI (sections 9 & 29) — create/edit in one modal, clean
// grouped permission picker, loading skeleton while fetching an existing
// role's current permissions, success/error feedback via the mutation
// hooks (see useRbac.ts).
export default function RoleFormModal({ open, roleId, onClose }: Props) {
  const isEdit = !!roleId;
  const { data: role, isLoading: isLoadingRole } = useRole(roleId ?? undefined);
  const { data: allPermissions, isLoading: isLoadingPermissions } =
    usePermissionsCatalog();
  const { mutate: createRole, isPending: isCreating } = useCreateRole();
  const { mutate: updateRole, isPending: isUpdating } = useUpdateRole();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    if (isEdit && role) {
      setName(role.name);
      setDescription(role.description ?? "");
      setIsActive(role.isActive);
      setSelectedIds(new Set(role.permissions.map((p: any) => p.id)));
    } else if (!isEdit) {
      setName("");
      setDescription("");
      setIsActive(true);
      setSelectedIds(new Set());
    }
  }, [open, isEdit, role]);

  const isSystemRole = isEdit && role?.isSystem;
  const isSaving = isCreating || isUpdating;

  function handleSubmit() {
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      isActive,
      permissionIds: isSystemRole ? undefined : Array.from(selectedIds),
    };
    if (isEdit && roleId) {
      updateRole({ id: roleId, payload }, { onSuccess: onClose });
    } else {
      createRole(payload, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      okText={isEdit ? "Save changes" : "Create role"}
      confirmLoading={isSaving}
      title={isEdit ? `Edit role — ${role?.name ?? ""}` : "Create role"}
      width={780}
      destroyOnHidden
    >
      {isEdit && isLoadingRole ? (
        <div className="py-10 text-center text-text-muted">Loading role…</div>
      ) : (
        <Form layout="vertical" className="mt-2">
          {isSystemRole && (
            <div className="mb-4 rounded-lg border border-badge-flash/30 bg-badge-flash/10 px-3 py-2 text-xs text-badge-flash">
              This is a protected system role. It always has every active
              permission and cannot be deactivated or have its permissions
              edited — only the name/description can be changed.
            </div>
          )}
          <Form.Item label="Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
          </Form.Item>
          <Form.Item label="Description">
            <Input.TextArea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={300}
            />
          </Form.Item>
          <Form.Item label="Active">
            <Switch
              checked={isActive}
              disabled={!!isSystemRole}
              onChange={setIsActive}
            />
          </Form.Item>
          <Form.Item label="Permissions">
            {isLoadingPermissions ? (
              <div className="py-6 text-center text-text-muted">
                Loading permissions…
              </div>
            ) : isSystemRole ? (
              <div className="text-sm text-text-secondary/70">
                All {allPermissions?.length ?? 0} active permissions (always,
                automatically).
              </div>
            ) : (
              <PermissionPicker
                allPermissions={allPermissions ?? []}
                selectedIds={selectedIds}
                onChange={setSelectedIds}
                disabled={isSaving}
              />
            )}
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
}
