import { useSuspenseQuery } from "@tanstack/react-query";
import { Film } from "lucide-react";
import { recordingsQuery } from "@/lib/monitor-query";

function duration(seconds: number | null) {
  if (!seconds) return "Duração não informada";
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function RecordingList({ cameraId, timezone }: { cameraId: string; timezone: string }) {
  const { data } = useSuspenseQuery(recordingsQuery(cameraId));
  return (
    <section className="mt-8" aria-labelledby="recordings-title">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <div className="mono-label text-faint mb-2">ARQUIVO PRIVADO</div>
          <h2 id="recordings-title" className="text-sm font-semibold">
            Gravações desta câmera
          </h2>
        </div>
        <span className="text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5">
          {data.recordings.length}
        </span>
      </div>
      {data.recordings.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {data.recordings.map((recording) => (
            <article
              key={recording.id}
              className="border border-border rounded-lg overflow-hidden bg-card"
            >
              {recording.url ? (
                <video
                  className="aspect-video w-full bg-video"
                  controls
                  preload="none"
                  src={recording.url}
                  aria-label="Gravação salva"
                />
              ) : (
                <div className="aspect-video flex items-center justify-center text-xs text-muted-foreground">
                  Arquivo temporariamente indisponível
                </div>
              )}
              <div className="px-4 py-3 text-[11px] text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  {new Date(recording.createdAt).toLocaleString("pt-BR", { timeZone: timezone })}
                </span>
                <span>{duration(recording.durationSeconds)}</span>
                <span>{(recording.sizeBytes / 1_000_000).toFixed(1)} MB</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="border border-dashed border-border rounded-lg px-5 py-8 text-center">
          <Film className="mx-auto text-faint mb-3" size={22} strokeWidth={1.4} />
          <p className="text-xs text-muted-foreground">
            {data.authorized
              ? "Nenhuma gravação salva para esta câmera."
              : "Entre no painel como administrador para ver suas gravações."}
          </p>
        </div>
      )}
    </section>
  );
}
