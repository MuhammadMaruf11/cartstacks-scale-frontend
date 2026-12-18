import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { postProfileImage } from "@/lib/customerProfileImage";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/authTransport";

export const accountService = {
  register: async (payload: { name: string; email: string; password: string; phone?: string }) => {
    const { data } = await clientApi.post(endpoints.auth.register, payload, { timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  login: async (payload: { email: string; password: string }) => {
    const { data } = await clientApi.post(endpoints.auth.login, payload, { timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  logout: async () => {
    const { data } = await clientApi.post(endpoints.auth.logout, undefined, {
      timeout: AUTH_REQUEST_TIMEOUT_MS,
      headers: { "X-Auth-Context": "customer" },
    });
    return data;
  },
  googleLink: async (payload: { password: string }) => {
    const { data } = await clientApi.post(endpoints.auth.googleLink, payload);
    return data;
  },
  forgotPassword: async (payload: { email: string }) => {
    const { data } = await clientApi.post(endpoints.auth.forgotPassword, payload);
    return data;
  },
  resetPassword: async (payload: { token: string; newPassword: string }) => {
    const { data } = await clientApi.post(endpoints.auth.resetPassword, payload);
    return data;
  },
  getProfile: async () => {
    const { data } = await clientApi.get(endpoints.admin.profile, {
      timeout: AUTH_REQUEST_TIMEOUT_MS,
      headers: { "X-Auth-Context": "customer" },
    });
    return data;
  },
  updateProfile: async (payload: {
    name?: string;
    email?: string;
    phone?: string | null;
    address?: string | null;
    // Mini Phase 12: omit = leave stored values alone, null = clear, string = set (validated server-side)
    addressDivisionId?: string | null;
    addressDistrictId?: string | null;
    addressThanaId?: string | null;
  }) => {
    const { data } = await clientApi.patch(endpoints.admin.updateProfile, payload);
    return data;
  },
  // MINI PHASE 00E2: multipart upload to POST /v1/users/me/image (own image only; the id comes from the session token).
  uploadProfileImage: (file: File) => postProfileImage(clientApi, endpoints.users.myImage, file),
  removeProfileImage: async () => {
    const { data } = await clientApi.delete(endpoints.users.myImage);
    return data;
  },
  getDashboardProfile: async () => {
    const { data } = await clientApi.get(endpoints.admin.profile, { headers: { "X-Auth-Context": "admin" }, timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  updateDashboardProfile: async (payload: { name: string; phone?: string | null; address?: string | null }) => {
    const { data } = await clientApi.patch(endpoints.admin.updateProfile, payload, { headers: { "X-Auth-Context": "admin" } });
    return data;
  },
  uploadDashboardProfileImage: async (file: File) => {
    const form = new FormData();
    form.append("file", file, file.name);
    const { data } = await clientApi.post(endpoints.users.myImage, form, { headers: { "Content-Type": "multipart/form-data", "X-Auth-Context": "admin" } });
    return data;
  },
  removeDashboardProfileImage: async () => {
    const { data } = await clientApi.delete(endpoints.users.myImage, { headers: { "X-Auth-Context": "admin" } });
    return data;
  },
  updateDashboardPassword: async (payload: { currentPassword: string; newPassword: string }) => {
    const { data } = await clientApi.patch(endpoints.users.changeMyPassword, payload, { headers: { "X-Auth-Context": "admin" } });
    return data;
  },
  updatePassword: async (payload: { currentPassword: string; newPassword: string }) => {
    const { data } = await clientApi.patch(endpoints.users.changeMyPassword, payload);
    return data;
  },
  getSuperAdminProfile: async () => {
    const { data } = await clientApi.get(endpoints.users.superAdminProfile, {
      headers: { "X-Auth-Context": "admin" },
      timeout: AUTH_REQUEST_TIMEOUT_MS,
    });
    return data;
  },
  updateSuperAdminProfile: async (payload: { name: string; phone?: string | null; address?: string | null }) => {
    const { data } = await clientApi.patch(endpoints.users.superAdminProfile, payload, {
      headers: { "X-Auth-Context": "admin" },
    });
    return data;
  },
  uploadSuperAdminProfileImage: (file: File) =>
    postProfileImage(clientApi, endpoints.users.superAdminProfileImage, file),
  removeSuperAdminProfileImage: async () => {
    const { data } = await clientApi.delete(endpoints.users.superAdminProfileImage, {
      headers: { "X-Auth-Context": "admin" },
    });
    return data;
  },
  changeSuperAdminPassword: async (payload: { currentPassword: string; newPassword: string }) => {
    const { data } = await clientApi.patch(endpoints.users.superAdminProfilePassword, payload, {
      headers: { "X-Auth-Context": "admin" },
    });
    return data;
  },
  getMyOrders: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.orders.myList, { params, timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  getMyCoupons: async () => {
    const { data } = await clientApi.get(endpoints.coupons.mine, { timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  getMyOrderDetail: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.myDetail(id), { timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  getMyOrderTimeline: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.myTimeline(id), { timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
  getMyDashboard: async () => {
    const { data } = await clientApi.get(endpoints.orders.myDashboard, { timeout: AUTH_REQUEST_TIMEOUT_MS });
    return data;
  },
};
