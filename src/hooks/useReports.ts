import { useQuery } from "@tanstack/react-query";
import { reportsService } from "@/services/reportsService";

export const useSalesReport = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: ["reports", "sales", params],
    queryFn: () => reportsService.getSales(params),
  });

export const useOrderReport = () =>
  useQuery({ queryKey: ["reports", "orders"], queryFn: () => reportsService.getOrders() });

export const useProductReport = () =>
  useQuery({ queryKey: ["reports", "products"], queryFn: () => reportsService.getProducts() });

export const useInventoryReport = () =>
  useQuery({ queryKey: ["reports", "inventory"], queryFn: () => reportsService.getInventory() });

export const useCustomerReport = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: ["reports", "customers", params],
    queryFn: () => reportsService.getCustomers(params),
  });

export const usePurchaseReport = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: ["reports", "purchases", params],
    queryFn: () => reportsService.getPurchases(params),
  });
