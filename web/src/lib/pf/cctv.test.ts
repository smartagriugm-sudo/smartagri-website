import { describe, expect, it } from "vitest";
import { CCTV_FEEDS, LIVE_FEEDS, agoText, cctvFeed, durationText, presenceDay, parsePresence, peopleText, pictureBox, presenceFor, feedDevice, feedLabel, feedRoom, frameUrl, mseCodecs, nextLiveFeed, offlineText, streamName, streamUrl, ticketFresh, type CctvTicket } from "./cctv";

const t: CctvTicket = { base: "https://cctv.example.id", ticket: "1700000000.view.abc", expiresAt: 1_000_000, ptz: false };
const grow = CCTV_FEEDS["CCTV-GROW"];
const control = CCTV_FEEDS["CCTV-CONTROL"];

describe("the plant factory cameras", () => {
  it("asks only for codecs the browser plays", () => {
    expect(mseCodecs((m) => m.includes("avc1.64002") || m.includes("flac"))).toBe("avc1.640029,avc1.64002A,flac");
    expect(mseCodecs(() => false)).toBe("");
  });

  it("uses a ticket until 30 seconds before it runs out", () => {
    expect(ticketFresh(t, 1_000_000 - 31_000)).toBe(true);
    expect(ticketFresh(t, 1_000_000 - 29_000)).toBe(false);
    expect(ticketFresh(null)).toBe(false);
  });

  it("knows which cameras in the model stream, and where they hang", () => {
    expect(cctvFeed("CCTV-GROW")).toMatchObject({ live: true, stream: "plant_factory", view: "grow" });
    expect(cctvFeed("CCTV-CONTROL")).toMatchObject({ live: true, stream: "control_room", view: "control" });
    expect(cctvFeed("LAMP-1")).toBeNull();
    expect(cctvFeed(null)).toBeNull();
    expect(LIVE_FEEDS.map((f) => f.id)).toEqual(["CCTV-GROW", "CCTV-CONTROL"]);
  });

  it("names each camera and its room in both languages", () => {
    expect(feedLabel(control, "id")).toBe("Kamera ruang kontrol");
    expect(feedRoom(grow, "en")).toBe("Grow room");
    expect(feedRoom(control, "en")).toBe("Control room");
    expect(feedRoom(grow, "id")).toBe("Ruang tanam");
    expect(feedRoom(control, "id")).toBe("Ruang kontrol");
    expect(feedDevice(control, "id")).toBe("Bardi IDR-IPC-PTZ");
  });

  it("goes round the cameras, starting with the first", () => {
    expect(nextLiveFeed(null).id).toBe("CCTV-GROW");
    expect(nextLiveFeed("HOLE-1").id).toBe("CCTV-GROW");
    expect(nextLiveFeed("CCTV-GROW").id).toBe("CCTV-CONTROL");
    expect(nextLiveFeed("CCTV-CONTROL").id).toBe("CCTV-GROW");
  });

  it("names each camera's HD and SD streams as the bridge does", () => {
    expect(streamName(grow, "hd")).toBe("plant_factory");
    expect(streamName(grow, "sd")).toBe("plant_factory_sd");
    expect(streamName(control, "sd")).toBe("control_room_sd");
    expect(() => streamName({ id: "X", label: "X", device: "", live: false }, "sd")).toThrow();
  });

  it("builds the video and still addresses on the gateway", () => {
    expect(streamUrl(t, grow, "sd")).toBe("wss://cctv.example.id/api/ws?src=plant_factory_sd&t=1700000000.view.abc");
    expect(streamUrl({ ...t, base: "http://localhost:1985" }, grow, "hd")).toBe("ws://localhost:1985/api/ws?src=plant_factory&t=1700000000.view.abc");
    expect(streamUrl(t, control, "sd")).toBe("wss://cctv.example.id/api/ws?src=control_room_sd&t=1700000000.view.abc");
    expect(frameUrl(t, control, "hd")).toBe("https://cctv.example.id/api/frame.jpeg?src=control_room&t=1700000000.view.abc");
  });
});

