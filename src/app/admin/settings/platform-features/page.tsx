"use client";

import { useState } from "react";
import { Alert, Button, Card, Empty, Skeleton, Space, Switch, Tag, Typography } from "antd";
import { usePermissions } from "@/hooks/usePermissions";
import { usePlatformFeatureConfig, useUpdatePlatformFeatures } from "@/hooks/usePlatformFoundation";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";

export default function PlatformFeaturesPage() {
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const canView = hasPermission("platform.features.view");
  const canManage = hasPermission("platform.features.manage");
  const query = usePlatformFeatureConfig(canView);
  const update = useUpdatePlatformFeatures();
  const [error, setError] = useState("");

  const patch = async (kind: "modules" | "flags" | "ui", id: string, value: boolean) => {
    if (!query.data || !canManage) return;
    setError("");
    try {
      await update.mutateAsync({ expectedRevision: query.data.revision, [kind]: { [id]: value } });
      await query.refetch();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save this platform setting. Refresh and try again."));
    }
  };

  if (permissionsLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (!canView) return <Alert type="warning" showIcon title="Platform feature management is restricted" description="Your account does not have platform.features.view access." />;
  if (query.isLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (query.isError || !query.data) {
    if (apiErrorStatus(query.error) === 403) return <Alert type="warning" showIcon title="Platform feature access denied" description="The backend requires platform.features.view and an Admin or Super Admin account. Confirm the active Admin role and its permission assignment." />;
    return <Alert type="error" showIcon title="Could not load platform features" description={apiErrorMessage(query.error, "Check your connection and access, then retry.")} action={<Button onClick={() => query.refetch()}>Retry</Button>} />;
  }

  return (
    <div className="space-y-5">
      <div className="admin-page-header"><div><h1 className="admin-page-title">Platform Features</h1><p className="admin-page-desc">Manage supported module enablement, navigation visibility and operational switches.</p></div></div>
      {!canManage && <Alert type="info" showIcon title="Read only" description="Your role can view these settings but cannot change them." />}
      {error && <Alert type="error" showIcon title="Could not save change" description={error} />}
      {query.data.issues.length > 0 && <Alert type="warning" showIcon title="Configuration needs review" description={query.data.issues.join(" ")} />}

      <Card title="Module availability" size="small">
        <div className="divide-y divide-border-subtle">
          {query.data.modules.map((module) => <div key={module.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Typography.Text strong>{module.name}</Typography.Text>{module.protected && <Tag>Protected core</Tag>}{!module.disableable && !module.protected && <Tag>Visibility only</Tag>}</div><Typography.Paragraph type="secondary" className="mb-1">{module.description}</Typography.Paragraph>{module.enabledDependents.length > 0 && <Typography.Text type="secondary">Required by: {module.enabledDependents.join(", ")}</Typography.Text>}</div>
            <Space className="shrink-0" wrap>
              <label className="text-sm">Enabled</label><Switch checked={module.enabled} disabled={!canManage || module.protected || !module.disableable || update.isPending} onChange={(value) => void patch("modules", module.id, value)} />
              <label className="ml-2 text-sm">Navigation visible</label><Switch checked={module.uiVisible} disabled={!canManage || module.protected || update.isPending} onChange={(value) => void patch("ui", module.id, value)} />
            </Space>
          </div>)}
        </div>
      </Card>

      <Card title="Operational and rollout flags" size="small">
        {query.data.flags.length === 0 ? <Empty description="No feature flags are registered" /> : <div className="divide-y divide-border-subtle">{query.data.flags.map((flag) => <div key={flag.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><Typography.Text strong>{flag.name}</Typography.Text><Tag>{flag.kind === "kill_switch" ? "Operational switch" : "Rollout"}</Tag></div><Typography.Paragraph type="secondary" className="mb-0">{flag.description}</Typography.Paragraph><Typography.Text type="secondary">{flag.id}</Typography.Text></div><Switch checked={flag.value} disabled={!canManage || update.isPending} onChange={(value) => void patch("flags", flag.id, value)} /></div>)}</div>}
      </Card>
    </div>
  );
}
