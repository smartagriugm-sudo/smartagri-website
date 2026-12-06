import { demoId, round, type DemoCtx, type DemoPart, type DemoRow } from "./base";
import { DEMO_BATCHES, DEMO_PARTNERS, DEMO_RECIPES, DEMO_SEED_LOTS, batchId, cropId, harvestLotId, itemId, partnerId, recipeId, stockLotId, type DemoCore } from "./core";
import type { Item, PoLine, PurchaseOrder, RecipeMaterial, Shortage, StockCount, StockLotRow, StockMove } from "../inventory";
import type { Allocation, AvailableLot, Delivery, InvoiceLine, InvoiceOverview, OrderLine, OrderOverview, Partner, Payment, TaxRate, TraceRow } from "../sales";

// The demo's trade records: items and their lots, the stock ledger, purchase orders,
// what each recipe uses up, stock counts, and the sales side (orders, which harvest
// lot filled what, deliveries, invoices, payments). The story follows the old SQL
// seed (since removed), without its markers.
//
// The stock ledger is replayed in time order, the way the database would have
// written it: receipts, sowing, the materials each sowing, transplant and harvest
// used up through the recipe, two stock counts and one use recorded by hand. Every
// lot's qty_on_hand is what that replay leaves, so on hand always equals in minus
// out. Clamshell packs run out on the last harvest, which leaves one open shortage
// while the purchase order for more is late.
//
// Only `import type` from lib/pf here: foundation.ts imports the demo, so a runtime
// import back into lib/pf would be a cycle.

/* ------------------------------------------------------------------- items */

type ItemPlan = { n: number; sku: string; name: string; category: Item["category"]; unit: string; crop: number | null; reorder: number | null; expires: boolean; notes: string };

const ITEMS: ItemPlan[] = [
  { n: 1, sku: "BNH-ROM", name: "Romaine lettuce seed", category: "benih", unit: "biji", crop: 1, reorder: 300, expires: true, notes: "Pelleted seed, keep in the cool box." },
  { n: 2, sku: "BNH-BUT", name: "Butterhead lettuce seed", category: "benih", unit: "biji", crop: 2, reorder: 300, expires: true, notes: "" },
  { n: 3, sku: "BNH-PAK", name: "Pakcoy seed", category: "benih", unit: "biji", crop: 3, reorder: 300, expires: true, notes: "" },
  { n: 4, sku: "BNH-KAN", name: "Water spinach seed", category: "benih", unit: "biji", crop: 4, reorder: 300, expires: true, notes: "" },
  { n: 5, sku: "NUT-A", name: "AB mix nutrient A", category: "nutrisi", unit: "liter", crop: null, reorder: 20, expires: true, notes: "Concentrate, 5 ml per litre of water." },
  { n: 6, sku: "NUT-B", name: "AB mix nutrient B", category: "nutrisi", unit: "liter", crop: null, reorder: 20, expires: true, notes: "Concentrate, 5 ml per litre of water." },
  { n: 7, sku: "MED-RW25", name: "Rockwool cube 2.5 cm", category: "media", unit: "pcs", crop: null, reorder: 500, expires: false, notes: "" },
  { n: 8, sku: "MED-NP5", name: "Netpot 5 cm", category: "media", unit: "pcs", crop: null, reorder: 200, expires: false, notes: "" },
  { n: 9, sku: "KMS-CS250", name: "Clamshell pack 250 g", category: "kemasan", unit: "pcs", crop: null, reorder: 300, expires: false, notes: "Food grade PET, with vent holes." },
  { n: 10, sku: "SKC-HS8", name: "Silicone hose 8 mm", category: "suku_cadang", unit: "meter", crop: null, reorder: 10, expires: false, notes: "" },
];

/** The lots that are not seed (seed lots 1-4 live in core.ts). `poLine` is the purchase line each came in on. */
const OTHER_LOTS: { n: number; item: number; lot_no: string; supplier: number; received: number; expiry: number | null; qty: number; poLine: number | null; price: number | null }[] = [
  { n: 5, item: 5, lot_no: "ABA-2609-114", supplier: 6, received: -75, expiry: 280, qty: 40, poLine: 1, price: null },
  { n: 6, item: 6, lot_no: "ABB-2609-114", supplier: 6, received: -75, expiry: 280, qty: 40, poLine: 2, price: null },
  { n: 7, item: 7, lot_no: "RW25-0918", supplier: 6, received: -75, expiry: null, qty: 3000, poLine: 3, price: null },
  { n: 8, item: 8, lot_no: "NP5-0918", supplier: 6, received: -75, expiry: null, qty: 800, poLine: 4, price: null },
  { n: 9, item: 9, lot_no: "CS250-2610-07", supplier: 7, received: -60, expiry: null, qty: 260, poLine: null, price: 1750 },
  { n: 10, item: 10, lot_no: "HS8-2610", supplier: 6, received: -60, expiry: null, qty: 25, poLine: null, price: 12000 },
];

