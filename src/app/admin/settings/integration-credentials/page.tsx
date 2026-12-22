"use client";

import { useMemo, useState } from "react";
import { Alert, Button, Card, Form, Input, Skeleton, Space, Tag, Typography } from "antd";
import { useAdminSession } from "@/hooks/useAdminSession";
import { useCredentialMutation, useCredentialStatuses } from "@/hooks/usePlatformFoundation";
import { platformFoundationService } from "@/services/platformFoundationService";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { initialGateways } from "../(page-settings)/payment-gateway/_components/PaymentGatewayData";

type CredentialField = { integration: string; field: string; label: string; configured: boolean; legacy: boolean };

export default function IntegrationCredentialsPage() {
  const { user } = useAdminSession();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const statuses = useCredentialStatuses(isSuperAdmin);
  const mutation = useCredentialMutation();
  const [error, setError] = useState("");
  const [form] = Form.useForm<Record<string, string>>();
  const [busyField, setBusyField] = useState("");

  // Use the existing gateway catalog and field names returned by the vault status API. Do not
  // fetch the generic settings record here because older installations may still hold plaintext.
  const gateways = useMemo(() => {
    const ids = new Set(initialGateways.filter((gateway) => gateway.id !== "1").map((gateway) => gateway.id));
    for (const status of statuses.data ?? []) {
      if (status.integration !== "payment_gateway") continue;
      for (const name of [...status.configured, ...status.legacyPlaintext]) {
        const match = /^gateways\.([A-Za-z0-9_-]{1,64})\.(?:apiKey|apiSecret)$/.exec(name);
        if (match) ids.add(match[1]);
      }
    }
    return [...ids].map((id) => ({ id, name: initialGateways.find((gateway) => gateway.id === id)?.name ?? `Gateway ${id}` }));
  }, [statuses.data]);

  const fields = useMemo<CredentialField[]>(() => {
    const all = statuses.data ?? [];
    const result: CredentialField[] = [];
    const add = (integration: string, field: string, label: string) => {
      const status = all.find((entry) => entry.integration === integration);
      result.push({ integration, field, label, configured: !!status?.configured.includes(field), legacy: !!status?.legacyPlaintext.includes(field) });
    };
    add("ecommerce_tracking", "fbAccessToken", "Meta server access token");
    add("ecommerce_tracking", "ga4ApiSecret", "GA4 API secret");
    for (const gateway of gateways) {
      add("payment_gateway", `gateways.${gateway.id}.apiKey`, `${gateway.name} API key / Store ID`);
      add("payment_gateway", `gateways.${gateway.id}.apiSecret`, `${gateway.name} API secret`);
    }
    return result;
  }, [gateways, statuses.data]);

  const save = async (field: CredentialField) => {
    const value = form.getFieldValue(field.field)?.trim();
    if (!value) return;
    setError(""); setBusyField(field.field);
    try {
      await mutation.mutateAsync(() => field.configured
        ? platformFoundationService.rotateCredential(field.integration, field.field, value)
        : platformFoundationService.setCredentials(field.integration, { [field.field]: value }));
      form.setFieldValue(field.field, "");
      await statuses.refetch();
    } catch (err) { setError(apiErrorMessage(err, "Could not save the credential. Check vault configuration and try again.")); }
    finally { setBusyField(""); }
  };

  const remove = async (field: CredentialField) => {
    setError(""); setBusyField(field.field);
    try { await mutation.mutateAsync(() => platformFoundationService.removeCredential(field.integration, field.field)); await statuses.refetch(); }
    catch (err) { setError(apiErrorMessage(err, "Could not remove the credential.")); }
    finally { setBusyField(""); }
  };

  if (!isSuperAdmin) return <Alert type="warning" showIcon title="Credential management is restricted" description="Only a Super Admin can view or change integration credential status." />;
  if (statuses.isLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (statuses.isError || !statuses.data) {
    const vaultNotReady = apiErrorStatus(statuses.error) === 503;
    return <Alert type={vaultNotReady ? "warning" : "error"} showIcon title={vaultNotReady ? "Credential vault is not active" : "Could not load credential status"} description={vaultNotReady ? "The backend vault is opt-in and is not enabled or its encryption key configuration is unavailable. No credentials were loaded. Ask the backend operator to verify the protected vault configuration." : apiErrorMessage(statuses.error, "Check your connection and access, then retry.")} action={!vaultNotReady ? <Button onClick={() => statuses.refetch()}>Retry</Button> : undefined} />;
  }

  return <div className="space-y-5">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Integration Credentials</h1><p className="admin-page-desc">Set or rotate credentials without reading existing secret values.</p></div></div>
    <Alert type="info" showIcon title="Secrets are write-only here" description="Stored credentials are never returned to this page. Entering a new value replaces or rotates it; clear the field after saving to remove it from the form." />
    {error && <Alert type="error" showIcon title="Credential change failed" description={error} />}
    <Form form={form} layout="vertical">
      {statuses.data.map((status) => <Card key={status.integration} size="small" title={status.integration.replaceAll("_", " ")} extra={<Tag color={status.vaultEnabled ? "green" : "default"}>{status.vaultEnabled ? "Vault enabled" : "Vault disabled"}</Tag>} className="mb-4">
        {fields.filter((field) => field.integration === status.integration).map((field) => <div key={field.field} className="grid gap-2 border-b border-border-subtle py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,2fr)_auto] sm:items-end">
          <div><Typography.Text strong>{field.label}</Typography.Text><div className="mt-1 flex gap-2">{field.configured ? <Tag color="green">Configured</Tag> : <Tag>Not configured</Tag>}{field.legacy && <Tag color="orange">Legacy plaintext in settings</Tag>}</div></div>
          <Form.Item name={field.field} className="mb-0"><Input.Password autoComplete="new-password" placeholder={field.configured ? "Enter replacement value" : "Enter credential"} /></Form.Item>
          <Space><Button type="primary" loading={busyField === field.field} onClick={() => void save(field)}>{field.configured ? "Rotate" : "Save"}</Button>{(field.configured || field.legacy) && <Button danger loading={busyField === field.field} onClick={() => void remove(field)}>Remove</Button>}</Space>
        </div>)}
        {status.legacyPlaintext.length > 0 && <Typography.Paragraph type="warning" className="mb-0 mt-3">Legacy plaintext fields are reported by name only. Saving a new value moves that field through the vault contract.</Typography.Paragraph>}
      </Card>)}
  </Form>
  </div>;
}
