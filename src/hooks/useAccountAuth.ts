/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { accountService } from "@/services/accountService";
import { safeAuthCallbackUrl } from "@/lib/safeRedirect";
import { withUploadedImage } from "@/lib/customerProfileImage";
import { clearAuthContextQueries, dispatchAuthSessionEnded } from "@/lib/authSessionState";
import { authLoginFailureMessage } from "@/lib/authMessages";
import { apiErrorStatus } from "@/lib/apiError";

function customerSessionFromLogin(response: any) {
  const payload = response?.data?.data ?? response?.data ?? response;
  const user = payload?.user ?? payload;
  if (!user?.id || user.role !== "CUSTOMER") throw new Error("Customer session could not be verified");
  return user;
}

// Safe error message extractor to ensure toast always receives a string
function getErrorMessage(err: any, fallback: string): string {
  const status = err?.response?.status;
  if (!err?.response) return "We couldn't reach the service. Check your connection and try again.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (typeof status === "number" && status >= 500) return "The service is temporarily unavailable. Please try again shortly.";
  if (status === 409) return "An account with these details already exists.";
  return fallback;
}

export const useAccountRegister = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: Parameters<typeof accountService.register>[0]) => {
      return customerSessionFromLogin(await accountService.register(payload));
    },
    onSuccess: (data) => {
      clearAuthContextQueries(queryClient, "customer");
      queryClient.setQueryData(["account", "profile"], data);
      toast.success("Account created successfully!");
      router.replace(safeAuthCallbackUrl(searchParams.get("callbackUrl"), "customer"));
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, "Failed to create account"));
    },
  });
};

export const useAccountLogin = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: Parameters<typeof accountService.login>[0]) => {
      return customerSessionFromLogin(await accountService.login(payload));
    },
    onSuccess: (data) => {
      clearAuthContextQueries(queryClient, "customer");
      queryClient.setQueryData(["account", "profile"], data);
      toast.success("Welcome back!");
      router.replace(safeAuthCallbackUrl(searchParams.get("callbackUrl"), "customer"));
    },
    onError: (err: any) => {
      toast.error(authLoginFailureMessage(err, "customer"));
    },
  });
};

export const useGoogleLink = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Parameters<typeof accountService.googleLink>[0]) => {
      return customerSessionFromLogin(await accountService.googleLink(payload));
    },
    onSuccess: (data) => {
      clearAuthContextQueries(queryClient, "customer");
      queryClient.setQueryData(["account", "profile"], data);
      toast.success("Google account linked.");
      router.replace(safeAuthCallbackUrl("/account", "customer"));
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, "Incorrect password or expired request. Please try Google sign-in again."));
    },
  });
};

export const useForgotPassword = () =>
  useMutation({
    mutationFn: accountService.forgotPassword,
    onSuccess: () => {
      toast.success("If an account exists for that email, a reset link has been sent.");
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, "Something went wrong. Please try again."));
    },
  });

export const useResetPassword = () => {
  const router = useRouter();
  return useMutation({
    mutationFn: accountService.resetPassword,
    onSuccess: () => {
      toast.success("Password reset successfully. Please log in with your new password.");
      router.replace("/account/login");
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, "This reset link is invalid or has expired."));
    },
  });
};

export const useMyProfile = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["account", "profile"],
    queryFn: () => accountService.getProfile(),
    retry: false,
    enabled: options?.enabled ?? true,
  });

export const useUpdatePassword = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: accountService.updatePassword,
    onSuccess: () => {
      toast.success("Password updated successfully!");
      qc.invalidateQueries({ queryKey: ["account", "profile"] });
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, "Failed to update password"));
    },
  });
};

export const useUpdateProfile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: accountService.updateProfile,
    onSuccess: () => {
      toast.success("Profile updated successfully!");
      qc.invalidateQueries({ queryKey: ["account", "profile"] });
    },
    onError: (err: any) => {
      toast.error(getErrorMessage(err, "Failed to update profile"));
    },
  });
};

// MINI PHASE 00E2: upload / change the signed-in customer's own profile image. On success the cached profile is updated
// immediately (no refetch flash) and then revalidated. Errors are surfaced by the caller (inline) - no toast here.
export const useUploadProfileImage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => accountService.uploadProfileImage(file),
    onSuccess: (response) => {
      qc.setQueryData(["account", "profile"], (old: unknown) => withUploadedImage(old, response));
      qc.invalidateQueries({ queryKey: ["account", "profile"] });
    },
  });
};

export const useMyDashboard = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["account", "dashboard"],
    queryFn: () => accountService.getMyDashboard(),
    enabled: options?.enabled ?? true,
  });

export const useMyOrders = (params?: { page?: number; limit?: number }) =>
  useQuery({
    queryKey: ["account", "orders", params],
    queryFn: () => accountService.getMyOrders(params),
  });

// Post-order coupons generated from the logged-in customer's own orders.
export const useMyCoupons = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["account", "coupons"],
    queryFn: () => accountService.getMyCoupons(),
    enabled: options?.enabled ?? true,
  });

export const useMyOrderDetail = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["account", "orders", id],
    queryFn: () => accountService.getMyOrderDetail(id),
    enabled: options?.enabled ?? !!id,
  });

// Real status history (status + timestamp only) for the customer's own order.
export const useMyOrderTimeline = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["account", "orders", id, "timeline"],
    queryFn: () => accountService.getMyOrderTimeline(id),
    enabled: options?.enabled ?? !!id,
  });

export async function logoutCustomer() {
  try {
    await accountService.logout();
  } catch (error) {
    if (apiErrorStatus(error) !== 401) throw error;
  }
  dispatchAuthSessionEnded("customer");
}
