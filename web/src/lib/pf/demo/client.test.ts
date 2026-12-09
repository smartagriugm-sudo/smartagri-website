import { afterEach, describe, expect, it } from "vitest";
import { DEMO_READ_ONLY, createDemoClient } from "./client";
import { buildDemoData, demoClient } from "./index";
import { demoCtx } from "./base";
import { forceErpDemo, isErpDemo } from "../demo-mode";
import { db, erpMessage, fetchAudit, fetchCrops, fetchFoundationSummary, fetchLocations, fetchMembers, fetchRecipes, saveCrop } from "../foundation";
import { fetchBatch, fetchBatches, fetchErpSnapshot, fetchSeedLots } from "../batch";
import { ErpStore } from "../store";

const NOW = Date.UTC(2026, 11, 6, 3, 0, 0);
const client = () => createDemoClient(buildDemoData(NOW));

afterEach(() => forceErpDemo(null));

describe("the demo client", () => {
  it("filters, sorts, limits and counts like PostgREST", async () => {
    const c = client();
    const { data } = await c.from("pf_batch_overview").select("*").eq("status", "berjalan").order("sown_at", { ascending: false }).limit(2);
    expect((data as { code: string }[]).map((b) => b.code)).toEqual(["B-251", "B-250"]);
    const { count, data: none } = await c.from("pf_recipe").select("id", { count: "exact", head: true }).eq("status", "active");
    expect(count).toBe(4);
    expect(none).toBeNull();
    const { data: holes } = await c.from("pf_location").select("code").in("level", ["hole"]);
    expect(holes).toHaveLength(480);
  });

  it("answers single() with one row, and an error otherwise", async () => {
    const c = client();
    const one = await c.from("pf_crop").select("*").eq("variety", "Nauli F1").single();
    expect(one.error).toBeNull();
    expect((one.data as { name: string }).name).toBe("Pakcoy");
    expect((await c.from("pf_crop").select("*").single()).error?.code).toBe("PGRST116");
    expect((await c.from("pf_crop").select("*").eq("id", "nope").maybeSingle()).data).toBeNull();
  });

  it("puts nulls last going up and first going down", async () => {
    const c = client();
    const up = (await c.from("pf_batch_overview").select("*").order("sown_at")).data as { sown_at: string | null }[];
    expect(up[up.length - 1].sown_at).toBeNull();
    const down = (await c.from("pf_batch_overview").select("*").order("sown_at", { ascending: false })).data as { sown_at: string | null }[];
    expect(down[0].sown_at).toBeNull();
  });

  it("refuses every write, and changes nothing", async () => {
    const c = client();
    const before = (await c.from("pf_crop").select("*")).data;
    for (const result of [
      await c.from("pf_crop").insert({ name: "x" }),
      await c.from("pf_crop").update({ name: "x" }).eq("id", "a"),
      await c.from("pf_crop").delete().eq("id", "a"),
      await c.from("pf_recipe").insert({ code: "X" }).select("id").single(),
      await c.rpc("pf_batch_create", { recipe: "r" }),
      await c.storage.from("pf-media").upload("a", new Blob()),
    ]) {
      expect(result.error?.message).toBe(DEMO_READ_ONLY);
    }
    expect((await c.from("pf_crop").select("*")).data).toEqual(before);
  });

  it("hands out copies, so a page cannot change the demo", async () => {
    const c = client();
    const first = (await c.from("pf_crop").select("*")).data as { name: string }[];
    first[0].name = "changed";
    expect(((await c.from("pf_crop").select("*")).data as { name: string }[])[0].name).not.toBe("changed");
  });

  it("says a missing table is missing, as the database would", async () => {
    expect((await client().from("pf_nothing").select("*")).error?.code).toBe("PGRST205");
  });
});

