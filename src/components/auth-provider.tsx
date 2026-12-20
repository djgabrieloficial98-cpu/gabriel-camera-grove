import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
const AuthContext = createContext<{ user: User | null; ready: boolean }>({
  user: null,
  ready: false,
});
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  useEffect(() => {
    let active = true;
    const verify = async () => {
      const {
        data: { user: verified },
      } = await supabase.auth.getUser();
      if (active) {
        setUser(verified);
        setReady(true);
        await qc.invalidateQueries({ queryKey: ["monitor"] });
      }
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      setTimeout(() => void verify(), 0);
    });
    void verify();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [qc]);
  return <AuthContext.Provider value={{ user, ready }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
