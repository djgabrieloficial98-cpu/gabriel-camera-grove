import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Maximize, RefreshCw, Pencil, Info } from "lucide-react";
import { cameraQuery } from "@/lib/monitor-query";
import { pageMeta } from "@/lib/page-meta";
import { testCamera } from "@/lib/cameras.functions";
import { CameraStream } from "@/components/camera-stream";
import { RecordingList } from "@/components/recording-list";
import { recordingsQuery } from "@/lib/monitor-query";
import { CameraEditor } from "@/components/camera-editor";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/route-feedback";
import { toast } from "sonner";
export const Route = createFileRoute("/cameras/$cameraId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(cameraQuery(params.cameraId)),
      context.queryClient.ensureQueryData(recordingsQuery(params.cameraId)),
    ]);
  },
  head: () =>
    pageMeta("Visualização da câmera", "Visualização individual e gerenciamento seguro da câmera."),
  component: CameraPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
function CameraPage() {
  const { cameraId } = Route.useParams();
  const { data } = useSuspenseQuery(cameraQuery(cameraId));
  const camera = data.camera;
  const [editing, setEditing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const video = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const test = useServerFn(testCamera);
  const mutation = useMutation({
    mutationFn: test,
    onSuccess: async (r) => {
      await qc.invalidateQueries({ queryKey: ["monitor"] });
      toast.info(r.message);
    },
    onError: (e) => toast.error(e.message),
  });
  useEffect(() => {
    const changed = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  if (!camera) return <RouteNotFound />;
  async function fullscreen() {
    if (video.current?.requestFullscreen) {
      try {
        await video.current.requestFullscreen();
      } catch {
        toast.info("A tela cheia não está disponível neste navegador.");
      }
    } else {
      toast.info("Use a visualização ampliada desta página.");
    }
  }
  return (
    <>
      <Link
        to="/"
        className="text-xs text-muted-foreground flex gap-2 items-center mb-7 hover:text-foreground"
      >
        <ArrowLeft size={14} />
        Voltar ao painel
      </Link>
      <div className="flex flex-wrap justify-between gap-4 mb-7">
        <div>
          <div className="mono-label text-faint mb-2">
            CANAL {String(camera.channel).padStart(2, "0")}
          </div>
          <h1 className="text-[29px] font-semibold tracking-[-1px]">{camera.name}</h1>
        </div>
        <div className="flex gap-2 items-center">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil />
            Editar câmera
          </Button>
          <Button variant="outline" size="sm" onClick={() => void fullscreen()}>
            <Maximize />
            Tela cheia
          </Button>
        </div>
      </div>
      <div
        ref={video}
        className="rounded-lg overflow-hidden border border-border bg-video fullscreen:flex fullscreen:flex-col fullscreen:justify-center"
      >
        <div className="px-5 py-3 bg-card flex justify-between items-center text-[11px]">
          <span>{camera.name}</span>
          <span className="text-muted-foreground flex items-center gap-2">
            <span
              className={`size-1 rounded-full ${
                camera.last_checked_at
                  ? camera.status === "online"
                    ? "bg-green-500"
                    : "bg-red-500"
                  : "bg-yellow-500"
              }`}
            />
            {camera.last_checked_at
              ? camera.status === "online"
                ? "Transmissão disponível"
                : "Indisponível"
              : "Não verificada"}
          </span>
          {isFullscreen && (
            <Button variant="outline" size="sm" onClick={() => void document.exitFullscreen()}>
              Sair da tela cheia
            </Button>
          )}
        </div>
        <CameraStream
          camera={camera}
          authorized={data.authorized}
          onSaved={() => void qc.invalidateQueries({ queryKey: ["recordings", camera.id] })}
        />
      </div>
      <div className="flex flex-col sm:flex-row justify-between gap-4 border border-border bg-card rounded-lg px-5 py-4 mt-5">
        <div className="text-xs text-muted-foreground">
          <span className="text-foreground">Última verificação</span>
          <p className="text-[11px] mt-2">
            {camera.last_checked_at
              ? new Date(camera.last_checked_at).toLocaleString("pt-BR", {
                  timeZone: data.timezone,
                })
              : "Nenhuma conexão verificada"}
          </p>
        </div>
        <Button
          variant="outline"
          className="text-xs self-start"
          disabled={mutation.isPending}
          onClick={() => {
            if (!data.authorized) {
              toast.info("Entre no painel como administrador para testar a conexão.");
              return;
            }
            mutation.mutate({ data: { id: camera.id } });
          }}
        >
          <RefreshCw className={mutation.isPending ? "animate-spin" : ""} />
          Testar conexão
        </Button>
      </div>
      <div className="flex gap-3 mt-5 text-xs text-muted-foreground leading-6">
        <Info size={15} className="shrink-0 mt-1" />
        A transmissão só será considerada disponível depois que o vídeo HLS tocar
        realmente neste navegador. Se a imagem aparecer, a câmera será marcada como
        "Transmissão disponível". Nenhuma imagem ao vivo é simulada.
      </div>
      <RecordingList cameraId={camera.id} timezone={data.timezone} />
      {camera.model === "intelbras-imx1" && camera.rtsp_url && (
        <section className="border border-border bg-card rounded-lg p-5 mt-5 text-xs leading-6">
          <h2 className="text-base font-semibold mb-3">Assistir localmente no VLC</h2>
          <p className="text-muted-foreground">
            Use o VLC no computador conectado à mesma rede desta câmera. Não é necessário
            abrir portas do roteador ou contratar um serviço de vídeo.
          </p>
          <ol className="list-decimal pl-5 mt-3 space-y-2 text-muted-foreground">
            <li>No VLC, abra Mídia → Abrir transmissão de Rede; no Mac, Arquivo → Abrir Rede.</li>
            <li>Cole o endereço abaixo e escolha Reproduzir ou Abrir.</li>
            <li>
              Se o VLC pedir autenticação, use o usuário da câmera (padrão Intelbras: admin)
              e a chave de acesso criada no aplicativo Mibo. Não use a senha deste painel.
            </li>
          </ol>
          <label className="block mt-4" htmlFor="local-rtsp">Endereço RTSP para o VLC</label>
          <input
            id="local-rtsp"
            readOnly
            value={camera.rtsp_url}
            className="mt-1 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs"
          />
          <p className="text-muted-foreground mt-3">
            A reprodução no VLC é local: ela não envia imagens ou gravações automaticamente
            para este painel. O vídeo aqui ainda depende de uma ponte de vídeo configurada
            no seu computador. Conexão real ainda não verificada.
          </p>
          <a
            href="https://backend.intelbras.com/sites/default/files/2024-12/Transmiss%C3%A3o%20via%20VLC%20com%20Protocolo%20RTSP.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block underline mt-3"
          >
            Instruções oficiais da Intelbras
          </a>
        </section>
      )}
      {editing && (
        <CameraEditor
          camera={camera}
          open
          onClose={() => setEditing(false)}
          authorized={data.authorized}
        />
      )}
    </>
  );
}
