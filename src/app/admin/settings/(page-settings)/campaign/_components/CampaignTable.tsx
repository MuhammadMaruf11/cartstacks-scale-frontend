/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Button, Input, Modal, Select, Table, Tooltip } from "antd";
import { useRouter } from "next/navigation";
import { BiEdit, BiTrash } from "react-icons/bi";
import { useCampaigns, useDeleteCampaign } from "@/hooks/useCampaign";
import { usePermissions } from "@/hooks/usePermissions";
import { campaignService } from "@/services/campaignService";
import {
  CAMPAIGN_STATUS_OPTIONS,
  EXPORT_FALLBACK_ERROR,
  campaignFilterParams,
  canExportCampaigns,
  exportButtonState,
  exportSuccessMessage,
  type CampaignStatusFilter,
} from "./campaignExport";
import { overlapBadgeText, overlapDetail } from "./campaignOverlap";
import { DELETE_CONFIRM_BODY, canDeleteCampaigns, deleteBlockedReason, deleteConfirmTitle } from "./campaignDelete";

export default function CampaignTable() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CampaignStatusFilter | undefined>();
  const [exporting, setExporting] = useState(false);

  // Debounce the search box so the list (and the export) follow what was typed without a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  // The SAME filter params drive the list and the CSV export, so the file always matches what the table shows.
  const filterParams = campaignFilterParams({ search, status });
  const { data, isLoading } = useCampaigns({ page: 1, limit: 50, ...filterParams });
  const { mutate: deleteCampaign, isPending: deleting } = useDeleteCampaign();
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();

  const campaigns = data?.data?.data ?? data?.data ?? [];
  const total: number | undefined = data?.data?.meta?.total ?? (data ? campaigns.length : undefined);
  const exportState = exportButtonState({
    canExport: canExportCampaigns(hasPermission),
    permissionsLoading,
    listLoading: isLoading,
    rowCount: total,
    exporting,
  });

  // PHASE 06B — confirmation names the campaign; a live campaign is blocked up front (the server enforces the same rule and
  // also refuses campaigns that order lines still reference, which is shown as the error message).
  function confirmDelete(record: any) {
    const blocked = deleteBlockedReason(record);
    if (blocked) {
      Modal.warning({ title: "This campaign cannot be deleted", content: blocked });
      return;
    }
    Modal.confirm({
      title: deleteConfirmTitle(record),
      content: DELETE_CONFIRM_BODY,
      okText: "Delete campaign",
      okButtonProps: { danger: true },
      cancelText: "Cancel",
      onOk: () => deleteCampaign(record.id),
    });
  }

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    try {
      const { rows } = await campaignService.exportCsv(filterParams);
      toast.success(exportSuccessMessage(rows));
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : EXPORT_FALLBACK_ERROR);
    } finally {
      setExporting(false);
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Active":
        return "bg-tertiary/10 text-tertiary border-tertiary/20";
      case "Upcoming":
        return "bg-badge-flash/10 text-badge-flash border-badge-flash/30";
      default:
        return "bg-surface-muted text-text-secondary/70 border-border-subtle";
    }
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 60,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: "Campaign Name",
      dataIndex: "name",
      key: "name",
      render: (name: string) => <span className="font-semibold text-text-secondary">{name}</span>,
    },
    {
      title: "Products",
      key: "products",
      render: (_: any, record: any) => (
        <span className="text-text-secondary/80">{record._count?.products ?? 0} products</span>
      ),
    },
    {
      title: "Period",
      key: "period",
      render: (_: any, record: any) => (
        <span className="text-text-secondary/80 text-sm">
          {new Date(record.startsAt).toLocaleDateString()} — {new Date(record.endsAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string, record: any) => (
        <div className="flex flex-col items-start gap-1">
          <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${getStatusBadge(status)}`}>
            {status}
          </span>
          {overlapBadgeText(record.overlaps) && (
            <Tooltip title={overlapDetail(record.overlaps)}>
              <span className="text-xs font-medium text-badge-flash">⚠ {overlapBadgeText(record.overlaps)}</span>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 150,
      render: (_: string, record: any) => (
        <div className="flex items-center gap-2">
          <Button
            onClick={() => router.push(`/admin/settings/campaign/${record.id}`)}
            variant="filled"
            color="blue"
            className=" text-sm font-medium"
            aria-label={`Edit campaign ${record.name}`}
          >
            <BiEdit />
          </Button>
          {canDeleteCampaigns(hasPermission) && (
            <Button
              variant="filled"
              color="red"
              size="small"
              icon={<BiTrash />}
              disabled={deleting}
              onClick={() => confirmDelete(record)}
              aria-label={`Delete campaign ${record.name}`}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <div className="flex flex-col gap-3 p-4 md:flex-row md:flex-wrap md:items-center">
        <Input.Search
          allowClear
          placeholder="Search campaign name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="w-full md:w-72"
          aria-label="Search campaigns by name"
        />
        <Select
          allowClear
          placeholder="Status"
          value={status}
          onChange={(v) => setStatus(v ?? undefined)}
          className="w-full md:w-40"
          options={[...CAMPAIGN_STATUS_OPTIONS]}
          aria-label="Filter campaigns by status"
        />
        {exportState.visible && (
          <div className="md:ml-auto">
            <Tooltip title={exportState.hint}>
              {/* the span lets the tooltip show on a disabled button */}
              <span>
                <Button
                  onClick={handleExport}
                  disabled={exportState.disabled}
                  loading={exportState.loading}
                  aria-label="Export campaigns to CSV"
                >
                  Export CSV
                </Button>
              </span>
            </Tooltip>
          </div>
        )}
      </div>
      <Table dataSource={campaigns} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 10 }} />
    </div>
  );
}
