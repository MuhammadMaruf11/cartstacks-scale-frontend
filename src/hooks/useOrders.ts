"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { lifecycleErrorMessage } from "@/lib/orderLifecycleError";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ordersService, type ItemsEditPayload } from "@/services/ordersService";
import { websiteOrdersService } from "@/services/orderCrudService";
import { clientApi } from "@/lib/axios";
import toast from "react-hot-toast";

export const useOrders = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    paymentStatus?: string;
    dateFrom?: string;
    dateTo?: string;
    paymentMethod?: string;
    source?: "admin" | "storefront" | "imported";
    sourcePlatform?: string;
    platform?: string; // 11EG: platform name from /orders/platforms
    sku?: string; // 11EK: matches ProductVariation.sku through the order items
    sortBy?: "createdAt" | "total" | "orderNumber" | "status";
    sortOrder?: "asc" | "desc";
  },
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: ["orders", params],
    queryFn: () => ordersService.getAll(params),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 30,
    // Keep the previous page on screen while the next one loads (no flicker).
    placeholderData: (prev) => prev,
  });

// Phase 11ED-A: Deleted Orders (trash) list from GET /orders/deleted (orders.restore OR orders.delete).
export const useDeletedOrders = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: "createdAt" | "total" | "orderNumber" | "status";
    sortOrder?: "asc" | "desc";
  },
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: ["orders", "deleted", params],
    queryFn: () => ordersService.listDeleted(params),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 30,
    placeholderData: (prev) => prev,
  });

// Phase 11EE: platforms that have orders (filters / the next phase's CSV tools).
export const useOrderPlatforms = () =>
  useQuery({
    queryKey: ["orders", "platforms"],
    queryFn: () => ordersService.listPlatforms(),
    staleTime: 1000 * 60,
  });

export const useOrderHistory = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["orders", id, "history"],
    queryFn: () => ordersService.getHistory(id),
    enabled: options?.enabled ?? !!id,
  });

// PHASE 11EI: full audit trail needs orders.audit, otherwise the basic typed events (old/new detail withheld by the server).
export const useOrderAuditEvents = (id: string, full: boolean) =>
  useQuery({
    queryKey: ["orders", id, "audit-events", full ? "full" : "basic"],
    queryFn: () =>
      full ? ordersService.getAuditTrail(id) : ordersService.getEvents(id),
    enabled: !!id,
  });

export const useAdminOrderProducts = (search: string) =>
  useQuery({
    queryKey: ["orders", "admin-products", search],
    queryFn: () => ordersService.adminSearchProducts(search),
    staleTime: 1000 * 20,
  });

// Review step: server validates + prices the order and persists nothing.
export const useAdminOrderPreview = () =>
  useMutation({ mutationFn: ordersService.adminPreview });

export const useAdminCreateOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ordersService.adminCreate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
};

// Mini Phase 05: "N Orders" of Customer Information (cheap counts) and the paged customer history. Keys start with
// ["orders", id, ...] so every order mutation that invalidates ["orders"] also refreshes them.
export const useCustomerOrderSummary = (
  id: string,
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: ["orders", id, "customer-summary"],
    queryFn: () => ordersService.getCustomerSummary(id),
    enabled: options?.enabled ?? !!id,
    staleTime: 1000 * 30,
  });

export const useCustomerOrders = (
  id: string,
  params: Record<string, string | number>,
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: ["orders", id, "customer-orders", params],
    queryFn: () => ordersService.getCustomerOrders(id, params),
    enabled: options?.enabled ?? !!id,
    staleTime: 1000 * 30,
    placeholderData: (prev) => prev,
  });

export const useOrderDetail = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["orders", id],
    queryFn: () => ordersService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCreateOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ordersService.create,
    onSuccess: () => {
      toast.success("Order placed successfully!");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      // Works with both the flat and the legacy nested error body (lib/apiError).
      const text = apiErrorMessage(err, "Failed to create order");
      console.error("Error creating order:", text);
      toast.error(text);
    },
  });
};

export const useUpdateOrderStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ordersService.updateStatus,
    onSuccess: () => {
      toast.success("Order status updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err: any) => {
      toast.error(apiErrorMessage(err, "Failed to update order status"));
    },
  });
};

// MINI PHASE 00G: Super Admin override state (server authority) and the confirmed move to PROCESSING.
export const useProcessingOverrideState = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["orders", id, "override-state"],
    queryFn: () => ordersService.getProcessingOverrideState(id),
    enabled: !!id && enabled,
    retry: false,
  });

export const useOverrideToProcessing = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => ordersService.overrideToProcessing(id),
    onSuccess: () => {
      toast.success("Order moved to Processing. Editing is unlocked.");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err: any) =>
      toast.error(
        apiErrorMessage(err, "Could not move the order to Processing"),
      ),
  });
};

export const useUpdatePaymentStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ordersService.updatePaymentStatus,
    onSuccess: () => {
      toast.success("Payment status updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      toast.error(apiErrorMessage(err, "Failed to update payment status"));
    },
  });
};

// Failed-delivery parcel status (Pending -> Received); separate from the main order status.
export const useSetFailedDeliveryStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "PENDING" | "RECEIVED";
    }) =>
      (
        await clientApi.patch(`/v1/orders/${id}/failed-delivery-status`, {
          status,
        })
      ).data,
    onSuccess: (_d, v) => {
      toast.success(
        v.status === "RECEIVED" ? "Marked as received" : "Marked as pending",
      );
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) =>
      toast.error(
        apiErrorMessage(err, "Failed to update the failed-delivery status"),
      ),
  });
};

// Restore a soft-deleted order (needs orders.restore). The order returns as CANCELLED; stock is never touched.
export const useRestoreOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ordersService.restore(id),
    onSuccess: () => {
      toast.success("Order restored");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(
        lifecycleErrorMessage(
          apiErrorStatus(err),
          apiErrorMessage(err, ""),
          "restore",
        ),
      );
      // 404/409 mean the trash list is stale (already restored, changed, gone): refresh it and the live list.
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
};

// Delete a cancelled order record (needs the orders.delete permission; the server refuses anything else).
// The optional reason is recorded with the soft delete. The order list is refreshed on success, and also on failure
// (e.g. the order was changed by someone else) so a stale row does not keep offering a Delete the server now refuses.
export const useDeleteOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      ordersService.delete(id, reason),
    onSuccess: () => {
      toast.success("Order deleted");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(
        lifecycleErrorMessage(
          apiErrorStatus(err),
          apiErrorMessage(err, ""),
          "delete",
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
};

// Item / quantity edit of a PENDING order. Review step uses dryRun (nothing saved); the save refreshes every order view.
// route="website" sends it to PATCH /orders/website/:id/items (11EB); the default keeps the existing /orders/:id/items.
export const useUpdateOrderItems = (route?: "website") => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & ItemsEditPayload) =>
      route === "website"
        ? websiteOrdersService.updateItems(id, payload)
        : ordersService.updateItems(id, payload),
    onSuccess: (_d, v) => {
      if (v.dryRun) return;
      toast.success("Order items updated");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) =>
      toast.error(apiErrorMessage(err, "Failed to update the order items")),
  });
};
