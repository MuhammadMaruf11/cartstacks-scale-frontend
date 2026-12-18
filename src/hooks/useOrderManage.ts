"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { orderManageService } from "@/services/orderManageService";

// PHASE 11EK - hooks of the unified Create / Edit order form. Errors are NOT toasted here: the form shows them next to the
// fields (and in one summary), because a toast disappears before a non-technical user has read what to fix.
const refresh = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["orders"] });
  qc.invalidateQueries({ queryKey: ["dashboard"] });
  qc.invalidateQueries({ queryKey: ["inventory"] });
  qc.invalidateQueries({ queryKey: ["invoices"] });
};

export const useOrderForEdit = (id: string) =>
  useQuery({ queryKey: ["orders", id, "edit-form"], queryFn: () => orderManageService.getById(id), enabled: !!id, staleTime: 0, gcTime: 0 });

export const useCreateManagedOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => orderManageService.create(body),
    onSuccess: (o) => {
      toast.success(`Order ${o.orderNumber} created`);
      refresh(qc);
    },
  });
};

export const useUpdateManagedOrder = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => orderManageService.update(id, body),
    onSuccess: (o) => {
      toast.success(`Order ${o.orderNumber} updated`);
      refresh(qc);
    },
  });
};
