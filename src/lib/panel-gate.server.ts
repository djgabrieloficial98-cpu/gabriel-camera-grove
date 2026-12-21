import { createHash, timingSafeEqual } from "node:crypto";
import { useSession, setResponseHeader } from "@tanstack/react-start/server";

type PanelSession = { credentialVersion?: string };

export function credentialsMatch(
  email: string,
  password: string,
  expectedEmail: string,
  expectedPassword: string,
) {
  const hash = (value: string) => createHash("sha256").update(value, "utf8").digest();
  const emailMatches = timingSafeEqual(
    hash(email.trim().toLowerCase()),
    hash(expectedEmail.trim().toLowerCase()),
  );
  const passwordMatches = timingSafeEqual(hash(password), hash(expectedPassword));
  return emailMatches && passwordMatches;
}

function configuration() {
  const email = process.env["ADMIN_EMAIL"];
  const password = process.env["SITE_PASSWORD"];
  const secret = process.env["SESSION_SECRET"];
  if (!email || !password || !secret || secret.length < 32) return null;
  return {
    email,
    password,
    version: createHash("sha256")
      .update(JSON.stringify([email, password]))
      .digest("hex"),
    session: {
      password: secret,
      name: "dj-camera-panel",
      maxAge: 60 * 60 * 24 * 7,
      cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
    },
  };
}

export async function panelState() {
  setResponseHeader("Cache-Control", "no-store");
  const config = configuration();
  if (!config) return { configured: false, authorized: false };
  const session = await useSession<PanelSession>(config.session);
  return { configured: true, authorized: session.data.credentialVersion === config.version };
}

export async function unlockPanel(email: string, password: string) {
  setResponseHeader("Cache-Control", "no-store");
  const config = configuration();
  if (!config) return { ok: false, message: "O acesso privado ainda não foi configurado." };
  if (!credentialsMatch(email, password, config.email, config.password))
    return { ok: false, message: "E-mail ou senha incorretos." };
  const session = await useSession<PanelSession>(config.session);
  await session.clear();
  await session.update({ credentialVersion: config.version });
  return { ok: true, message: "" };
}

export async function lockPanel() {
  setResponseHeader("Cache-Control", "no-store");
  const config = configuration();
  if (config) {
    const session = await useSession<PanelSession>(config.session);
    await session.clear();
  }
  return { ok: true };
}
