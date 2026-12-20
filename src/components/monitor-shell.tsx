import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Camera, LayoutGrid, Settings, ShieldCheck, ArrowUpRight, LogOut } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { monitorQuery } from "@/lib/monitor-query";
import { useAuth } from "./auth-provider";
import { toast } from "sonner";
export function MonitorShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { data } = useQuery(monitorQuery());
  const timezone = data?.settings.timezone ?? "America/Sao_Paulo";
  const location = useLocation();
  const [now, setNow] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setNow(new Date());
    const i = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(i);
  }, []);
  async function login() {
    setBusy(true);
    try {
      const r = await lovable.auth.signInWithOAuth("lovable", {
        redirect_uri: window.location.origin,
      });
      if (r.error) toast.error("Não foi possível entrar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-[92px] flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-3 shrink-0"
            aria-label="DJ GABRIEL — início"
          >
            <div className="size-10 border border-border rounded-lg flex items-center justify-center">
              <Camera size={21} strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-[18px] font-extrabold tracking-[-0.7px] leading-tight">
                DJ GABRIEL<span className="text-faint">.</span>
              </div>
              <div className="mono-label text-muted-foreground mt-1 tracking-[0.23em]">
                CAMERA MONITOR
              </div>
            </div>
          </Link>
          <div className="flex gap-6 items-center">
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-faint" />
              Sistema desconectado
            </div>
            <div className="hidden lg:block text-right text-xs tabular-nums">
              <div>{now?.toLocaleTimeString("pt-BR", { timeZone: timezone }) ?? "--:--:--"}</div>
              <div className="text-muted-foreground mt-1">
                {now?.toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                  timeZone: timezone,
                }) ?? "Horário de Brasília"}
              </div>
            </div>
            <span className="hidden lg:block h-8 border-l border-border" />
            {user ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sair da conta"
                onClick={() => void supabase.auth.signOut()}
              >
                <LogOut />
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void login()}
                className="text-xs h-9"
              >
                <LovableMark />
                <span className="hidden sm:inline">Entrar com Lovable</span>
                <span className="sm:hidden">Entrar</span>
              </Button>
            )}
          </div>
        </div>
      </header>
      <nav className="border-b border-border">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 flex items-center justify-between">
          <div className="flex gap-7 h-[58px]">
            {[
              { to: "/" as const, label: "Visão geral", icon: LayoutGrid },
              { to: "/configuracoes" as const, label: "Configurações", icon: Settings },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-2.5 text-xs font-medium border-b-2 transition-colors ${location.pathname === item.to ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              >
                <item.icon size={15} />
                {item.label}
              </Link>
            ))}
          </div>
          <div className="hidden md:flex gap-2 items-center mono-label text-faint">
            <ShieldCheck size={14} />
            PAINEL PRIVADO
          </div>
        </div>
      </nav>
      <main className="w-full max-w-[1440px] mx-auto px-5 md:px-10 pt-9 pb-12 grow">
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-5 flex flex-wrap justify-between gap-3 text-[10px] text-faint tracking-wide">
          <span>
            DJ GABRIEL CAMERA <span className="mx-2">/</span> Monitoramento independente
          </span>
          <span className="flex items-center gap-2">
            Conexão segura <ArrowUpRight size={12} />
            <span className="mx-2">·</span>v1.0
          </span>
        </div>
      </footer>
    </div>
  );
}
