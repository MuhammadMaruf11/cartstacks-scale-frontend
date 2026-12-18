"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { clearAuthContextQueries } from "@/lib/authSessionState";
import type { AuthContext } from "@/lib/authTransport";

export default function ReactQueryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  useEffect(() => {
    const onSessionEnded = (event: Event) => {
      const context = (event as CustomEvent<{ context?: AuthContext }>).detail?.context;
      if (context === "admin" || context === "customer") {
        clearAuthContextQueries(queryClient, context);
      }
    };
    window.addEventListener("bikubuy:session-ended", onSessionEnded);
    return () => window.removeEventListener("bikubuy:session-ended", onSessionEnded);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
