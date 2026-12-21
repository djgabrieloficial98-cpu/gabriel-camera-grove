import { Link } from "@tanstack/react-router";
import { VideoOff, Maximize, MoreHorizontal, Pencil, Trash2, PlugZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Camera } from "@/lib/camera-schema";
export function VideoPlaceholder({ large = false }: { large?: boolean }) {
  return (
    <div
      className={`camera-placeholder flex flex-col items-center justify-center aspect-video ${large ? "min-h-[260px]" : ""}`}
    >
      <div className="size-12 rounded-full border border-border flex items-center justify-center text-faint mb-4">
        <VideoOff size={20} strokeWidth={1.3} />
      </div>
      <span className="text-[10px] tracking-[0.17em] text-muted-foreground font-medium">
        AGUARDANDO CONEXÃO
      </span>
      <span className="text-[11px] text-faint mt-2">Nenhuma transmissão disponível</span>
    </div>
  );
}
export function CameraCard({
  camera,
  onEdit,
  onDelete,
  onTest,
}: {
  camera: Camera;
  onEdit: () => void;
  onDelete: () => void;
  onTest: () => void;
}) {
  return (
    <article className="border border-border rounded-lg overflow-hidden bg-card group">
      <div className="flex items-center justify-between px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-faint font-medium tabular-nums border border-border rounded px-1.5 py-1">
            {String(camera.channel).padStart(2, "0")}
          </span>
          <h2 className="text-xs font-semibold tracking-wide">{camera.name}</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground flex gap-1.5 items-center">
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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Opções de ${camera.name}`}
                className="size-6 text-muted-foreground"
              >
                <MoreHorizontal size={16} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil size={14} />
                Editar câmera
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onTest}>
                <PlugZap size={14} />
                Testar conexão
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete}>
                <Trash2 size={14} />
                Excluir câmera
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <VideoPlaceholder />
      <div className="flex items-center justify-between px-4 h-12">
        <span className="text-[10px] text-faint">
          CANAL {String(camera.channel).padStart(2, "0")}
          <span className="mx-2.5">/</span>
          {camera.model === "intelbras-imx1" ? "Intelbras iMX1" : "Não conectado"}
        </span>
        <Link
          to="/cameras/$cameraId"
          params={{ cameraId: camera.id }}
          className="flex items-center gap-2 text-[10px] text-muted-foreground hover:text-foreground"
          aria-label={`Abrir ${camera.name}`}
        >
          <span className="hidden sm:inline">Expandir</span>
          <Maximize size={14} />
        </Link>
      </div>
    </article>
  );
}
