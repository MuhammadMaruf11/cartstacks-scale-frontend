"use client";

import SubscriberTable from "./SubscriberTable";
import { useSubscribers, useDeleteSubscriber } from "@/hooks/useSubscribersAdmin";
import { Skeleton } from "antd";
import toast from "react-hot-toast";

export default function SubscribersComp() {
  const { data, isLoading } = useSubscribers({ page: 1, limit: 100 });
  const { mutate: deleteSubscriber } = useDeleteSubscriber();

  const subscribers = data?.data?.data ?? data?.data ?? [];

  const handleExportCSV = () => {
    const rows = ["Email,Subscribed Date", ...subscribers.map((s: any) => `${s.email},${s.createdAt}`)];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Subscribers list exported successfully!");
  };

  return (
    <div className="">
      <div className="mx-auto">
        <div className="admin-page-header">

          <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Subscribers List</h1>
<p className="admin-page-desc">People subscribed to your newsletter.</p>
</div>
          <button
            onClick={handleExportCSV}
            className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-lg font-semibold text-sm transition-all shadow-sm"
          >
            Export CSV
          </button>
        </div>

        {isLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : (
          <SubscriberTable subscribers={subscribers} onDelete={deleteSubscriber} />
        )}
      </div>
    </div>
  );
}
