import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ header: vi.fn(), getUser: vi.fn(), access: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: mocks.header,
  setResponseHeader: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser: mocks.getUser },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.access }) }) }),
  }),
}));
import { authorize } from "@/lib/cloud.server";
describe("Exclusive camera access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.header.mockReturnValue("Bearer test-session");
  });
  it("rejects unsigned requests without touching camera data", async () => {
    mocks.header.mockReturnValue(undefined);
    await expect(authorize()).rejects.toThrow("Entre com sua conta Lovable");
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
  it("revalidates the session and rejects unconfirmed accounts", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "owner@example.com", email_confirmed_at: null } },
      error: null,
    });
    await expect(authorize()).rejects.toThrow("Sua sessão expirou");
    expect(mocks.access).not.toHaveBeenCalled();
  });
  it("rejects a signed-in user missing from the owner allowlist", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "other@example.com", email_confirmed_at: "2026-12-20" } },
      error: null,
    });
    mocks.access.mockResolvedValue({ data: null, error: null });
    await expect(authorize()).rejects.toThrow("Esta conta não está autorizada");
    expect(mocks.getUser).toHaveBeenCalledWith("test-session");
  });
  it("allows only a validated account found in the owner allowlist", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "owner@example.com", email_confirmed_at: "2026-12-20" } },
      error: null,
    });
    mocks.access.mockResolvedValue({ data: { email: "owner@example.com" }, error: null });
    expect((await authorize())?.user.email).toBe("owner@example.com");
    expect(mocks.getUser).toHaveBeenCalledWith("test-session");
  });
});
