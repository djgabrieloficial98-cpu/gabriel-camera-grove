import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getPanelState = createServerFn({ method: "GET" }).handler(async () => {
  const { panelState } = await import("./panel-gate.server");
  return panelState();
});

export const loginPanel = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(256) }),
  )
  .handler(async ({ data }) => {
    const { unlockPanel } = await import("./panel-gate.server");
    return unlockPanel(data.email, data.password);
  });

export const logoutPanel = createServerFn({ method: "POST" }).handler(async () => {
  const { lockPanel } = await import("./panel-gate.server");
  return lockPanel();
});
