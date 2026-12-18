/**
 * Frontend-only feature switches. Public flags are inlined at build time by Next.js;
 * keep backend authorization in place because these flags only control presentation.
 */
export function isFeatureFlagEnabled(value: string | undefined): boolean {
  return value === "true";
}

export const RESTORE_REHEARSAL_UI_ENABLED = isFeatureFlagEnabled(
  process.env.NEXT_PUBLIC_ENABLE_RESTORE_REHEARSAL_UI,
);
