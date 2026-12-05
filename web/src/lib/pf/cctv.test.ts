import { describe, expect, it } from "vitest";
import { CCTV_FEEDS, LIVE_FEEDS, cctvFeed, feedDevice, feedLabel, feedRoom, frameUrl, mseCodecs, nextLiveFeed, streamName, streamUrl, ticketFresh, type CctvTicket } from "./cctv";

const t: CctvTicket = { base: "https://cctv.example.id", ticket: "1700000000.abc", expiresAt: 1_000_000 };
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
    expect(streamUrl(t, grow, "sd")).toBe("wss://cctv.example.id/api/ws?src=plant_factory_sd&t=1700000000.abc");
    expect(streamUrl({ ...t, base: "http://localhost:1985" }, grow, "hd")).toBe("ws://localhost:1985/api/ws?src=plant_factory&t=1700000000.abc");
    expect(streamUrl(t, control, "sd")).toBe("wss://cctv.example.id/api/ws?src=control_room_sd&t=1700000000.abc");
    expect(frameUrl(t, control, "hd")).toBe("https://cctv.example.id/api/frame.jpeg?src=control_room&t=1700000000.abc");
  });
});
