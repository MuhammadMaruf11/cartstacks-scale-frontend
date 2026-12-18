import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

const unwrap = <T,>(value: any): T => (value?.data ?? value) as T;
const E = endpoints.dbRestore;

export const dbRestoreRehearsalService = {
  health: async () => unwrap<any>((await clientApi.get(E.health)).data),
  list: async () => unwrap<any>((await clientApi.get(E.root, { params: { page: 1, limit: 20 } })).data),
  run: async (id: string) => unwrap<any>((await clientApi.get(E.run(id))).data),
  readiness: async (id: string) => unwrap<any>((await clientApi.get(E.readiness(id))).data),
  validation: async (id: string) => unwrap<any>((await clientApi.get(E.validation(id))).data),
  dataValidation: async (id: string) => unwrap<any>((await clientApi.get(E.dataValidation(id))).data),
  compatibility: async (id: string) => unwrap<any>((await clientApi.get(E.compat(id))).data),
  start: async (backupId: string, retainDatabase: boolean) => unwrap<any>((await clientApi.post(E.root, { backupId, confirm: true, retainDatabase })).data),
  validate: async (id: string, stage: "structural" | "data" | "compat") => {
    const url = stage === "structural" ? E.validation(id) : stage === "data" ? E.dataValidation(id) : E.compat(id);
    return unwrap<any>((await clientApi.post(url, { confirm: true })).data);
  },
  cleanup: async (id: string) => unwrap<any>((await clientApi.post(E.cleanup(id), { confirm: true })).data),
};
