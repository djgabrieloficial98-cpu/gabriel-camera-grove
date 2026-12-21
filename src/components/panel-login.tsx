import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRouter } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";
import { loginPanel } from "@/lib/panel-gate.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PanelLogin({ configured }: { configured: boolean }) {
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const router = useRouter();
  const login = useServerFn(loginPanel);
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async (result) => {
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await qc.cancelQueries();
      qc.clear();
      await router.invalidate();
    },
    onError: () => setError("Não foi possível entrar. Tente novamente."),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      data: {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      },
    });
  }
  return (
    <section className="max-w-md mx-auto mt-12 border border-border rounded-xl bg-card p-7">
      <LockKeyhole className="mb-5 text-muted-foreground" />
      <div className="mono-label text-faint mb-3">ACESSO PRIVADO</div>
      <h1 className="text-2xl font-semibold tracking-tight">Entrar no painel</h1>
      <p className="text-xs text-muted-foreground mt-3 leading-6">
        Use o e-mail e a senha do administrador. Não é necessário usar uma conta Lovable.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <div>
          <Label htmlFor="panel-email">E-mail do administrador</Label>
          <Input
            id="panel-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            className="mt-2"
          />
        </div>
        <div>
          <Label htmlFor="panel-password">Senha do painel</Label>
          <Input
            id="panel-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={256}
            className="mt-2"
          />
        </div>
        {!configured && (
          <p role="alert" className="text-xs text-muted-foreground">
            O acesso privado ainda não foi configurado. Tente novamente em instantes.
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={!configured || mutation.isPending}>
          {mutation.isPending ? "Entrando…" : "Entrar no painel"}
        </Button>
      </form>
      <p className="text-[11px] text-muted-foreground mt-5 leading-5">
        As câmeras e gravações ficam protegidas. Entrar não substitui a configuração da transmissão
        das câmeras.
      </p>
    </section>
  );
}
