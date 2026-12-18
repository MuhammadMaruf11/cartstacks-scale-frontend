import { useQuery } from "@tanstack/react-query";
import { inventoryService } from "@/services/inventoryService";

export const useInventory = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  lowStockOnly?: boolean;
  outOfStockOnly?: boolean;
}) =>
  useQuery({
    queryKey: ["inventory", params],
    queryFn: () => inventoryService.getAll(params),
    staleTime: 1000 * 30,
  });

export const useInventorySummary = () =>
  useQuery({
    queryKey: ["inventory", "summary"],
    queryFn: () => inventoryService.getSummary(),
    staleTime: 1000 * 30,
  });

export const useInventoryLedger = (
  id: string,
  params?: { page?: number; limit?: number },
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: ["inventory", id, "ledger", params],
    queryFn: () => inventoryService.getLedger(id, params),
    enabled: options?.enabled ?? !!id,
  });

export const useAllStockLedgerEntries = (params?: { page?: number; limit?: number }) =>
  useQuery({
    queryKey: ["inventory", "ledger-all", params],
    queryFn: () => inventoryService.getAllLedgerEntries(params),
  });
