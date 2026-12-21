import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPanelState } from "@/lib/panel-gate.functions";
export const panelStateQuery = {
  queryKey: ["panel-session"],
  queryFn: () => getPanelState(),
  staleTime: 0,
  retry: false,
  refetchInterval: 60_000,
};
const AuthContext = createContext<{ authorized: boolean; configured: boolean; ready: boolean }>({
  authorized: false,
  configured: false,
  ready: false,
});
export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useQuery(panelStateQuery);
  return (
    <AuthContext.Provider
      value={{
        authorized: state.data?.authorized ?? false,
        configured: state.data?.configured ?? false,
        ready: !state.isPending,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
