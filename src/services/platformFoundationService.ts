import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

function unwrap<T>(response: T | { data: T }): T {
  return response && typeof response === "object" && "data" in response
    ? response.data
    : response as T;
}

export interface ClientFeatureConfig {
  revision: number;
  modules: Record<string, { enabled: boolean; visible: boolean }>;
  flags: Record<string, boolean>;
}

export interface PlatformFeatureConfig {
  revision: number;
  updatedAt: string | null;
  modules: Array<{
    id: string;
    name: string;
    description: string;
    protected: boolean;
    enabled: boolean;
    disableable: boolean;
    enabledDependents: string[];
    uiVisible: boolean;
  }>;
  flags: Array<{
    id: string;
    kind: "rollout" | "kill_switch";
    name: string;
    description: string;
    module: string;
    value: boolean;
  }>;
  issues: string[];
}

export const platformFoundationService = {
  getClientFeatures: async () => {
    const { data } = await clientApi.get<ClientFeatureConfig | { data: ClientFeatureConfig }>(endpoints.platformFeatures.client);
    return unwrap(data);
  },
  getFeatures: async () => {
    const { data } = await clientApi.get<PlatformFeatureConfig | { data: PlatformFeatureConfig }>(endpoints.platformFeatures.admin);
    return unwrap(data);
  },
  updateFeatures: async (payload: {
    expectedRevision: number;
    modules?: Record<string, boolean>;
    flags?: Record<string, boolean>;
    ui?: Record<string, boolean>;
  }) => {
    const { data } = await clientApi.patch<PlatformFeatureConfig | { data: PlatformFeatureConfig }>(endpoints.platformFeatures.admin, payload);
    return unwrap(data);
  },
  getCredentialStatuses: async () => {
    const { data } = await clientApi.get<CredentialStatus[] | { data: CredentialStatus[] }>(endpoints.integrationCredentials.list);
    return unwrap(data);
  },
  setCredentials: async (integration: string, fields: Record<string, string | null>) => {
    const { data } = await clientApi.put(endpoints.integrationCredentials.set(integration), { fields });
    return data;
  },
  rotateCredential: async (integration: string, field: string, value: string) => {
    const { data } = await clientApi.post(endpoints.integrationCredentials.rotate(integration), { field, value });
    return data;
  },
  removeCredential: async (integration: string, field: string) => {
    const { data } = await clientApi.delete(endpoints.integrationCredentials.remove(integration, field));
    return data;
  },
  rekeyCredentials: async () => {
    const { data } = await clientApi.post(endpoints.integrationCredentials.rekey);
    return data;
  },
};

export interface CredentialStatus {
  integration: string;
  vaultEnabled: boolean;
  configured: string[];
  legacyPlaintext: string[];
  keyVersion: string | null;
  activeKeyVersion: string;
  updatedAt: string | null;
}
