import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cameraSchema, settingsSchema } from "./camera-schema";
import type { Camera } from "./camera-schema";
export const getMonitor = createServerFn({ method: "GET" })
  .inputValidator(z.object({ filter: z.string().optional(), page: z.number().optional() }))
  .handler(async ({ data }) => {
    const { authorize } = await import("./cloud.server");
    const auth = await authorize(false);
    const filter = ["online", "offline"].includes(data.filter ?? "") ? data.filter : "";
    if (!auth)
      return {
        cameras: [] as Camera[],
        total: 0,
        online: 0,
        offline: 0,
        matching: 0,
        settings: { columns: 2, timezone: "America/Sao_Paulo" },
        authorized: false,
      };
    const page = Math.max(1, Math.floor(data.page ?? 1));
    let list = auth.db
      .from("cameras")
      .select(
        "id,name,channel,host,port,username,rtsp_url,stream_url,model,status,last_checked_at",
        {
          count: "exact",
        },
      )
      .order("channel")
      .order("id")
      .range((page - 1) * 12, page * 12 - 1);
    if (filter) list = list.eq("status", filter);
    const [rows, total, online, settings] = await Promise.all([
      list,
      auth.db.from("cameras").select("id", { count: "exact", head: true }),
      auth.db.from("cameras").select("id", { count: "exact", head: true }).eq("status", "online"),
      auth.db.from("monitor_settings").select("columns,timezone").eq("id", 1).single(),
    ]);
    if (rows.error || total.error || online.error || settings.error)
      throw new Error("Não foi possível carregar as câmeras. Tente novamente.");
    return {
      cameras: rows.data as Camera[],
      total: total.count ?? 0,
      online: online.count ?? 0,
      offline: (total.count ?? 0) - (online.count ?? 0),
      matching: rows.count ?? 0,
      settings: settings.data,
      authorized: true,
    };
  });
export const saveCamera = createServerFn({ method: "POST" })
  .inputValidator(cameraSchema)
  .handler(async ({ data }) => {
    const { authorize, privilegedClient, encryptPassword } = await import("./cloud.server");
    const auth = await authorize();
    if (!auth) throw new Error("Acesso não autorizado.");
    // Encrypt before changing metadata, so a missing encryption key never leaves a partial camera.
    const ciphertext = data.password ? await encryptPassword(data.password) : null;
    const { password, ...values } = data;
    const admin = privilegedClient();
    const { data: savedId, error } = await admin.rpc("save_camera_secure", {
      camera_data: values,
      ...(ciphertext ? { camera_password: ciphertext } : {}),
    });
    if (error || !savedId) throw new Error("Não foi possível salvar a câmera e suas credenciais.");
    return { id: savedId };
  });
export const removeCamera = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    const { authorize } = await import("./cloud.server");
    const auth = await authorize();
    if (!auth) throw new Error("Acesso não autorizado.");
    const { error } = await auth.db.from("cameras").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível excluir a câmera.");
    return { ok: true };
  });
export const testCamera = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    const { authorize, privilegedClient } = await import("./cloud.server");
    const auth = await authorize();
    if (!auth) throw new Error("Acesso não autorizado.");
    const { data: row, error } = await auth.db
      .from("cameras")
      .select("id,host,rtsp_url")
      .eq("id", data.id)
      .single();
    if (error || !row) throw new Error("Câmera não encontrada.");
    // Native RTSP cannot run in a browser or this server runtime. A real, authenticated
    // local RTSP-to-HLS/WebRTC gateway must replace this adapter before streaming.
    return {
      status: "offline" as const,
      message:
        row.host && row.rtsp_url
          ? "A câmera está cadastrada. A transmissão será verificada quando o vídeo HLS tocar no navegador."
          : "Conexão não configurada. Cadastre o IP e o endereço RTSP desta câmera.",
    };
  });
export const saveSettings = createServerFn({ method: "POST" })
  .inputValidator(settingsSchema)
  .handler(async ({ data }) => {
    const { authorize } = await import("./cloud.server");
    const auth = await authorize();
    if (!auth) throw new Error("Acesso não autorizado.");
    const { error } = await auth.db.from("monitor_settings").update(data).eq("id", 1);
    if (error) throw new Error("Não foi possível salvar as configurações.");
    return { ok: true };
  });

export const getCamera = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    const { authorize } = await import("./cloud.server");
    const auth = await authorize(false);
    if (!auth)
      return {
        camera: null,
        authorized: false,
        timezone: "America/Sao_Paulo",
      };
    const { data: camera, error } = await auth.db
      .from("cameras")
      .select("id,name,channel,host,port,username,rtsp_url,stream_url,model,status,last_checked_at")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error("Não foi possível carregar a câmera.");
    const { data: settings } = await auth.db
      .from("monitor_settings")
      .select("timezone")
      .eq("id", 1)
      .single();
    return {
      camera: camera as Camera | null,
      authorized: true,
      timezone: settings?.timezone ?? "America/Sao_Paulo",
    };
  });


export const updateStreamStatus = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.uuid(),
      available: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const { authorize, privilegedClient } = await import("./cloud.server");
    const auth = await authorize();

    if (!auth) throw new Error("Acesso não autorizado.");

    const { error } = await privilegedClient()
      .from("cameras")
      .update({
        status: data.available ? "online" : "offline",
        last_checked_at: new Date().toISOString(),
      })
      .eq("id", data.id);

    if (error) throw new Error("Não foi possível atualizar o status da transmissão.");

    return { status: data.available ? "online" : "offline" as const };
  });
