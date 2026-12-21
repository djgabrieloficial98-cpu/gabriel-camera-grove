import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ state: vi.fn(), access: vi.fn(), createClient: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("@/lib/panel-gate.server", () => ({ panelState: mocks.state }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));
import { authorize } from "@/lib/cloud.server";
describe("Single administrator camera access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    mocks.createClient.mockReturnValue({
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.access }) }) }),
    });
  });
  afterEach(() => vi.unstubAllEnvs());
  it("rejects locked requests before creating a privileged database client", async () => {
    mocks.state.mockResolvedValue({ authorized: false });
    await expect(authorize()).rejects.toThrow("e-mail e a senha do administrador");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("returns no private data for a locked optional request", async () => {
    mocks.state.mockResolvedValue({ authorized: false });
    expect(await authorize(false)).toBeNull();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("rejects the administrator when removed from the server allowlist", async () => {
    mocks.state.mockResolvedValue({ authorized: true });
    mocks.access.mockResolvedValue({ data: null, error: null });
    await expect(authorize()).rejects.toThrow("administrador não está autorizado");
  });
  it("allows the verified administrator on the server allowlist", async () => {
    mocks.state.mockResolvedValue({ authorized: true });
    mocks.access.mockResolvedValue({ data: { email: "owner@example.com" }, error: null });
    expect((await authorize())?.user.email).toBe("owner@example.com");
  });
});
