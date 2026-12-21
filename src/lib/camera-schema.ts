import { z } from "zod";
const SECRET_PARAM = /^(password|passwd|pass|secret|token|key|apikey|api_key)$/i;

export const cameraSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Informe o nome da câmera.").max(80),
  channel: z.coerce.number().int().min(1).max(999),
  host: z
    .string()
    .trim()
    .max(255)
    .refine((v) => !v || /^[a-zA-Z0-9.:-]+$/.test(v), "Informe um IP ou endereço válido."),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().max(100),
  password: z.string().max(256),
  rtsp_url: z
    .string()
    .trim()
    .max(1000)
    .refine((v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        if (!["rtsp:", "rtsps:"].includes(u.protocol)) return false;
        if (u.username || u.password || u.hash) return false;
        return ![...u.searchParams.keys()].some((k) => SECRET_PARAM.test(k));
      } catch {
        return false;
      }
    }, "Use RTSP sem usuário, senha ou parâmetro de credencial. Preencha as credenciais nos campos separados."),
  stream_url: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:" && !u.username && !u.password;
      } catch {
        return false;
      }
    }, "Use um endereço HTTPS de transmissão HLS, sem usuário ou senha."),
  model: z.enum(["generic", "intelbras-imx1"]),
});
export type CameraInput = z.infer<typeof cameraSchema>;
export type Camera = Omit<CameraInput, "password" | "id"> & {
  id: string;
  status: "online" | "offline";
  last_checked_at: string | null;
};
export type Settings = { columns: number; timezone: string };
export const settingsSchema = z.object({
  columns: z.union([z.literal(2), z.literal(3)]),
  timezone: z.enum(["America/Sao_Paulo", "America/Manaus", "America/Recife", "UTC"]),
});
export const examples: Camera[] = ["ESTÚDIO", "RECEPÇÃO", "ENTRADA", "ÁREA EXTERNA"].map(
  (name, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    name,
    channel: i + 1,
    host: "",
    port: 554,
    username: "",
    rtsp_url: "",
    stream_url: "",
    model: "generic",
    status: "offline",
    last_checked_at: null,
  }),
);
export function confirmedStatus(
  confirmed: boolean,
  streamAvailable: boolean,
): "online" | "offline" {
  return confirmed && streamAvailable ? "online" : "offline";
}
