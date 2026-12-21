import { createClient } from "@supabase/supabase-js";
import { setResponseHeader } from "@tanstack/react-start/server";
import { panelState } from "./panel-gate.server";
import type { Database } from "@/integrations/supabase/types";
function client(key: string, token?: string) {
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (token) h.set("Authorization", `Bearer ${token}`);
        else if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
export async function authorize(required = true) {
  setResponseHeader("Cache-Control", "no-store");
  const state = await panelState();
  if (!state.authorized) {
    if (required) throw new Error("Entre com o e-mail e a senha do administrador para continuar.");
    return null;
  }
  const db = privilegedClient();
  const email = process.env["ADMIN_EMAIL"]!;
  const { data: access, error: accessError } = await db
    .from("camera_access")
    .select("email")
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (accessError || !access) {
    if (required) throw new Error("O administrador não está autorizado a acessar o painel.");
    return null;
  }
  return { db, user: { email } };
}
export function privilegedClient() {
  return client(process.env["SUPABASE_SERVICE_ROLE_KEY"]!);
}
export async function encryptPassword(password: string) {
  const secret = process.env["CAMERA_CREDENTIAL_SECRET"];
  if (!secret) throw new Error("O armazenamento seguro não está configurado.");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(password),
  );
  const all = new Uint8Array(iv.length + encrypted.byteLength);
  all.set(iv);
  all.set(new Uint8Array(encrypted), iv.length);
  return btoa(String.fromCharCode(...all));
}
