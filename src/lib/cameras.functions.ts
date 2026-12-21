import { createServerFn } from "@tanstack/react-start";
import net from "node:net";
import { z } from "zod";
import { cameraSchema, settingsSchema, confirmedStatus } from "./camera-schema";
import type { Camera } from "./camera-schema";

const PAGE_SIZE = 12;
const PROBE_TIMEOUT_MS = 5000;
const MAX_CONCURRENT_PROBES = 8;
const CAMERA_COLUMNS =
  "id,name,channel,host,port,username,rtsp_url,stream_url,model,status,last_checked_at";

function probeCamera(host: string, port: number, timeoutMs = PROBE_TIMEOUT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const socket = new net.Socket();
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.on("error", () => {});
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    try {
      socket.connect(port, host);
    } catch {
      finish(false);
    }
  });
}

function normalizePort(port: unknown): number {
  const parsed = Number(port);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 554;
}

async function checkCamera(camera: { id: string; host: string | null; port: number | null }) {
  const host = camera.host?.trim();
  const online = host ? await probeCamera(host, normalizePort(camera.port)) : false;
  // confirmedStatus(online, streamingVerified)
  const status = confirmedStatus(online, false);
  return { id: camera.id, online, status };
}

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
      .select(CAMERA_COLUMNS, { count: "exact" })
      .order("channel")
      .order("id")
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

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

    const ciphertext = data.password ? await encryptPassword(data.password) : null;
    const { password: _password, ...values } = data;

    const admin = privilegedClient();
    const { data: savedId, error } = await admin.rpc("save_camera_secure", {
      camera_data: values,
      ...(ciphertext ? { camera_password: ciphertext } : {}),
    });

    if (error || !savedId) throw new Error("Não foi possível salvar a câmera e suas credenciais.");
    return { id: savedId as string };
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
      .select("id,host,port,rtsp_url")
      .eq("id", data.id)
      .single();

    if (error || !row) throw new Error("Câmera não encontrada.");

    const hasHost = Boolean(row.host?.trim());
    const result = await checkCamera({ id: row.id, host: row.host, port: row.port });

    const { error: updateError } = await privilegedClient()
      .from("cameras")
      .update({ status: result.status, last_checked_at: new Date().toISOString() })
      .eq("id", row.id);

    if (updateError) throw new Error("Não foi possível atualizar o status.");

    let message: string;
    if (!hasHost) {
      message = "Conexão não configurada. Cadastre o IP da câmera para testar.";
    } else if (result.online) {
      message = `Câmera online. A câmera respondeu na porta ${normalizePort(row.port)}.`;
    } else {
      message = `Câmera offline. Sem resposta em ${row.host?.trim()}:${normalizePort(row.port)}. Verifique IP, porta, rede e liberação de acesso externo.`;
    }

    return { status: result.status, online: result.online, message };
  });

export const refreshAllCameras = createServerFn({ method: "POST" }).handler(async () => {
  const { authorize, privilegedClient } = await import("./cloud.server");
  const auth = await authorize();
  if (!auth) throw new Error("Acesso não autorizado.");

  const { data: cameras, error } = await auth.db.from("cameras").select("id,host,port");
  if (error) throw new Error("Não foi possível carregar as câmeras.");

  const list = (cameras ?? []) as { id: string; host: string | null; port: number | null }[];
  const results: { id: string; online: boolean }[] = [];
  const now = new Date().toISOString();
  const admin = privilegedClient();

  let cursor = 0;
  async function worker() {
    while (cursor < list.length) {
      const camera = list[cursor++];
      const result = await checkCamera(camera);
      await admin
        .from("cameras")
        .update({ status: result.status, last_checked_at: now })
        .eq("id", result.id);
      results.push({ id: result.id, online: result.online });
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(MAX_CONCURRENT_PROBES, list.length) }, () => worker()),
  );

  const online = results.filter((r) => r.online).length;
  return { total: results.length, online, offline: results.length - online };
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
      .select(CAMERA_COLUMNS)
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

    if (error) {
      throw new Error("Não foi possível atualizar o status da transmissão.");
    }

    return {
      status: data.available ? "online" : "offline",
    };
  });
  });
