export function canManageHomepageLayout(role: unknown): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

export async function loadPreviewForRole<T>(
  role: unknown,
  load: () => Promise<T>,
): Promise<{ state: "forbidden" } | { state: "ready"; value: T }> {
  if (!canManageHomepageLayout(role)) return { state: "forbidden" };
  return { state: "ready", value: await load() };
}
