import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, LoaderCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cameraSchema, type Camera } from "@/lib/camera-schema";
import { saveCamera } from "@/lib/cameras.functions";
import { toast } from "sonner";
export function CameraEditor({
  camera,
  open,
  onClose,
  authorized,
}: {
  camera: Camera | null;
  open: boolean;
  onClose: () => void;
  authorized: boolean;
}) {
  const [model, setModel] = useState(camera?.model ?? "generic");
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const save = useServerFn(saveCamera);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["monitor"] });
      toast.success(camera ? "Câmera atualizada." : "Câmera adicionada.");
      onClose();
    },
    onError: (e) => setError(e.message),
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!authorized) {
      setError("Entre com a conta Lovable autorizada para salvar a câmera.");
      return;
    }
    const f = new FormData(e.currentTarget);
    const input = cameraSchema.safeParse({
      ...Object.fromEntries(f),
      model,
      ...(camera ? { id: camera.id } : {}),
    });
    if (!input.success) {
      setError(input.error.issues[0]?.message ?? "Confira os campos.");
      return;
    }
    mutation.mutate({ data: input.data });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !mutation.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-[520px] max-h-[90dvh] overflow-y-auto rounded-xl w-[calc(100%-32px)] bg-card p-6">
        <DialogHeader>
          <div className="mono-label text-faint mb-2">GERENCIAMENTO DE CÂMERAS</div>
          <DialogTitle className="text-xl">
            {camera ? "Editar câmera" : "Adicionar câmera"}
          </DialogTitle>
          <DialogDescription>
            Cadastre os dados do dispositivo para preparar a conexão.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 mt-2">
          <div className="grid grid-cols-[1fr_100px] gap-3">
            <Field
              name="name"
              label="Nome da câmera"
              defaultValue={camera?.name ?? ""}
              placeholder="Ex.: ESTÚDIO"
              required
              maxLength={80}
            />
            <Field
              name="channel"
              label="Canal"
              type="number"
              defaultValue={camera?.channel ?? 1}
              min={1}
              max={999}
              required
            />
          </div>
          <div>
            <Label htmlFor="model" className="text-xs">
              Modelo do dispositivo
            </Label>
            <Select
              value={model}
              onValueChange={(v) => setModel(v === "intelbras-imx1" ? "intelbras-imx1" : "generic")}
            >
              <SelectTrigger id="model" className="mt-2 h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="generic">Câmera RTSP genérica</SelectItem>
                <SelectItem value="intelbras-imx1">Intelbras iMX1</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-[1fr_100px] gap-3">
            <Field
              name="host"
              label="IP ou endereço"
              defaultValue={camera?.host ?? ""}
              placeholder="192.168.1.100"
            />
            <Field
              name="port"
              label="Porta"
              type="number"
              defaultValue={camera?.port ?? 554}
              min={1}
              max={65535}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              name="username"
              label="Usuário"
              defaultValue={camera?.username ?? ""}
              placeholder="admin"
              autoComplete="off"
            />
            <Field
              name="password"
              label="Senha"
              type="password"
              defaultValue=""
              placeholder={camera ? "Manter senha atual" : "Senha do dispositivo"}
              autoComplete="new-password"
              maxLength={256}
            />
          </div>
          <Field
            name="rtsp_url"
            label="Endereço de transmissão RTSP"
            defaultValue={camera?.rtsp_url ?? ""}
            placeholder="rtsp://192.168.1.100:554/stream"
            maxLength={1000}
          />
          <p className="text-[11px] text-muted-foreground -mt-2">
            Não inclua usuário ou senha no endereço de transmissão.
          </p>
          <Field
            name="stream_url"
            label="Endereço do vídeo ao vivo (HLS)"
            type="url"
            defaultValue={camera?.stream_url ?? ""}
            placeholder="https://video.seudominio.com/estudio/index.m3u8"
            maxLength={2000}
          />
          <p className="text-[11px] text-muted-foreground -mt-2">
            Opcional. Use o endereço HTTPS fornecido pelo conversor de vídeo.
          </p>
          <div className="flex gap-2.5 border border-border rounded-md p-3 text-[11px] text-muted-foreground leading-relaxed">
            <LockKeyhole className="size-4 shrink-0 mt-0.5" />
            <span>
              Credenciais protegidas no servidor. A transmissão depende de um conversor RTSP para
              HLS ou WebRTC.
            </span>
          </div>
          {error && (
            <p role="alert" className="text-xs border border-border p-3 rounded-md">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <LoaderCircle className="animate-spin" />}
              {camera ? "Salvar alterações" : "Adicionar câmera"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & React.ComponentProps<typeof Input>) {
  return (
    <div>
      <Label htmlFor={name} className="text-xs">
        {label}
      </Label>
      <Input id={name} name={name} className="mt-2 h-10 bg-background/30" {...props} />
    </div>
  );
}
