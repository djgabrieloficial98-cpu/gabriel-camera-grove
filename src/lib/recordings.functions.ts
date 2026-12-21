import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BUCKET = "camera-recordings";
const mimeType = z.enum(["video/webm", "video/mp4"]);
const cameraId = z.uuid();
const storagePath = z
  .string()
  .regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|mp4)$/, "Caminho de gravação inválido.");

export const prepareRecording = createServerFn({ method: "POST" })
  .inputValidator(z.object({ cameraId, mimeType }))
  .handler(async ({ data }) => {
    const { authorize, privilegedClient } = await import("./cloud.server");
    const auth = await authorize();
    if (!auth) throw new Error("Acesso não autorizado.");
    const { data: camera, error: cameraError } = await auth.db
      .from("cameras")
      .select("id")
      .eq("id", data.cameraId)
      .single();
    if (cameraError || !camera) throw new Error("Câmera não encontrada.");
    const extension = data.mimeType === "video/mp4" ? "mp4" : "webm";
    const path = `${data.cameraId}/${crypto.randomUUID()}.${extension}`;
    const { data: upload, error } = await privilegedClient()
      .storage.from(BUCKET)
      .createSignedUploadUrl(path);
    if (error || !upload) throw new Error("Não foi possível preparar o armazenamento do vídeo.");
    return { path, uploadUrl: upload.signedUrl, mimeType: data.mimeType };
  });

export const completeRecording = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      cameraId,
      path: storagePath,
      mimeType,
      sizeBytes: z.number().int().positive().max(2_000_000_000),
      durationSeconds: z.number().int().min(1).max(86_400),
    }),
  )
  .handler(async ({ data }) => {
    const { authorize, privilegedClient } = await import("./cloud.server");
    const auth = await authorize();
    if (!auth) throw new Error("Acesso não autorizado.");
    if (!data.path.startsWith(`${data.cameraId}/`)) throw new Error("Gravação inválida.");
    const { data: camera, error: cameraError } = await auth.db
      .from("cameras")
      .select("id")
      .eq("id", data.cameraId)
      .single();
    if (cameraError || !camera) throw new Error("Câmera não encontrada.");
    const filename = data.path.split("/")[1];
    if (!filename) throw new Error("Gravação inválida.");
    const { data: files, error: fileError } = await privilegedClient()
      .storage.from(BUCKET)
      .list(data.cameraId, { limit: 1, search: filename });
    if (fileError || !files?.some((file) => file.name === filename))
      throw new Error("O vídeo não foi encontrado no armazenamento.");
    const { data: recording, error } = await auth.db
      .from("camera_recordings")
      .insert({
        camera_id: data.cameraId,
        storage_path: data.path,
        mime_type: data.mimeType,
        size_bytes: data.sizeBytes,
        duration_seconds: data.durationSeconds,
      })
      .select("id")
      .single();
    if (error || !recording) throw new Error("Não foi possível registrar o vídeo.");
    return { id: recording.id };
  });

export const getRecordings = createServerFn({ method: "GET" })
  .inputValidator(z.object({ cameraId }))
  .handler(async ({ data }) => {
    const { authorize, privilegedClient } = await import("./cloud.server");
    const auth = await authorize(false);
    if (!auth) return { recordings: [], authorized: false };
    const { data: rows, error } = await auth.db
      .from("camera_recordings")
      .select("id,storage_path,mime_type,size_bytes,duration_seconds,created_at")
      .eq("camera_id", data.cameraId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw new Error("Não foi possível carregar as gravações.");
    if (!rows.length) return { recordings: [], authorized: true };
    const { data: urls, error: urlError } = await privilegedClient()
      .storage.from(BUCKET)
      .createSignedUrls(
        rows.map((row) => row.storage_path),
        3600,
      );
    if (urlError) throw new Error("Não foi possível liberar as gravações.");
    return {
      authorized: true,
      recordings: rows.map((row) => ({
        id: row.id,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        durationSeconds: row.duration_seconds,
        createdAt: row.created_at,
        url: urls.find((item) => item.path === row.storage_path)?.signedUrl ?? null,
      })),
    };
  });