/** What one recipe uses: rockwool per seed, a netpot and nutrient per plant, clamshells per kg harvested. */
const MATERIALS = [
  { n: 1, item: 7, basis: "per_benih", qty: 1 },
  { n: 2, item: 8, basis: "per_tanaman", qty: 1 },
  { n: 3, item: 5, basis: "per_tanaman", qty: 0.02 },
  { n: 4, item: 6, basis: "per_tanaman", qty: 0.02 },
  { n: 5, item: 9, basis: "per_kg_panen", qty: 4 },
] as const;

/* -------------------------------------------------------------- purchasing */

/** `no` is the running number of the document in its year, as pf_next_doc_no gives it. */
const PURCHASES = [
  { n: 1, no: 12, supplier: 6, ordered: -82, expected: -75, status: "dipesan", notes: "Restock for the next batches.", cancel: "" },
  { n: 4, no: 14, supplier: 6, ordered: -30, expected: -24, status: "batal", notes: "", cancel: "Ordered twice by mistake, the earlier order still covers it." },
  { n: 2, no: 15, supplier: 7, ordered: -12, expected: -3, status: "dipesan", notes: "Clamshells for the coming harvests. Supplier says the moulds were busy.", cancel: "" },
  { n: 3, no: 16, supplier: 5, ordered: -1, expected: 10, status: "draf", notes: "Romaine seed for next quarter.", cancel: "" },
] as const;

const PO_LINES = [
  { n: 1, po: 1, item: 5, qty: 40, price: 65000, received: 40 },
  { n: 2, po: 1, item: 6, qty: 40, price: 65000, received: 40 },
  { n: 3, po: 1, item: 7, qty: 3000, price: 450, received: 3000 },
  { n: 4, po: 1, item: 8, qty: 800, price: 900, received: 800 },
  { n: 5, po: 2, item: 9, qty: 1000, price: 1800, received: 0 },
  { n: 6, po: 3, item: 1, qty: 2000, price: 120, received: 0 },
  { n: 7, po: 4, item: 7, qty: 2000, price: 450, received: 0 },
];

/* ------------------------------------------------------------------- sales */

// Paid, paid in two parts, part paid and overdue, invoiced and not yet due, ready
// to send (after a delivery that had to be called off), lots still to choose, a
// draft and a cancelled one.
const ORDERS = [
  { n: 1, no: 31, partner: 1, ordered: -40, requested: -36, status: "dikonfirmasi", notes: "Weekly salad order.", cancel: "" },
  { n: 6, no: 32, partner: 3, ordered: -38, requested: -36, status: "dikonfirmasi", notes: "", cancel: "" },
  { n: 2, no: 33, partner: 2, ordered: -28, requested: -25, status: "dikonfirmasi", notes: "", cancel: "" },
  { n: 5, no: 34, partner: 4, ordered: -18, requested: -15, status: "batal", notes: "", cancel: "Customer cancelled, their stall is closed for renovation." },
  { n: 3, no: 35, partner: 3, ordered: -6, requested: -4, status: "dikonfirmasi", notes: "", cancel: "" },
  { n: 7, no: 36, partner: 1, ordered: -3, requested: -1, status: "dikonfirmasi", notes: "Deliver before 10:00, kitchen entrance.", cancel: "" },
  { n: 4, no: 37, partner: 4, ordered: -1, requested: 4, status: "draf", notes: "", cancel: "" },
  { n: 8, no: 38, partner: 2, ordered: -1, requested: 2, status: "dikonfirmasi", notes: "Grade B is fine for their juice stall.", cancel: "" },
] as const;

const ORDER_LINES = [
  { n: 1, order: 1, crop: 1, grade: "A", kg: 14, price: 48000 },
  { n: 2, order: 1, crop: 1, grade: "B", kg: 5.2, price: 30000 },
  { n: 3, order: 2, crop: 3, grade: "A", kg: 16.8, price: 32000 },
  { n: 4, order: 3, crop: 2, grade: "A", kg: 6, price: 52000 },
  { n: 5, order: 4, crop: 2, grade: "A", kg: 8, price: 52000 },
  { n: 6, order: 5, crop: 3, grade: "A", kg: 6, price: 32000 },
  { n: 7, order: 6, crop: 1, grade: "A", kg: 5.4, price: 48000 },
  { n: 8, order: 7, crop: 2, grade: "A", kg: 4, price: 52000 },
  { n: 9, order: 8, crop: 2, grade: "B", kg: 3, price: 30000 },
];

