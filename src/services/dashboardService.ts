import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const dashboardService = {
  getOverview: async () => {
    const { data } = await clientApi.get(endpoints.dashboard.overview);
    return data;
  },
  getRecentOrders: async (limit?: number) => {
    const { data } = await clientApi.get(endpoints.dashboard.recentOrders, {
      params: { limit },
    });
    return data;
  },
  getLowStock: async (limit?: number) => {
    const { data } = await clientApi.get(endpoints.dashboard.lowStock, {
      params: { limit },
    });
    return data;
  },
  getOrderStats: async () => {
    const { data } = await clientApi.get(endpoints.dashboard.orderStats);
    return data;
  },
  getRevenueTrend: async (days?: number) => {
    const { data } = await clientApi.get(endpoints.dashboard.revenueTrend, {
      params: { days },
    });
    return data;
  },
  getVisitorAnalytics: async () => {
    const { data } = await clientApi.get(endpoints.dashboard.visitorAnalytics);
    return data;
  },
  getTopViewedProducts: async (limit?: number) => {
    const { data } = await clientApi.get(endpoints.dashboard.topViewedProducts, {
      params: { limit },
    });
    return data;
  },
  getTopSellingProducts: async (limit?: number) => {
    const { data } = await clientApi.get(endpoints.dashboard.topSellingProducts, {
      params: { limit },
    });
    return data;
  },
};
