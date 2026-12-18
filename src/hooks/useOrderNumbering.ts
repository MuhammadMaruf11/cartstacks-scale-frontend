"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orderNumberingService } from "@/services/orderNumberingService";

export const useOrderNumbering = (enabled = true) =>
  useQuery({
    queryKey: ["order-numbering"],
    queryFn: orderNumberingService.overview,
    staleTime: 30_000,
    enabled,
  });

export const useUpdateShopNumbering = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ storeId, ...body }: { storeId: string; prefix?: string; separator?: string; padding?: number; nextValue?: number }) =>
      orderNumberingService.updateShop(storeId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["order-numbering"] }),
  });
};