describe("people seen by the bridge", () => {
  const body = {
    ok: true,
    at: 1_700_000_000_000,
    cameras: {
      plant_factory: { online: true, people: 2, boxes: [[0.1, 0.2, 0.3, 0.4, 0.9], [1, 2, "x", 4, 5], "junk"], size: [640, 360], updated: 1, lastSeen: 1_699_999_990_000 },
      control_room: { online: false, people: null, boxes: [], size: null, updated: null, lastSeen: null },
      broken: "nope",
    },
  };

  it("keeps only well formed cameras and boxes", () => {
    const p = parsePresence(body)!;
    expect(Object.keys(p.cameras)).toEqual(["plant_factory", "control_room"]);
    expect(p.cameras.plant_factory.boxes).toEqual([[0.1, 0.2, 0.3, 0.4, 0.9]]);
    expect(p.cameras.plant_factory.people).toBe(2);
    expect(p.cameras.control_room).toMatchObject({ online: false, people: null, size: null });
    expect(parsePresence(null)).toBeNull();
    expect(parsePresence({ ok: true })).toBeNull();
  });

  it("finds each camera by its stream", () => {
    const p = parsePresence(body);
    expect(presenceFor(p, grow)?.people).toBe(2);
    expect(presenceFor(p, control)?.online).toBe(false);
    expect(presenceFor(null, grow)).toBeNull();
  });

  it("lays boxes over the picture where object-contain puts it", () => {
    expect(pictureBox([640, 360])).toEqual({ left: 0, top: 0, width: 100, height: 100 });
    expect(pictureBox([640, 480])).toEqual({ left: 12.5, top: 0, width: 75, height: 100 });
    const wide = pictureBox([1280, 540]);
    expect(wide.width).toBe(100);
    expect(wide.top).toBeCloseTo(12.5);
    expect(pictureBox(null)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
  });

  it("says how many people and when, in both languages", () => {
    expect(peopleText(0)).toBe("No one");
    expect(peopleText(1)).toBe("1 person");
    expect(peopleText(3)).toBe("3 people");
    expect(peopleText(0, "id")).toBe("Tidak ada orang");
    expect(peopleText(2, "id")).toBe("2 orang");
    const now = 10 * 86_400_000;
    expect(agoText(now - 20_000, "en", now)).toBe("just now");
    expect(agoText(now - 5 * 60_000, "id", now)).toBe("5 menit lalu");
    expect(agoText(now - 3 * 3_600_000, "en", now)).toBe("3 h ago");
    expect(agoText(now - 86_400_000, "en", now)).toBe("1 day ago");
    expect(agoText(now - 2 * 86_400_000, "id", now)).toBe("2 hari lalu");
  });
});

describe("a camera's last 24 hours", () => {
  const now = Date.parse("2026-12-05T10:20:00Z");
  const at = (iso: string, hi: number) => ({ t: iso, hi });

  it("makes 24 hourly bars ending with the current hour", () => {
    const day = presenceDay([at("2026-12-05T10:05:00Z", 2), at("2026-12-05T10:10:00Z", 3), at("2026-12-05T09:00:00Z", 0), at("2026-12-04T11:00:00Z", 1), at("2026-12-04T10:55:00Z", 5)], now);
    expect(day.hours).toHaveLength(24);
    expect(new Date(day.hours[23].start).toISOString()).toBe("2026-12-05T10:00:00.000Z");
    expect(day.hours[23].peak).toBe(3);
    expect(day.hours[22].peak).toBe(0);
    expect(day.hours[0].peak).toBe(1);
    expect(day.hours[5].peak).toBeNull();
    expect(day.busyMinutes).toBe(15);
    expect(day.busiest?.peak).toBe(3);
    expect(day.hasData).toBe(true);
  });

  it("knows when nothing came in", () => {
    const day = presenceDay([], now);
    expect(day.hasData).toBe(false);
    expect(day.busiest).toBeNull();
  });

  it("says a duration in both languages", () => {
    expect(durationText(135)).toBe("2 h 15 min");
    expect(durationText(135, "id")).toBe("2 jam 15 menit");
    expect(durationText(45, "id")).toBe("45 menit");
    expect(durationText(120)).toBe("2 h");
  });
});

describe("why a camera is offline", () => {
  const status = (cameras: Partial<import("./cctv").CameraCheck>[]) => ({
    kind: "ok" as const,
    status: { cameras: cameras.map((c) => ({ name: "", online: null, since: null, checkedAt: null, reason: "", ...c })), bridge: { uptimeS: 1, cpuTempC: 50, load1: 0.1, checkEveryS: 60, reporting: [] } },
  });

  it("tells a silent bridge from a silent camera, in both languages", () => {
    expect(offlineText({ kind: "down" }, grow)?.en).toMatch(/^The bridge in the plant factory is not answering/);
    const why = offlineText(status([{ name: "plant_factory", online: false, since: "2026-12-07T03:05:00Z", reason: "the camera does not answer on its video port (off, or its IP changed)" }]), grow);
    expect(why?.en).toBe("The bridge is on, but this camera has given no picture since 7 Dec, 10:05: the camera does not answer on its video port (off, or its IP changed). Trying again…");
    expect(why?.id).toMatch(/kamera tidak menjawab di port video/);
  });

  it("says when the bridge does not know the camera, and leaves the rest to the general words", () => {
    expect(offlineText(status([{ name: "plant_factory", online: true }]), control)?.en).toMatch(/not registered on it/);
    expect(offlineText(status([{ name: "plant_factory", online: true }]), grow)).toBeNull();
    expect(offlineText({ kind: "unknown" }, grow)).toBeNull();
  });
});