const DELIVERIES: { n: number; no: number; order: number; day: number; recipient: string; notes: string; cancelled: number | null; cancel: string }[] = [
  { n: 1, no: 28, order: 1, day: -36, recipient: "Rina Pratiwi", notes: "", cancelled: null, cancel: "" },
  { n: 3, no: 29, order: 6, day: -36, recipient: "Dewi Lestari", notes: "", cancelled: null, cancel: "" },
  { n: 2, no: 30, order: 2, day: -25, recipient: "Bagus Santoso", notes: "Cold box returned the same day.", cancelled: null, cancel: "" },
  { n: 4, no: 31, order: 3, day: -4, recipient: "Dewi Lestari", notes: "", cancelled: null, cancel: "" },
  { n: 5, no: 32, order: 7, day: -1, recipient: "Rina Pratiwi", notes: "", cancelled: -1, cancel: "The van broke down on the way; sending again tomorrow." },
];

/** Which harvest lot filled which line. Together they leave each lot the remaining kg core.ts gives it. */
const ALLOCATIONS: { n: number; line: number; lot: number; kg: number; delivery: number | null }[] = [
  { n: 1, line: 1, lot: 1, kg: 14, delivery: 1 },
  { n: 2, line: 2, lot: 2, kg: 5.2, delivery: 1 },
  { n: 3, line: 3, lot: 3, kg: 16.8, delivery: 2 },
  { n: 4, line: 4, lot: 4, kg: 6, delivery: 4 },
  { n: 5, line: 7, lot: 1, kg: 5.4, delivery: 3 },
  { n: 6, line: 8, lot: 4, kg: 4, delivery: null },
];

const INVOICES: { n: number; no: number; order: number; issued: number; due: number; tax: number | null; notes: string }[] = [
  { n: 1, no: 27, order: 1, issued: -35, due: -21, tax: null, notes: "" },
  { n: 3, no: 28, order: 6, issued: -35, due: -5, tax: null, notes: "Paid in two parts, as agreed." },
  { n: 2, no: 29, order: 2, issued: -24, due: -10, tax: 1, notes: "" },
  { n: 4, no: 30, order: 3, issued: -4, due: 10, tax: 1, notes: "" },
];

const PAYMENTS = [
  { n: 1, invoice: 1, day: -22, amount: 828000, method: "transfer", reference: "BCA 2210-4471", voided: null, note: "" },
  { n: 4, invoice: 3, day: -20, amount: 150000, method: "transfer", reference: "BRI 0915-2230", voided: null, note: "" },
  { n: 2, invoice: 2, day: -15, amount: 300000, method: "tunai", reference: "Receipt 0187", voided: null, note: "" },
  { n: 3, invoice: 2, day: -12, amount: 296736, method: "transfer", reference: "Mandiri 1188-03", voided: -11, note: "Recorded on the wrong invoice." },
  { n: 5, invoice: 3, day: -6, amount: 109200, method: "transfer", reference: "BRI 0915-2391", voided: null, note: "" },
] as const;

const TAX_RATES = [
  { n: 1, name: "PPN 11%", percent: 11, from: -400, active: true },
  { n: 2, name: "PPN 10%", percent: 10, from: -1700, active: false },
];

/* ----------------------------------------------------------------- helpers */

const kg = (n: number) => round(n, 3);
const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
/** PO-2026-0012, as pf_next_doc_no writes it. */
const docNo = (prefix: string, date: string, n: number) => `${prefix}-${date.slice(0, 4)}-${String(n).padStart(4, "0")}`;
/** Text order with nulls last, as Postgres sorts going up. */
const byText = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b, "en", { numeric: true }));

/* ------------------------------------------------------------------ the part */

