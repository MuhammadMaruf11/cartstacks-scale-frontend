"use client";

import { useState } from "react";
import { Alert, Skeleton, Table } from "antd";
import { useCashBank } from "@/hooks/useAccounting";
import type { Period } from "@/services/accountingService";
import { PeriodFilter } from "../_components/PeriodFilter";
import { bdt } from "../_components/format";

export default function CashBankPage() {
  const [period, setPeriod] = useState<Period>({});
  const { data, isLoading, isError } = useCashBank(period);

  return (
    <div className="space-y-4">
      <PeriodFilter value={period} onChange={setPeriod} serverPeriod={data?.period} />
      {data && <Alert type="warning" showIcon title="Movement of recorded transactions only" description={data.note} />}
      {isError && <Alert type="error" showIcon title="Could not load the cash/bank summary." />}
      {isLoading || !data ? (
        <Skeleton active paragraph={{ rows: 5 }} />
      ) : (
        <div className="admin-card">
          <Table
            size="small"
            rowKey="method"
            pagination={false}
            scroll={{ x: 520 }}
            dataSource={data.methods}
            locale={{ emptyText: "No recorded money movement in this period" }}
            columns={[
              { title: "Method", dataIndex: "method" },
              { title: "Money in", dataIndex: "inflow", align: "right", render: bdt },
              { title: "Refunds out", dataIndex: "refunds", align: "right", render: bdt },
              { title: "Expenses out", dataIndex: "expenses", align: "right", render: bdt },
              { title: "Net movement", dataIndex: "net", align: "right", render: (v: number) => <strong>{bdt(v)}</strong> },
            ]}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}><strong>Total</strong></Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">{bdt(data.totals.inflow)}</Table.Summary.Cell>
                <Table.Summary.Cell index={2} align="right">{bdt(data.totals.refunds)}</Table.Summary.Cell>
                <Table.Summary.Cell index={3} align="right">{bdt(data.totals.expenses)}</Table.Summary.Cell>
                <Table.Summary.Cell index={4} align="right"><strong>{bdt(data.totals.net)}</strong></Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
          <p className="mt-3 text-sm text-text-secondary/80">
            Opening and closing balances are not shown: no opening balance or bank statement is recorded, so they would be invented.
            COD appears as its own method — courier remittance is not tracked.
          </p>
        </div>
      )}
    </div>
  );
}
