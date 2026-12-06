import type { SupabaseClient } from "@supabase/supabase-js";
import type { ErpSnapshot } from "../batch";
import { demoCtx } from "./base";
import { createDemoClient, mergeParts } from "./client";
import { corePart } from "./core";
import { monitoringPart } from "./monitoring";
import { peoplePart } from "./people";
import { tradePart } from "./trade";

// The demo Plant Factory's whole made-up dataset, and the client that serves it.
// Rebuilt every few minutes (about 20 ms), so its dates follow the calendar and its
// sensor readings stay fresh while a page stays open.

/** Every table and function the demo answers, as of `now`. */
export function buildDemoData(now = Date.now()) {
  const ctx = demoCtx(now);
  const core = corePart(ctx);
  return { ctx, ...mergeParts([core, monitoringPart(ctx, core.core), tradePart(ctx, core.core), peoplePart(ctx, core.core)]) };
}

/** What fetchErpSnapshot() would read in the demo, without going through a client. For tests. */
export function demoSnapshot(now = Date.now()) {
  const { ctx, tables } = buildDemoData(now);
  return {
    today: ctx.today,
    batches: tables.pf_batch_overview.filter((b) => b.status === "berjalan"),
    slots: tables.pf_slot_open,
    phases: tables.pf_recipe_phase,
    locations: tables.pf_location.filter((l) => ["hole", "tray_position", "tier", "room", "chamber"].includes(l.level as string)),
  } as unknown as ErpSnapshot;
}

const REBUILD_MS = 5 * 60 * 1000;
let cached: { slot: number; client: SupabaseClient } | null = null;

export function demoClient(now = Date.now()): SupabaseClient {
  const slot = Math.floor(now / REBUILD_MS);
  if (!cached || cached.slot !== slot) cached = { slot, client: createDemoClient(buildDemoData(now)) };
  return cached.client;
}
