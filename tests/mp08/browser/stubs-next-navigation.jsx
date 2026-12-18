import { createContext, useContext, useMemo, useState, startTransition } from "react";
const Ctx = createContext(null);
export function NavProvider({ children }) {
  const [nav, setNav] = useState({ url: location.pathname + location.search, n: 0 });
  const api = useMemo(
    () => ({
      nav,
      push(url) {
        history.pushState(null, "", url);
        setNav((s) => ({ url, n: s.n + 1 })); // called inside the caller's startTransition => a real React transition, like Next
      },
      refresh() {
        setNav((s) => ({ ...s, n: s.n + 1 }));
      },
    }),
    [nav],
  );
  if (typeof window !== "undefined") window.__nav = api;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
export const useNav = () => useContext(Ctx);
export const useRouter = () => {
  const c = useContext(Ctx);
  return { push: c.push, refresh: c.refresh, replace: c.push };
};
export const useSearchParams = () => {
  const c = useContext(Ctx);
  return new URLSearchParams(c.nav.url.split("?")[1] ?? "");
};
export const usePathname = () => location.pathname;
export function Link({ href, children, onClick, ...rest }) {
  const c = useContext(Ctx);
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        startTransition(() => c.push(href));
      }}
    >
      {children}
    </a>
  );
}
