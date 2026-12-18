/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { LoginFormData } from "../_components/LoginForm.schema";
import { adminLogin } from "../_services/authService";
import { safeAuthCallbackUrl } from "@/lib/safeRedirect";
import { clearAuthContextQueries } from "@/lib/authSessionState";
import { authLoginFailureMessage } from "@/lib/authMessages";

export const useLogin = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (credentials: LoginFormData) => {
      const response = await adminLogin(credentials);
      const payload = response?.data?.data ?? response?.data ?? response;
      const user = payload?.user ?? payload;
      if (!user?.id || !["SUPER_ADMIN", "ADMIN", "STAFF"].includes(user.role)) {
        throw new Error("This account is not authorized for admin access.");
      }
      return user;
    },
    onSuccess: (data) => {
      clearAuthContextQueries(queryClient, "admin");
      queryClient.setQueryData(["auth-session", "admin"], data);

      toast.success("Login successful!");
      router.replace(safeAuthCallbackUrl(searchParams.get("callbackUrl"), "admin"));
    },
    onError: (error: any) => {
      toast.error(authLoginFailureMessage(error, "admin"));
    },
  });
};
