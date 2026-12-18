import { useQuery } from "@tanstack/react-query";
import { dashboardService } from "@/services/dashboardService";

const STALE_TIME = 1000 * 60; // dashboard numbers change often; keep this short

export const useDashboardOverview = () =>
  useQuery({
    queryKey: ["dashboard", "overview"],
    queryFn: () => dashboardService.getOverview(),
    staleTime: STALE_TIME,
  });

export const useRecentOrders = (limit = 10) =>
  useQuery({
    queryKey: ["dashboard", "recent-orders", limit],
    queryFn: () => dashboardService.getRecentOrders(limit),
    staleTime: STALE_TIME,
  });

export const useLowStockAlerts = (limit = 10) =>
  useQuery({
    queryKey: ["dashboard", "low-stock", limit],
    queryFn: () => dashboardService.getLowStock(limit),
    staleTime: STALE_TIME,
  });

export const useOrderStats = () =>
  useQuery({
    queryKey: ["dashboard", "order-stats"],
    queryFn: () => dashboardService.getOrderStats(),
    staleTime: STALE_TIME,
  });

export const useRevenueTrend = (days = 30) =>
  useQuery({
    queryKey: ["dashboard", "revenue-trend", days],
    queryFn: () => dashboardService.getRevenueTrend(days),
    staleTime: STALE_TIME,
  });

export const useVisitorAnalytics = () =>
  useQuery({
    queryKey: ["dashboard", "visitor-analytics"],
    queryFn: () => dashboardService.getVisitorAnalytics(),
    staleTime: STALE_TIME,
  });

export const useTopViewedProducts = (limit = 5) =>
  useQuery({
    queryKey: ["dashboard", "top-viewed-products", limit],
    queryFn: () => dashboardService.getTopViewedProducts(limit),
    staleTime: STALE_TIME,
  });

export const useTopSellingProducts = (limit = 5) =>
  useQuery({
    queryKey: ["dashboard", "top-selling-products", limit],
    queryFn: () => dashboardService.getTopSellingProducts(limit),
    staleTime: STALE_TIME,
  });