describe("the demo's production records", () => {
  it("keeps every date relative to today", () => {
    const today = demoCtx(NOW).today;
    const { tables } = buildDemoData(NOW);
    const sown = tables.pf_batch_overview.map((b) => b.sown_at).filter(Boolean) as string[];
    expect(sown.every((d) => d <= today)).toBe(true);
    expect(sown).toContain(demoCtx(NOW).day(-2));
  });

  it("never puts two batches in one place", () => {
    const { tables } = buildDemoData(NOW);
    const places = tables.pf_slot_open.map((s) => s.location_code);
    expect(new Set(places).size).toBe(places.length);
  });

  it("counts each batch's plants and trays from its slots", () => {
    const { tables } = buildDemoData(NOW);
    const byBatch = (code: string) => tables.pf_batch_overview.find((b) => b.code === code)!;
    expect(byBatch("B-245")).toMatchObject({ plants_now: 78, trays_now: 0, seeds: 96, germinated: 96, cycle_days: 35 });
    expect(byBatch("B-250")).toMatchObject({ plants_now: 0, trays_now: 6, seeds: 144 });
    expect(byBatch("B-244")).toMatchObject({ status: "selesai", plants_now: 0, harvested_kg: 25.6 });
    expect(tables.pf_slot_open.filter((s) => s.batch_code === "B-245" && s.state === "masalah")).toHaveLength(2);
  });

  it("uses the made-up id scheme only", () => {
    const { tables } = buildDemoData(NOW);
    for (const [name, rows] of Object.entries(tables)) {
      for (const row of rows) if (typeof row.id === "string") expect(row.id, name).toMatch(/^d0000000-/);
    }
  });

  it("carries no leftover markers of the old SQL seed", () => {
    const text = JSON.stringify(buildDemoData(NOW).tables);
    expect(text).not.toMatch(/dummy|DMO-|DMY|Data dummy/i);
  });
});

describe("db() in the demo", () => {
  it("is the database outside the demo and the demo client inside it", () => {
    expect(isErpDemo()).toBe(false);
    forceErpDemo(true);
    expect(isErpDemo()).toBe(true);
    expect(db()).toBe(demoClient());
  });

  it("feeds the real fetch functions", async () => {
    forceErpDemo(true);
    expect((await fetchLocations()).length).toBeGreaterThan(500);
    expect(await fetchCrops()).toHaveLength(4);
    expect((await fetchRecipes()).some((r) => r.status === "retired")).toBe(true);
    const batches = await fetchBatches();
    expect(batches.length).toBe(12);
    expect((await fetchBatch(batches[0].id)).code).toBe(batches[0].code);
    expect((await fetchSeedLots()).every((l) => l.qty_on_hand > 0)).toBe(true);
    expect((await fetchMembers()).length).toBeGreaterThan(3);
    expect((await fetchAudit(null)).length).toBeGreaterThan(5);
    expect(await fetchFoundationSummary()).toMatchObject({ crops: 4, activeRecipes: 4, slots: { missing: [] } });
  });

  it("fills the facility screens", async () => {
    forceErpDemo(true);
    const s = new ErpStore();
    expect(s.demo).toBe(true);
    s.applySnapshot(await fetchErpSnapshot());
    expect(s.batchesInFactory().map((b) => b.code).sort()).toEqual(["B-245", "B-246", "B-247", "B-248"]);
    expect(s.batchesInChamber().map((b) => b.code).sort()).toEqual(["B-249", "B-250", "B-251"]);
    expect(s.tiersInSanitation().map((t) => t.code)).toEqual(["R2-T1"]);
    expect(s.readyToMove()[0].batch.code).toBe("B-249");
  });

  it("refuses a save with a message in both languages", async () => {
    forceErpDemo(true);
    await expect(saveCrop(null, { name: "Kale", variety: "", cycle_days: 30, germ_rate: null, notes: "", active: true })).rejects.toThrow(DEMO_READ_ONLY);
    expect(erpMessage(DEMO_READ_ONLY, "id")).toBe("Tampilan ini hanya untuk dilihat, perubahan tidak disimpan.");
    expect(DEMO_READ_ONLY).not.toMatch(/demo/i);
  });
});
