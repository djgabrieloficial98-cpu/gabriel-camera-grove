import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Camera,
  Video,
  VideoOff,
  Plus,
  RefreshCw,
  ArrowUpRight,
  LayoutGrid,
  ShieldCheck,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { monitorQuery } from "@/lib/monitor-query";
import { testCamera } from "@/lib/cameras.functions";
import { pageMeta } from "@/lib/page-meta";
import type { Camera as CameraType } from "@/lib/camera-schema";
import { CameraCard } from "@/components/camera-card";
import { CameraEditor } from "@/components/camera-editor";
import { DeleteCamera } from "@/components/delete-camera";
import { RouteError, RouteNotFound } from "@/components/route-feedback";
import { useAuth } from "@/components/auth-provider";
import { toast } from "sonner";
export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { status?: string; page?: number } => ({
    ...(typeof s["status"] === "string" ? { status: s["status"] } : {}),
    ...(typeof s["page"] === "number" ? { page: s["page"] } : {}),
  }),
  loaderDeps: ({ search }) => ({ status: search.status ?? "", page: search.page ?? 1 }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(monitorQuery(deps.status, deps.page)),
  head: () =>
    pageMeta("Visão geral", "Monitore e gerencie suas câmeras de segurança em um painel privado."),
  component: Dashboard,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
function Dashboard() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const status = ["online", "offline"].includes(search.status ?? "") ? (search.status ?? "") : "";
  const page = Math.max(1, Math.floor(search.page ?? 1));
  const { data, isFetching } = useSuspenseQuery(monitorQuery(status, page));
  const qc = useQueryClient();
  const { user, ready } = useAuth();
  const [editor, setEditor] = useState<{ camera: CameraType | null } | null>(null);
  const [deleting, setDeleting] = useState<CameraType | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const test = useServerFn(testCamera);
  const testMutation = useMutation({
    mutationFn: test,
    onSuccess: async (r) => {
      await qc.invalidateQueries({ queryKey: ["monitor"] });
      toast.info(r.message);
    },
    onError: (e) => toast.error(e.message),
  });
  async function refresh() {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ["monitor"] });
      toast.info(
        data.authorized
          ? "Status consultados. Nenhum conversor de transmissão está integrado."
          : "Prévia atualizada. Entre para consultar suas câmeras.",
      );
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 mb-8">
        <div>
          <div className="mono-label text-faint mb-3">SEU CENTRO DE MONITORAMENTO</div>
          <h1 className="text-[29px] font-semibold tracking-[-1px]">Visão geral</h1>
          <p className="text-[12px] text-muted-foreground mt-2">
            Todas as suas câmeras. Um único lugar.
          </p>
        </div>
        <Button
          className="h-10 text-xs px-4 self-start sm:self-auto"
          onClick={() => setEditor({ camera: null })}
        >
          <Plus size={16} />
          Adicionar câmera
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-3 md:gap-5 mb-9">
        {[
          {
            label: "Total de câmeras",
            value: data.total,
            icon: Camera,
            caption: "Dispositivos cadastrados",
          },
          {
            label: "Câmeras online",
            value: data.online,
            icon: Video,
            caption: "Transmitindo em tempo real",
          },
          {
            label: "Câmeras offline",
            value: data.offline,
            icon: VideoOff,
            caption: "Aguardando conexão",
          },
        ].map((s, i) => (
          <div key={s.label} className="bg-card rounded-lg border border-border p-3.5 md:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] md:text-xs text-muted-foreground">{s.label}</span>
              <s.icon className="size-4 text-faint hidden sm:block" strokeWidth={1.5} />
            </div>
            <div className="text-[32px] md:text-[42px] font-medium tracking-[-2px] mt-4 mb-3 leading-none tabular-nums">
              {String(s.value).padStart(2, "0")}
            </div>
            <div className="border-t border-border pt-3 flex items-center gap-2 text-[10px] text-faint">
              <span className={`size-1 rounded-full ${i === 1 ? "bg-foreground" : "bg-faint"}`} />
              <span className="hidden sm:inline">{s.caption}</span>
              <span className="sm:hidden">
                {i === 0 ? "Cadastradas" : i === 1 ? "Conectadas" : "Desconectadas"}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between items-center gap-4 mb-5">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold">Suas câmeras</h2>
          <span className="text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5">
            {data.total}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-[11px] text-muted-foreground"
          disabled={refreshing || isFetching}
          onClick={() => void refresh()}
        >
          <RefreshCw className={refreshing || isFetching ? "animate-spin" : ""} />
          <span className="hidden sm:inline">Atualizar status</span>
        </Button>
      </div>
      <div className="flex justify-between items-center gap-3 mb-5 border-b border-border">
        <div className="flex gap-5">
          {[
            { value: "", label: "Todas" },
            { value: "online", label: "Online" },
            { value: "offline", label: "Offline" },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => void navigate({ to: ".", search: f.value ? { status: f.value } : {} })}
              className={`text-[11px] pb-3.5 border-b-2 flex items-center gap-2 ${status === f.value ? "text-foreground border-foreground" : "text-muted-foreground border-transparent hover:text-foreground"}`}
            >
              {f.label}
              <span className="text-[9px] text-faint">
                {f.value === "online"
                  ? data.online
                  : f.value === "offline"
                    ? data.offline
                    : data.total}
              </span>
            </button>
          ))}
        </div>
        <LayoutGrid size={14} className="text-faint mb-3" />
      </div>
      {data.cameras.length > 0 ? (
        <div
          className={`grid gap-5 ${data.settings.columns === 3 ? "md:grid-cols-2 xl:grid-cols-3" : "md:grid-cols-2"}`}
        >
          {data.cameras.map((c) => (
            <CameraCard
              key={c.id}
              camera={c}
              onEdit={() => setEditor({ camera: c })}
              onDelete={() => setDeleting(c)}
              onTest={() => {
                if (!data.authorized) {
                  toast.info("Entre com a conta autorizada para testar a conexão.");
                  return;
                }
                testMutation.mutate({ data: { id: c.id } });
              }}
            />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center border border-dashed border-border rounded-lg">
          <Search size={24} className="text-faint mx-auto mb-4" />
          <h3 className="text-sm">
            {status === "online" ? "Nenhuma câmera online" : "Nenhuma câmera encontrada"}
          </h3>
          <p className="text-xs text-muted-foreground mt-2">
            {status === "online"
              ? "As câmeras só ficam online após confirmação real da transmissão."
              : "Adicione uma câmera para começar o monitoramento."}
          </p>
        </div>
      )}
      {data.matching > 12 && (
        <div className="flex items-center justify-end gap-3 mt-5">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => void navigate({ to: ".", search: { status, page: page - 1 } })}
          >
            Anterior
          </Button>
          <span className="text-xs text-muted-foreground">Página {page}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={page * 12 >= data.matching}
            onClick={() => void navigate({ to: ".", search: { status, page: page + 1 } })}
          >
            Próxima
          </Button>
        </div>
      )}
      <div className="mt-6 border border-border rounded-lg px-4 py-3.5 flex gap-3 items-start md:items-center text-muted-foreground">
        <ShieldCheck size={16} className="shrink-0 mt-0.5 md:mt-0" />
        <div className="text-[11px] leading-relaxed grow">
          {!data.authorized
            ? ready && user
              ? "Esta conta não está autorizada. Entre com a conta Lovable do proprietário."
              : "Prévia do painel. Entre com sua conta Lovable para salvar e gerenciar suas câmeras."
            : "Suas câmeras estão cadastradas. Integre um conversor RTSP para iniciar a transmissão."}
        </div>
        <Link
          to="/configuracoes"
          className="text-[10px] shrink-0 flex gap-2 items-center hover:text-foreground"
        >
          <span className="hidden sm:inline">Configurar sistema</span>
          <ArrowUpRight size={14} />
        </Link>
      </div>
      {editor && (
        <CameraEditor
          key={editor.camera?.id ?? "new"}
          camera={editor.camera}
          open
          onClose={() => setEditor(null)}
          authorized={data.authorized}
        />
      )}
      <DeleteCamera
        camera={deleting}
        onClose={() => setDeleting(null)}
        authorized={data.authorized}
      />
    </>
  );
}
