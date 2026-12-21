import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Circle, LoaderCircle, Square } from "lucide-react";
import { toast } from "sonner";
import type { Camera } from "@/lib/camera-schema";
import { completeRecording, prepareRecording } from "@/lib/recordings.functions";
import { updateStreamStatus } from "@/lib/cameras.functions";
import { VideoPlaceholder } from "@/components/camera-card";
import { Button } from "@/components/ui/button";

type RecordableVideo = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

function storedMimeType(value: string): "video/webm" | "video/mp4" {
  return value.includes("mp4") ? "video/mp4" : "video/webm";
}

export function CameraStream({
  camera,
  authorized,
  onSaved,
}: {
  camera: Camera;
  authorized: boolean;
  onSaved: () => void;
}) {
  const video = useRef<RecordableVideo>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [streamError, setStreamError] = useState("");
  const prepare = useServerFn(prepareRecording);
  const complete = useServerFn(completeRecording);
  const updateStatus = useServerFn(updateStreamStatus);
  const upload = useMutation({
    mutationFn: async ({ blob, durationSeconds }: { blob: Blob; durationSeconds: number }) => {
      const mimeType = storedMimeType(blob.type);
      const prepared = await prepare({ data: { cameraId: camera.id, mimeType } });
      const response = await fetch(prepared.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": mimeType },
        body: blob,
      });
      if (!response.ok) throw new Error("Não foi possível enviar o vídeo. Tente novamente.");
      return complete({
        data: {
          cameraId: camera.id,
          path: prepared.path,
          mimeType,
          sizeBytes: blob.size,
          durationSeconds,
        },
      });
    },
    onSuccess: () => {
      toast.success("Gravação salva no Lovable Cloud.");
      onSaved();
    },
    onError: (error) => toast.error(error.message),
  });

  useEffect(() => {
    const element = video.current;
    if (!element || !authorized || !camera.stream_url) return;
    let disposed = false;
    let hls: import("hls.js").default | null = null;
    setPlaying(false);
    setStreamError("");
    if (element.canPlayType("application/vnd.apple.mpegurl")) {
      element.src = camera.stream_url;
    } else {
      void import("hls.js")
        .then(({ default: Hls }) => {
          if (disposed) return;
          if (!Hls.isSupported()) {
            setStreamError("Este navegador não consegue reproduzir esta transmissão.");
            return;
          }
          hls = new Hls({ enableWorker: true });
          hls.on(Hls.Events.ERROR, (_event, details) => {
            if (details.fatal) {
              setStreamError("A transmissão não está acessível. Verifique o conversor.");
              void updateStatus({ data: { id: camera.id, available: false } });
            }
          });
          hls.loadSource(camera.stream_url);
          hls.attachMedia(element);
        })
        .catch(() => setStreamError("Não foi possível iniciar o reprodutor de vídeo."));
    }
    return () => {
      disposed = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      hls?.destroy();
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, [authorized, camera.stream_url]);

  function toggleRecording() {
    if (recording) {
      recorder.current?.stop();
      setRecording(false);
      return;
    }
    const element = video.current;
    const capture = element?.captureStream ?? element?.mozCaptureStream;
    if (!element || !playing || !capture) {
      toast.info("A gravação fica disponível quando o vídeo ao vivo estiver tocando.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      toast.info("Este navegador não oferece gravação de vídeo.");
      return;
    }
    try {
      const stream = capture.call(element);
      const mimeType = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
      chunks.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      mediaRecorder.onerror = () => {
        setRecording(false);
        toast.error("A gravação foi interrompida pelo navegador.");
      };
      mediaRecorder.onstop = () => {
        const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
        const blob = new Blob(chunks.current, {
          type: mediaRecorder.mimeType || "video/webm",
        });
        stream.getTracks().forEach((track) => track.stop());
        if (!blob.size) {
          toast.error("Nenhum vídeo foi capturado.");
          return;
        }
        upload.mutate({ blob, durationSeconds });
      };
      recorder.current = mediaRecorder;
      startedAt.current = Date.now();
      mediaRecorder.start(1000);
      setRecording(true);
    } catch {
      toast.error("Não foi possível iniciar a gravação neste navegador.");
    }
  }

  return (
    <div className="bg-video">
      {authorized && camera.stream_url ? (
        <div className="aspect-video min-h-[260px] relative">
          <video
            ref={video}
            className="size-full object-contain bg-video"
            autoPlay
            muted
            playsInline
            controls
            crossOrigin="anonymous"
            aria-label={`Vídeo ao vivo de ${camera.name}`}
            onPlaying={() => {
              setPlaying(true);
              setStreamError("");
              void updateStatus({ data: { id: camera.id, available: true } });
            }}
            onPause={() => setPlaying(false)}
          />
          {streamError && (
            <div className="absolute inset-0 bg-video/95 flex items-center justify-center px-6 text-center text-xs text-muted-foreground">
              {streamError}
            </div>
          )}
        </div>
      ) : (
        <VideoPlaceholder large />
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border bg-card px-5 py-4">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {recording
            ? "Gravando o vídeo exibido nesta tela."
            : upload.isPending
              ? "Enviando a gravação para a área privada."
              : "A gravação começa somente com uma transmissão real em reprodução."}
        </p>
        <Button
          variant={recording ? "destructive" : "outline"}
          size="sm"
          disabled={
            !authorized || !camera.stream_url || (!playing && !recording) || upload.isPending
          }
          onClick={toggleRecording}
        >
          {upload.isPending ? (
            <LoaderCircle className="animate-spin" />
          ) : recording ? (
            <Square fill="currentColor" />
          ) : (
            <Circle fill="currentColor" className="text-destructive" />
          )}
          {upload.isPending ? "Salvando vídeo" : recording ? "Parar e salvar" : "Iniciar gravação"}
        </Button>
      </div>
    </div>
  );
}
