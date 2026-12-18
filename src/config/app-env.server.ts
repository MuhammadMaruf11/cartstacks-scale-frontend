// Server-only. `APP_ENV` is deliberately NOT prefixed with `NEXT_PUBLIC_`, so
// Next.js never inlines its value into client bundles — it only exists on
// the server, at request time. Only import this from server components
// (e.g. app/(pages)/docs/page.tsx). Do not import it from a "use client"
// file or re-export its value through a shared client/server module such as
// site.config.ts, or a bundler could end up trying to read it on the
// client, where it will always be `undefined`.
//
// Recognized values: APP_ENV=demo (public /docs) or APP_ENV=production
// (docs hidden). Anything else — including unset — is treated as
// production/safe-by-default, so a missing env var never accidentally
// exposes internal docs.
export function isDocsPubliclyAccessible(): boolean {
  return process.env.APP_ENV === "demo";
}
