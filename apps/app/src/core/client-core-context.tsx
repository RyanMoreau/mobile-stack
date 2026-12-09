import type { ClientCore } from "@mobile-stack/client-core";
import { QueryClientProvider } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext } from "react";

const ClientCoreContext = createContext<ClientCore | null>(null);

export function ClientCoreProvider({ core, children }: { core: ClientCore; children: ReactNode }) {
  return (
    <ClientCoreContext.Provider value={core}>
      <QueryClientProvider client={core.queryClient}>{children}</QueryClientProvider>
    </ClientCoreContext.Provider>
  );
}

export function useClientCore(): ClientCore {
  const core = useContext(ClientCoreContext);
  if (!core) throw new Error("useClientCore must be used inside <ClientCoreProvider>");
  return core;
}