export function tradePart(ctx: DemoCtx, core: DemoCore): DemoPart {
  const partnerName = (n: number) => DEMO_PARTNERS.find((p) => p.n === n)!.name;
  const item = (n: number) => ITEMS.find((i) => i.n === n)!;
  const batchRow = (id: string) => core.batches.find((b) => b.id === id)!;

  /* Partners, straight from core. */
  const partners = DEMO_PARTNERS.map((p) => ({
    id: partnerId(p.n),
    name: p.name,
    kind: p.kind,
    contact_name: p.contact_name,
    phone: p.phone,
    email: p.email,
    address: p.address,
    tax_id: p.tax_id,
    notes: p.n === 1 ? "Weekly order, delivered Monday morning." : p.n === 7 ? "Sells us clamshells." : "",
    active: true,
    created_at: ctx.at(-420 + p.n * 10, "10:00"),
  })) satisfies (Partner & { created_at: string })[];

  /* Purchase orders and their lines. */
  const poNo = new Map<number, string>(PURCHASES.map((p) => [p.n, docNo("PO", ctx.day(p.ordered), p.no)]));
  const poLines = PO_LINES.map((l) => {
    const it = item(l.item);
    return { id: demoId(19, l.n), po_id: demoId(18, l.po), item_id: itemId(l.item), qty: l.qty, unit_price: l.price, received_qty: l.received, amount: Math.round(l.qty * l.price), sku: it.sku, item_name: it.name, unit: it.unit, track_expiry: it.expires };
  }) satisfies PoLine[];
  const purchaseOrders = PURCHASES.map((p) => {
    const lines = poLines.filter((l) => l.po_id === demoId(18, p.n));
    return {
      id: demoId(18, p.n),
      po_no: poNo.get(p.n)!,
      supplier_id: partnerId(p.supplier),
      supplier_name: partnerName(p.supplier),
      ordered_on: ctx.day(p.ordered),
      expected_on: ctx.day(p.expected),
      status: p.status,
      notes: p.notes,
      cancel_note: p.cancel,
      created_at: ctx.at(p.ordered, "10:00"),
      total: sum(lines.map((l) => l.amount)),
      lines: lines.length,
      open_lines: lines.filter((l) => l.received_qty < l.qty).length,
      received_lines: lines.filter((l) => l.received_qty > 0).length,
    };
  }) satisfies (PurchaseOrder & { created_at: string })[];

  /* Every lot, empty until its receipt is replayed. Seed lots take their details from core. */
  type Lot = { id: string; item: number; lot_no: string; supplier: string; received: number; received_at: string; expiry_date: string | null; notes: string; qty: number; start: number; poLine: number | null; price: number | null };
  const lots: Lot[] = [
    ...DEMO_SEED_LOTS.map((s) => {
      const row = core.seedLots.find((l) => l.id === stockLotId(s.n))!;
      return { id: stockLotId(s.n), item: s.item, lot_no: row.lot_no as string, supplier: row.supplier as string, received: s.received, received_at: row.received_at as string, expiry_date: row.expiry_date as string, notes: row.notes as string, qty: 0, start: s.qty, poLine: null, price: s.price };
    }),
    ...OTHER_LOTS.map((l) => ({ id: stockLotId(l.n), item: l.item, lot_no: l.lot_no, supplier: partnerName(l.supplier), received: l.received, received_at: ctx.day(l.received), expiry_date: l.expiry === null ? null : ctx.day(l.expiry), notes: "", qty: 0, start: l.qty, poLine: l.poLine, price: l.price })),
  ];
  const lotById = new Map(lots.map((l) => [l.id, l]));

  /* The ledger. */
  const moves: StockMove[] = [];
  const shortages: Shortage[] = [];
  const counts: (StockCount & { created_at: string })[] = [];
  const countLines: DemoRow[] = [];
  let moveN = 20000;
  let shortageN = 0;

  const apply = (lot: Lot, type: StockMove["type"], qty: number, batch: string | null, reason: string, at: string) => {
    lot.qty = round(lot.qty + qty, 2);
    const it = item(lot.item);
    moves.push({ id: ++moveN, lot_id: lot.id, type, qty, batch_id: batch, reason, at, lot_no: lot.lot_no, item_id: itemId(lot.item), item_name: it.name, unit: it.unit, batch_code: batch ? (batchRow(batch).code as string) : null });
  };
  // Like pf_stock_consume: the lot that expires first, skipping what has expired. Returns what could not be covered.
  const consume = (itemN: number, wanted: number, batch: string, reason: string, at: string) => {
    const day = at.slice(0, 10);
    let left = wanted;
    const open = lots
      .filter((l) => l.item === itemN && l.qty > 0 && (!l.expiry_date || l.expiry_date >= day))
      .sort((a, b) => byText(a.expiry_date, b.expiry_date) || a.received_at.localeCompare(b.received_at) || a.lot_no.localeCompare(b.lot_no));
    for (const l of open) {
      if (left <= 0) break;
      const taken = round(Math.min(left, l.qty), 2);
      apply(l, "pakai_batch", -taken, batch, reason, at);
      left = round(left - taken, 2);
    }
    return Math.max(left, 0);
  };
  // Like the pf_batch_event_materials trigger: what the recipe uses for this much work, and any shortfall.
  const useMaterials = (batch: string, basis: string, qty: number, label: string, at: string) => {
    const code = batchRow(batch).code as string;
    for (const m of MATERIALS.filter((x) => x.basis === basis)) {
      const short = consume(m.item, round(qty * m.qty, 2), batch, `${label} ${code}`, at);
      if (short > 0) {
        const it = item(m.item);
        shortages.push({ id: demoId(38, ++shortageN), item_id: itemId(m.item), batch_id: batch, qty_short: short, at, resolved_at: null, note: "", item_name: it.name, unit: it.unit, batch_code: code });
      }
    }
  };
  const stockCount = (n: number, day: number, clock: string, notes: string, lines: { lot: number; diff: number }[]) => {
    const at = ctx.at(day, clock);
    let changed = 0;
    lines.forEach((c, i) => {
      const lot = lotById.get(stockLotId(c.lot))!;
      const system = lot.qty;
      countLines.push({ id: demoId(36, n * 10 + i + 1), count_id: demoId(35, n), lot_id: lot.id, system, counted: round(system + c.diff, 2) });
      if (c.diff !== 0) {
        changed++;
        apply(lot, "opname", c.diff, null, `Stock count ${ctx.day(day)}`, at);
      }
    });
    counts.push({ id: demoId(35, n), counted_on: ctx.day(day), notes, lots: lines.length, changed, created_at: at });
  };

  // Each step at its moment; steps at the same moment keep the order they were added in.
  const steps: { at: string; seq: number; run: () => void }[] = [];
  const step = (at: string, run: () => void) => steps.push({ at, seq: steps.length, run });

  for (const l of lots) {
    const line = l.poLine ? PO_LINES.find((x) => x.n === l.poLine)! : null;
    const at = ctx.at(l.received, "10:00");
    step(at, () => apply(l, "masuk", l.start, null, line ? poNo.get(line.po)! : "Received", at));
  }
  for (const b of DEMO_BATCHES) {
    if (b.sown === null) continue;
    const id = batchId(b.n);
    const sownAt = ctx.at(b.sown, "09:00");
    step(sownAt, () => {
      apply(lotById.get(stockLotId(b.lot))!, "pakai_semai", -b.seeds, id, `Sowing ${b.code}`, sownAt);
      useMaterials(id, "per_benih", b.seeds, "Sowing", sownAt);
    });
    if (b.planted) {
      const movedAt = ctx.at(b.planted.moved, "09:00");
      // One plant per hole, and a tier has 80 holes, as in core.ts.
      const plants = Math.min(b.planted.plants, 80);
      step(movedAt, () => useMaterials(id, "per_tanaman", plants, "Transplant", movedAt));
    }
    for (const h of b.harvests ?? []) {
      const at = ctx.at(h.day, "09:00");
      step(at, () => useMaterials(id, "per_kg_panen", h.kg, "Harvest", at));
    }
  }
  step(ctx.at(-41, "15:00"), () => stockCount(2, -41, "15:00", "Seed stock check before ordering for next quarter.", [1, 2, 3, 4].map((lot) => ({ lot, diff: 0 }))));
  step(ctx.at(-10, "16:00"), () => stockCount(1, -10, "16:00", "Monthly count of media and spare parts.", [{ lot: 10, diff: -2 }, { lot: 7, diff: 0 }]));
  step(ctx.at(-6, "11:00"), () => apply(lotById.get(stockLotId(10))!, "pakai_lain", -3, null, "Replaced the feed hose on rack 2", ctx.at(-6, "11:00")));

  steps.sort((a, b) => a.at.localeCompare(b.at) || a.seq - b.seq);
  for (const s of steps) s.run();

  /* Lots and items, as the views show them after the replay. */
  const lotRows = lots.map((l) => {
    const it = item(l.item);
    return { id: l.id, item_id: itemId(l.item), lot_no: l.lot_no, supplier: l.supplier, qty_on_hand: l.qty, received_at: l.received_at, expiry_date: l.expiry_date, notes: l.notes, sku: it.sku, item_name: it.name, category: it.category, unit: it.unit };
  }) satisfies StockLotRow[];
  const stockLots = lots.map((l) => ({ id: l.id, item_id: itemId(l.item), lot_no: l.lot_no, supplier: l.supplier, qty_on_hand: l.qty, received_at: l.received_at, expiry_date: l.expiry_date, notes: l.notes, po_line_id: l.poLine ? demoId(19, l.poLine) : null, created_at: ctx.at(l.received, "10:00") }));
  // Lots bought on a purchase order take their cost from its line; the rest have a price of their own.
  const lotPrices = lots.flatMap((l) => (l.price === null ? [] : [{ id: demoId(37, Number(l.id.slice(-8))), lot_id: l.id, unit_cost: l.price, note: "", updated_at: ctx.at(l.received, "11:00") }]));

  const lastCounted = (itemN: number) => {
    const days = countLines.filter((c) => lotById.get(c.lot_id as string)!.item === itemN).map((c) => counts.find((x) => x.id === c.count_id)!.counted_on);
    return days.length ? days.sort()[days.length - 1] : null;
  };
  const items = ITEMS.map((i) => {
    const mine = lots.filter((l) => l.item === i.n);
    const fresh = (l: Lot) => !l.expiry_date || l.expiry_date >= ctx.today;
    const usable = round(sum(mine.filter(fresh).map((l) => l.qty)), 2);
    const expiries = mine.filter((l) => l.qty > 0 && l.expiry_date && fresh(l)).map((l) => l.expiry_date!).sort();
    return {
      id: itemId(i.n),
      sku: i.sku,
      name: i.name,
      category: i.category,
      unit: i.unit,
      crop_id: i.crop ? cropId(i.crop) : null,
      reorder_point: i.reorder,
      track_expiry: i.expires,
      active: true,
      notes: i.notes,
      usable_qty: usable,
      expired_qty: round(sum(mine.filter((l) => !fresh(l)).map((l) => l.qty)), 2),
      lots: mine.filter((l) => l.qty > 0).length,
      next_expiry: expiries[0] ?? null,
      below_reorder: i.reorder !== null && usable <= i.reorder,
      last_counted_on: lastCounted(i.n),
      photo_path: null,
    };
  }) satisfies Item[];

  /* What each recipe uses. Recipe 1 copied its materials from version 1 (recipe 5) when it was made. */
  const recipeMaterials = DEMO_RECIPES.flatMap((r) =>
    MATERIALS.map((m) => {
      const it = item(m.item);
      return { id: demoId(39, (r.n - 1) * 10 + m.n), recipe_id: recipeId(r.n), item_id: itemId(m.item), basis: m.basis, qty: m.qty, sku: it.sku, item_name: it.name, unit: it.unit };
    }),
  ) satisfies RecipeMaterial[];

  /* Sales: the rows first, then the overviews worked out the way the views do. */
  const lineOf = (n: number) => ORDER_LINES.find((l) => l.n === n)!;
  const cropOf = (n: number) => core.batches.find((b) => b.crop_id === cropId(n))!;
  const soNo = new Map<number, string>(ORDERS.map((o) => [o.n, docNo("SO", ctx.day(o.ordered), o.no)]));

  const deliveries = DELIVERIES.map((d) => ({
    id: demoId(12, d.n),
    delivery_no: docNo("SJ", ctx.day(d.day), d.no),
    sales_order_id: demoId(10, d.order),
    delivered_on: ctx.day(d.day),
    recipient: d.recipient,
    notes: d.notes,
    cancelled_at: d.cancelled === null ? null : ctx.at(d.cancelled, "16:30"),
    cancel_note: d.cancel,
    created_at: ctx.at(d.day, "07:30"),
  })) satisfies (Delivery & { created_at: string })[];

  const allocations = ALLOCATIONS.map((a) => {
    const lot = core.harvestLots.find((h) => h.id === harvestLotId(a.lot))!;
    const b = batchRow(lot.batch_id as string);
    const sent = a.delivery;
    const d = sent === null ? null : deliveries.find((x) => x.id === demoId(12, sent))!;
    return {
      id: demoId(13, a.n),
      so_line_id: demoId(11, a.line),
      sales_order_id: demoId(10, lineOf(a.line).order),
      harvest_lot_id: lot.id as string,
      qty_kg: a.kg,
      delivery_id: d?.id ?? null,
      lot_code: lot.lot_code as string,
      grade: lot.grade as string,
      harvested_at: lot.harvested_at as string,
      best_before: (lot.best_before as string | null) ?? null,
      batch_code: b.code as string,
      batch_id: b.id as string,
      delivery_no: d?.delivery_no ?? null,
      delivered_on: d?.delivered_on ?? null,
    };
  }) satisfies Allocation[];

  // Like pf_invoice_issue: one line per order line, for what was delivered, naming the lots.
  const invoiceLines: (InvoiceLine & { invoice_id: string; so_line_id: string })[] = [];
  for (const inv of INVOICES) {
    for (const l of ORDER_LINES.filter((x) => x.order === inv.order)) {
      const sent = allocations.filter((a) => a.so_line_id === demoId(11, l.n) && a.delivery_id);
      const qty = kg(sum(sent.map((a) => a.qty_kg)));
      if (qty <= 0) continue;
      const c = cropOf(l.crop);
      const codes = [...new Set(sent.map((a) => a.lot_code))].sort().join(", ");
      invoiceLines.push({ id: demoId(15, invoiceLines.length + 1), invoice_id: demoId(14, inv.n), so_line_id: demoId(11, l.n), description: `${c.crop_name} ${c.crop_variety}, grade ${l.grade} (lot ${codes})`, qty_kg: qty, price_per_kg: l.price, amount: Math.round(qty * l.price) });
    }
  }

  const payments = PAYMENTS.map((p) => ({
    id: demoId(16, p.n),
    invoice_id: demoId(14, p.invoice),
    paid_on: ctx.day(p.day),
    amount: p.amount,
    method: p.method,
    reference: p.reference,
    voided_at: p.voided === null ? null : ctx.at(p.voided, "09:15"),
    void_note: p.note,
    created_at: ctx.at(p.day, "13:00"),
  })) satisfies (Payment & { created_at: string })[];

  const taxRates = TAX_RATES.map((t) => ({ id: demoId(17, t.n), name: t.name, percent: t.percent, valid_from: ctx.day(t.from), active: t.active, created_at: ctx.at(t.from, "10:00") })) satisfies (TaxRate & { created_at: string })[];

  const invoices = INVOICES.map((inv) => {
    const order = ORDERS.find((o) => o.n === inv.order)!;
    const p = partners.find((x) => x.id === partnerId(order.partner))!;
    const subtotal = sum(invoiceLines.filter((l) => l.invoice_id === demoId(14, inv.n)).map((l) => l.amount));
    const rate = inv.tax === null ? null : TAX_RATES.find((t) => t.n === inv.tax)!;
    const tax = rate ? Math.round((subtotal * rate.percent) / 100) : 0;
    const paid = sum(payments.filter((x) => x.invoice_id === demoId(14, inv.n) && !x.voided_at).map((x) => x.amount));
    return {
      id: demoId(14, inv.n),
      invoice_no: docNo("INV", ctx.day(inv.issued), inv.no),
      sales_order_id: demoId(10, inv.order),
      so_no: soNo.get(inv.order)!,
      partner_id: p.id,
      partner_name: p.name,
      partner_address: p.address,
      partner_tax_id: p.tax_id,
      issued_on: ctx.day(inv.issued),
      due_on: ctx.day(inv.due),
      subtotal,
      tax_rate_id: rate ? demoId(17, rate.n) : null,
      tax_name: rate?.name ?? "",
      tax_percent: rate?.percent ?? 0,
      tax_amount: tax,
      total: subtotal + tax,
      notes: inv.notes,
      status: "terbit" as const,
      void_note: "",
      created_at: ctx.at(inv.issued, "11:00"),
      paid,
      balance: subtotal + tax - paid,
    };
  }) satisfies (InvoiceOverview & { tax_rate_id: string | null; created_at: string })[];

  const orderLines = ORDER_LINES.map((l) => {
    const c = cropOf(l.crop);
    const mine = allocations.filter((a) => a.so_line_id === demoId(11, l.n));
    return {
      id: demoId(11, l.n),
      sales_order_id: demoId(10, l.order),
      crop_id: cropId(l.crop),
      crop_name: c.crop_name as string,
      crop_variety: c.crop_variety as string,
      grade: l.grade,
      qty_kg: l.kg,
      price_per_kg: l.price,
      amount: Math.round(l.kg * l.price),
      allocated_kg: kg(sum(mine.map((a) => a.qty_kg))),
      delivered_kg: kg(sum(mine.filter((a) => a.delivery_id).map((a) => a.qty_kg))),
      invoiced_kg: kg(sum(invoiceLines.filter((x) => x.so_line_id === demoId(11, l.n)).map((x) => x.qty_kg))),
    };
  }) satisfies OrderLine[];

  const orders = ORDERS.map((o, i) => {
    const lines = orderLines.filter((l) => l.sales_order_id === demoId(10, o.n));
    const billed = invoices.filter((x) => x.sales_order_id === demoId(10, o.n));
    return {
      id: demoId(10, o.n),
      so_no: soNo.get(o.n)!,
      partner_id: partnerId(o.partner),
      partner_name: partnerName(o.partner),
      ordered_on: ctx.day(o.ordered),
      requested_on: ctx.day(o.requested),
      status: o.status,
      notes: o.notes,
      cancel_note: o.cancel,
      created_at: ctx.at(o.ordered, `${String(9 + i).padStart(2, "0")}:00`),
      ordered_kg: kg(sum(lines.map((l) => l.qty_kg))),
      allocated_kg: kg(sum(lines.map((l) => l.allocated_kg))),
      delivered_kg: kg(sum(lines.map((l) => l.delivered_kg))),
      invoiced_kg: kg(sum(lines.map((l) => l.invoiced_kg))),
      amount: sum(lines.map((l) => l.amount)),
      invoiced_amount: sum(billed.map((x) => x.total)),
      paid_amount: sum(billed.map((x) => x.paid)),
    };
  }) satisfies (OrderOverview & { created_at: string })[];

  const available = core.harvestLots
    .filter((h) => (h.remaining_kg as number) > 0)
    .map((h) => {
      const b = batchRow(h.batch_id as string);
      return { id: h.id as string, lot_code: h.lot_code as string, grade: h.grade as string, remaining_kg: h.remaining_kg as number, fresh_kg: h.fresh_kg as number, harvested_at: h.harvested_at as string, best_before: (h.best_before as string | null) ?? null, batch_id: b.id as string, batch_code: b.code as string, crop_id: b.crop_id as string, crop_name: b.crop_name as string, crop_variety: b.crop_variety as string };
    }) satisfies AvailableLot[];

  /* Tracing: each harvest lot once per allocation (or once with no order), like pf_trace. */
  const traced = core.harvestLots.flatMap((h): { row: TraceRow; keys: string[] }[] => {
    const b = batchRow(h.batch_id as string);
    const seed = core.seedLots.find((s) => s.id === b.seed_lot_id)!;
    const base = {
      lot_code: h.lot_code as string,
      grade: h.grade as string,
      harvested_at: h.harvested_at as string,
      fresh_kg: h.fresh_kg as number,
      best_before: (h.best_before as string | null) ?? null,
      batch_id: b.id as string,
      batch_code: b.code as string,
      batch_status: b.status as string,
      sown_at: (b.sown_at as string | null) ?? null,
      transplanted_at: (b.transplanted_at as string | null) ?? null,
      recipe_code: b.recipe_code as string,
      recipe_version: b.recipe_version as number,
      crop_name: b.crop_name as string,
      crop_variety: b.crop_variety as string,
      seed_lot_no: seed.lot_no as string,
      seed_supplier: seed.supplier as string,
    };
    const keys = [base.lot_code, base.batch_code, base.seed_lot_no];
    const mine = allocations.filter((a) => a.harvest_lot_id === h.id);
    if (mine.length === 0) return [{ row: { ...base, order_id: null, so_no: null, partner_name: null, allocated_kg: null, delivery_no: null, delivered_on: null } satisfies TraceRow, keys }];
    return mine.map((a) => {
      const o = orders.find((x) => x.id === a.sales_order_id)!;
      return { row: { ...base, order_id: o.id, so_no: o.so_no, partner_name: o.partner_name, allocated_kg: a.qty_kg, delivery_no: a.delivery_no, delivered_on: a.delivered_on } satisfies TraceRow, keys: [...keys, o.so_no] };
    });
  });
  const trace = (args: Record<string, unknown>): TraceRow[] => {
    const wanted = String(args.code ?? "").trim().toUpperCase();
    if (!wanted) return [];
    return traced
      .filter((t) => t.keys.some((k) => k.toUpperCase() === wanted))
      .map((t) => t.row)
      .sort((a, b) => b.harvested_at.localeCompare(a.harvested_at) || a.lot_code.localeCompare(b.lot_code) || byText(a.so_no, b.so_no));
  };

  return {
    tables: {
      pf_item_overview: items,
      pf_lot_overview: lotRows,
      pf_stock_lot: stockLots,
      pf_lot_price: lotPrices,
      pf_stock_move_overview: moves,
      pf_stock_shortage_overview: shortages,
      pf_stock_count: counts,
      pf_stock_count_line: countLines,
      pf_po_overview: purchaseOrders,
      pf_po_line_overview: poLines,
      pf_recipe_material_overview: recipeMaterials,
      pf_partner: partners,
      pf_tax_rate: taxRates,
      pf_order_overview: orders,
      pf_order_line_overview: orderLines,
      pf_allocation_overview: allocations,
      pf_lot_available: available,
      pf_delivery: deliveries,
      pf_invoice_overview: invoices,
      pf_invoice_line: invoiceLines,
      pf_payment: payments,
    },
    rpc: { pf_trace: trace },
  };
}
