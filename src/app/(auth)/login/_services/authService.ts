import endpoints from "@/lib/endpoints";
import { LoginFormData } from "../_components/LoginForm.schema";
import { clientApi } from "@/lib/axios";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/authTransport";

export async function adminLogin(credentials: LoginFormData) {
  const response = await clientApi.post(endpoints.auth.adminLogin, credentials, { timeout: AUTH_REQUEST_TIMEOUT_MS });
  return response.data;
}
