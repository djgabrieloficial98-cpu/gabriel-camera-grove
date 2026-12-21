import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  update: vi.fn(),
  clear: vi.fn(),
  data: {} as { credentialVersion?: string },
}));
vi.mock("@tanstack/react-start/server", () => ({
  useSession: mocks.session,
  setResponseHeader: vi.fn(),
}));
import { credentialsMatch, unlockPanel, panelState, lockPanel } from "@/lib/panel-gate.server";
describe("Private administrator login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.data = {};
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    vi.stubEnv("SITE_PASSWORD", "unit-test-panel-password");
    vi.stubEnv("SESSION_SECRET", "unit-test-session-encryption-secret-more-than-32-characters");
    mocks.update.mockImplementation(async (data: { credentialVersion: string }) => {
      mocks.data = data;
    });
    mocks.clear.mockImplementation(async () => {
      mocks.data = {};
    });
    mocks.session.mockImplementation(async () => ({
      data: mocks.data,
      update: mocks.update,
      clear: mocks.clear,
    }));
  });
  afterEach(() => vi.unstubAllEnvs());
  it("accepts only the administrator email and matching password", () => {
    expect(
      credentialsMatch(
        " OWNER@example.com ",
        "unit-test-panel-password",
        "owner@example.com",
        "unit-test-panel-password",
      ),
    ).toBe(true);
    expect(
      credentialsMatch(
        "other@example.com",
        "unit-test-panel-password",
        "owner@example.com",
        "unit-test-panel-password",
      ),
    ).toBe(false);
    expect(
      credentialsMatch(
        "owner@example.com",
        "wrong",
        "owner@example.com",
        "unit-test-panel-password",
      ),
    ).toBe(false);
  });
  it("does not open a session with wrong credentials", async () => {
    expect((await unlockPanel("owner@example.com", "wrong")).ok).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
    expect((await panelState()).authorized).toBe(false);
  });
  it("keeps a verified session unlocked and uses a protected cookie", async () => {
    expect((await unlockPanel("owner@example.com", "unit-test-panel-password")).ok).toBe(true);
    expect((await panelState()).authorized).toBe(true);
    expect(mocks.session).toHaveBeenCalledWith(
      expect.objectContaining({
        cookie: { httpOnly: true, secure: true, sameSite: "none", path: "/" },
      }),
    );
    expect(JSON.stringify(mocks.data)).not.toContain("unit-test-panel-password");
  });
  it("blocks access after logout", async () => {
    await unlockPanel("owner@example.com", "unit-test-panel-password");
    await lockPanel();
    expect((await panelState()).authorized).toBe(false);
  });
  it("invalidates old sessions when the password changes", async () => {
    await unlockPanel("owner@example.com", "unit-test-panel-password");
    vi.stubEnv("SITE_PASSWORD", "replacement-test-password");
    expect((await panelState()).authorized).toBe(false);
  });
  it("fails closed if the credential is not configured", async () => {
    vi.stubEnv("SITE_PASSWORD", "");
    expect((await panelState()).authorized).toBe(false);
    expect((await unlockPanel("owner@example.com", "anything")).ok).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
