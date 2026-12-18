import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { customersService } from "@/services/customersService";
import type { CustomerListParams, CustomerOrdersParams } from "@/lib/customerOrders";

export const useCustomers = (params?: CustomerListParams) =>
  useQuery({
    queryKey: ["customers", "list", params],
    queryFn: () => customersService.getAll(params),
    placeholderData: keepPreviousData,
  });

export const useCustomerDetail = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["customers", "detail", id],
    queryFn: () => customersService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCustomerOrders = (id: string, params?: CustomerOrdersParams, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["customers", "orders", id, params],
    queryFn: () => customersService.getOrders(id, params),
    enabled: options?.enabled ?? !!id,
    placeholderData: keepPreviousData,
  });
