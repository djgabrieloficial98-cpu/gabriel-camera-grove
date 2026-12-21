import { describe, it, expect } from "vitest";
import { cameraSchema, confirmedStatus, examples } from "@/lib/camera-schema";
const valid = {
  name: "ESTÚDIO",
  channel: 1,
  host: "192.168.1.10",
  port: 554,
  username: "admin",
  password: "private-password",
  rtsp_url: "rtsp://192.168.1.10:554/stream",
  stream_url: "https://video.example.com/studio/index.m3u8",
  model: "generic",
};
describe("Camera security rules", () => {
  it("all four examples remain offline without a real connection", () => {
    expect(examples).toHaveLength(4);
    expect(examples.every((c) => c.status === "offline" && c.rtsp_url === "")).toBe(true);
  });
  it("requires both a server confirmation and a real stream to mark online", () => {
    expect(confirmedStatus(false, true)).toBe("offline");
    expect(confirmedStatus(true, false)).toBe("offline");
    expect(confirmedStatus(true, true)).toBe("online");
  });
  it("rejects credentials embedded in a displayed RTSP URL", () => {
    expect(
      cameraSchema.safeParse({ ...valid, rtsp_url: "rtsp://admin:password@192.168.1.10/stream" })
        .success,
    ).toBe(false);
  });
  it("rejects secrets embedded in URL parameters", () => {
    expect(
      cameraSchema.safeParse({ ...valid, rtsp_url: "rtsp://192.168.1.10/stream?password=secret" })
        .success,
    ).toBe(false);
  });
  it("accepts the manufacturer RTSP path with channel parameters", () => {
    expect(
      cameraSchema.safeParse({
        ...valid,
        rtsp_url: "rtsp://192.168.1.36:554/cam/realmonitor?channel=1&subtype=0",
      }).success,
    ).toBe(true);
  });
  it("accepts the password only in its dedicated field", () => {
    expect(cameraSchema.safeParse(valid).success).toBe(true);
  });
  it("accepts only credential-free HTTPS addresses for live video", () => {
    expect(
      cameraSchema.safeParse({ ...valid, stream_url: "http://192.168.1.10/live.m3u8" }).success,
    ).toBe(false);
    expect(
      cameraSchema.safeParse({ ...valid, stream_url: "https://admin:secret@example.com/live.m3u8" })
        .success,
    ).toBe(false);
    expect(cameraSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects non-RTSP URLs and invalid ports", () => {
    expect(cameraSchema.safeParse({ ...valid, rtsp_url: "https://192.168.1.10" }).success).toBe(
      false,
    );
    expect(cameraSchema.safeParse({ ...valid, port: 70000 }).success).toBe(false);
  });
});
