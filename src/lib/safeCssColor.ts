// P6: the admin-configured theme colours are interpolated into a <style> tag
// via dangerouslySetInnerHTML (app/layout.tsx). A value such as
// `red;} </style><script>…` would break out of the style element. Only plain
// CSS colour syntax is allowed through; anything else is dropped (the default
// theme colour then applies).
const HEX = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FUNC = /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%\s,/-]+\)$/i;
const NAMED = /^[a-zA-Z]{3,30}$/;

export function safeCssColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v || v.length > 64) return null;
  return HEX.test(v) || FUNC.test(v) || NAMED.test(v) ? v : null;
}
