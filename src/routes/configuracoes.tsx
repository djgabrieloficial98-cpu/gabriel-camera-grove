import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ShieldCheck, PlugZap, Monitor, LockKeyhole, Check, Info } from "lucide-react";
import { monitorQuery } from "@/lib/monitor-query";
import { saveSettings } from "@/lib/cameras.functions";
import { pageMeta } from "@/lib/page-meta";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RouteError, RouteNotFound } from "@/components/route-feedback";
import { toast } from "sonner";
export const Route = createFileRoute("/configuracoes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(monitorQuery()),
  head: () =>
    pageMeta(
      "Configurações",
      "Configure a visualização e consulte a integração segura das câmeras.",
    ),
  component: SettingsPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
function SettingsPage() {
  const { data } = useSuspenseQuery(monitorQuery());
  return (
    <SettingsForm
      key={`${data.settings.columns}-${data.settings.timezone}`}
      settings={data.settings}
      authorized={data.authorized}
    />
  );
}
function SettingsForm({
  settings,
  authorized,
}: {
  settings: { columns: number; timezone: string };
  authorized: boolean;
}) {
  const [columns, setColumns] = useState(settings.columns);
  const [timezone, setTimezone] = useState(settings.timezone);
  const qc = useQueryClient();
  const save = useServerFn(saveSettings);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["monitor"] });
      toast.success("Configurações salvas.");
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <div className="mono-label text-faint mb-3">PREFERÊNCIAS DO SISTEMA</div>
      <h1 className="text-[29px] font-semibold tracking-[-1px]">Configurações</h1>
      <p className="text-xs text-muted-foreground mt-2 mb-9">
        Um sistema simples. Configurado do seu jeito.
      </p>
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6">
        <div className="space-y-6">
          <section className="border border-border rounded-lg bg-card p-6">
            <h2 className="flex gap-3 items-center text-sm font-medium">
              <Monitor size={17} />
              Visualização do painel
            </h2>
            <div className="my-6 border-t border-border" />
            <Label className="text-xs">Câmeras por linha</Label>
            <div className="flex gap-3 mt-3">
              {[2, 3].map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  onClick={() => setColumns(n)}
                  className={`h-12 flex-1 ${columns === n ? "border-foreground bg-accent" : ""}`}
                >
                  {n} câmeras{columns === n && <Check size={14} />}
                </Button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground mt-3">
              Em telas menores, a visualização se adapta automaticamente.
            </p>
            <div className="mt-6">
              <Label htmlFor="timezone" className="text-xs">
                Fuso horário
              </Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger id="timezone" className="mt-3 h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="America/Sao_Paulo">Brasília (GMT−3)</SelectItem>
                  <SelectItem value="America/Manaus">Manaus (GMT−4)</SelectItem>
                  <SelectItem value="America/Recife">Recife (GMT−3)</SelectItem>
                  <SelectItem value="UTC">UTC</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="border-t border-border mt-6 pt-5 flex justify-end">
              <Button
                disabled={mutation.isPending}
                onClick={() => {
                  if (!authorized) {
                    toast.info("Entre no painel como administrador para salvar as configurações.");
                    return;
                  }
                  mutation.mutate({
                    data: {
                      columns: columns === 3 ? 3 : 2,
                      timezone: timezone as
                        "America/Sao_Paulo" | "America/Manaus" | "America/Recife" | "UTC",
                    },
                  });
                }}
              >
                {mutation.isPending ? "Salvando…" : "Salvar configurações"}
              </Button>
            </div>
          </section>
          <section className="border border-border rounded-lg bg-card p-6">
            <h2 className="flex gap-3 items-center text-sm font-medium">
              <ShieldCheck size={17} />
              Acesso e segurança
            </h2>
            <div className="mt-5 space-y-4 text-xs text-muted-foreground">
              <p className="flex gap-3 items-start">
                <LockKeyhole size={15} className="shrink-0" />
                Acesso exclusivo pelo e-mail e senha do administrador, sem conta Lovable.
              </p>
              <p className="flex gap-3 items-start">
                <LockKeyhole size={15} className="shrink-0" />
                Senhas criptografadas e armazenadas somente no servidor.
              </p>
              <p className="flex gap-3 items-start">
                <Check size={15} className="shrink-0" />
                Configurações persistentes no Lovable Cloud.
              </p>
            </div>
          </section>
        </div>
        <div className="space-y-6">
          <section className="border border-border rounded-lg bg-card p-6">
            <h2 className="flex gap-3 items-center text-sm font-medium">
              <PlugZap size={17} />
              Integração de transmissão
            </h2>
            <div className="text-[10px] border border-border rounded-md inline-flex items-center gap-2 px-2.5 py-1.5 mt-5 text-muted-foreground">
              <span className="size-1 rounded-full bg-faint" />
              NÃO INTEGRADA
            </div>
            <p className="text-xs text-muted-foreground leading-6 mt-4">
              O navegador não reproduz RTSP diretamente. Para visualizar as câmeras, é necessário um
              conversor na rede das câmeras que entregue HLS ou WebRTC ao painel.
            </p>
            <div className="border-t border-border my-5" />
            <ol className="text-xs text-muted-foreground space-y-5">
              {[
                "Cadastre IP, porta e credenciais de cada dispositivo.",
                "Disponibilize um conversor RTSP acessível à rede das câmeras.",
                "Integre a confirmação de conexão e o vídeo ao painel.",
              ].map((s, i) => (
                <li key={s} className="flex gap-3 leading-5">
                  <span className="text-faint">0{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <div className="mt-6 p-3 bg-background rounded-md text-[11px] text-muted-foreground leading-5 flex gap-2">
              <Info size={15} className="shrink-0 mt-0.5" />
              Sem conversor integrado, o teste não confirma transmissão e as câmeras permanecem
              offline.
            </div>
          </section>
          <section className="border border-border rounded-lg p-6">
            <div className="mono-label text-faint mb-3">COMPATIBILIDADE PREPARADA</div>
            <h3 className="text-sm font-medium">Intelbras iMX1</h3>
            <p className="text-xs text-muted-foreground leading-6 mt-2">
              Cadastro preparado para o modelo. A disponibilidade de RTSP deve ser verificada no
              dispositivo e no firmware utilizado.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
