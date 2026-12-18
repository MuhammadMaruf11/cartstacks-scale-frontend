/* eslint-disable @typescript-eslint/no-explicit-any */
import { logoutApi } from "@/services/authService";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { dispatchAuthSessionEnded } from "@/lib/authSessionState";
import { apiErrorStatus } from "@/lib/apiError";

export const useLogout = () => {
  const router = useRouter();
  return useMutation({
    mutationFn: async () => {
      return await logoutApi("admin");
    },
    onSuccess: () => {
      dispatchAuthSessionEnded("admin");

      toast.success("Logged out successfully!");

      router.replace("/login");
    },
    onError: (error: any) => {
      if (apiErrorStatus(error) === 401) {
        // The logout controller clears only the explicitly selected context on
        // invalid/revoked refresh tokens; mirror that local state transition.
        dispatchAuthSessionEnded("admin");
        toast("Your admin session expired. You have been signed out.");
        router.replace("/login");
        return;
      }
      toast.error("Could not log out. Check your connection and try again.");
    },
  });
};
