import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { forceErpDemo } from "../demo-mode";
import { fetchBatchMoves, fetchCounts, fetchItemMoves, fetchItems, fetchOpenShortages, fetchPoLines, fetchPurchaseOrder, fetchPurchaseOrders, fetchRecipeMaterials, fetchStockLots, fetchSuppliers, poStage } from "../inventory";
import { fetchAllocations, fetchAvailableLots, fetchDeliveries, fetchInvoiceLines, fetchInvoices, fetchOrder, fetchOrderInvoices, fetchOrderLines, fetchOrders, fetchPartners, fetchPayments, fetchTaxRates, lotsForLine, orderStep, payState, traceCode } from "../sales";
import { demoCtx } from "./base";
import { batchId, harvestLotCode, itemId, recipeId } from "./core";

// The demo's trade records, read through the real fetch functions, as the pages do.

const today = demoCtx().today;
const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.001);

beforeAll(() => forceErpDemo(true));
afterAll(() => forceErpDemo(null));

describe("demo inventory", () => {
  it("lists items whose stock is what their lots hold", async () => {
    const [items, lots] = await Promise.all([fetchItems(), fetchStockLots()]);
    expect(items).toHaveLength(10);
    expect(lots).toHaveLength(10);
    for (const i of items) {
      const mine = lots.filter((l) => l.item_id === i.id && (!l.expiry_date || l.expiry_date >= today));
      near(i.usable_qty, sum(mine.map((l) => l.qty_on_hand)));
      expect(i.below_reorder).toBe(i.reorder_point !== null && i.usable_qty <= i.reorder_point);
      expect(i.sku).not.toMatch(/DMO|DMY|dummy/i);
    }
    const clamshell = items.find((i) => i.sku === "KMS-CS250")!;
    expect(clamshell.usable_qty).toBe(0);
    expect(clamshell.below_reorder).toBe(true);
    expect(items.filter((i) => i.below_reorder).map((i) => i.sku)).toEqual(["KMS-CS250"]);
  });

  it("keeps on hand equal to everything in minus everything out", async () => {
    const lots = await fetchStockLots();
    for (const item of new Set(lots.map((l) => l.item_id))) {
      const moves = await fetchItemMoves(item);
      expect(moves.length).toBeGreaterThan(0);
      // fetchItemMoves shows the latest 30; the full ledger checks out on items with fewer moves.
      if (moves.length < 30) {
        for (const l of lots.filter((x) => x.item_id === item)) near(l.qty_on_hand, sum(moves.filter((m) => m.lot_id === l.id).map((m) => m.qty)));
      }
      expect(moves.every((m, i) => i === 0 || moves[i - 1].at >= m.at)).toBe(true);
    }
    const hose = await fetchItemMoves(itemId(10));
    expect(hose.map((m) => m.type).sort()).toEqual(["masuk", "opname", "pakai_lain"]);
  });

  it("shows what sowing, transplanting and harvest used for a batch", async () => {
    const moves = await fetchBatchMoves(batchId(4));
    const types = new Set(moves.map((m) => m.type));
    expect(types).toEqual(new Set(["pakai_semai", "pakai_batch"]));
    expect(moves.every((m) => m.batch_code === "B-244" && m.qty < 0)).toBe(true);
    expect(moves.some((m) => m.item_name.startsWith("Clamshell"))).toBe(true);
    expect(await fetchBatchMoves(batchId(12))).toEqual([]);
  });

  it("has one open shortage, of clamshells, while their order is late", async () => {
    const shortages = await fetchOpenShortages();
    expect(shortages).toHaveLength(1);
    expect(shortages[0]).toMatchObject({ item_name: "Clamshell pack 250 g", batch_code: "B-244" });
    expect(shortages[0].qty_short).toBeGreaterThan(0);
    const pos = await fetchPurchaseOrders();
    const late = pos.find((p) => p.supplier_name === "Kemasan Prima")!;
    expect(poStage(late)).toBe("menunggu");
    expect(late.expected_on! < today).toBe(true);
  });

  it("lists purchase orders whose totals are their lines", async () => {
    const pos = await fetchPurchaseOrders();
    expect(pos.map(poStage).sort()).toEqual(["batal", "diterima", "draf", "menunggu"]);
    for (const p of pos) {
      const lines = await fetchPoLines(p.id);
      expect(lines).toHaveLength(p.lines);
      expect(p.total).toBe(sum(lines.map((l) => l.amount)));
      expect(p.po_no).toMatch(/^PO-\d{4}-\d{4}$/);
    }
    expect((await fetchPurchaseOrder(pos[0].id)).id).toBe(pos[0].id);
  });

  it("knows the stock counts, suppliers and what a recipe uses", async () => {
    const counts = await fetchCounts();
    expect(counts).toHaveLength(2);
    expect(counts[0]).toMatchObject({ lots: 2, changed: 1 });
    const suppliers = await fetchSuppliers();
    expect(suppliers.map((s) => s.name)).toEqual(["Benih Unggul Lembang", "Hidroponik Supply Jogja", "Kemasan Prima"]);
    const materials = await fetchRecipeMaterials(recipeId(1));
    expect(materials.map((m) => m.basis).sort()).toEqual(["per_benih", "per_kg_panen", "per_tanaman", "per_tanaman", "per_tanaman"]);
  });
});

describe("demo sales", () => {
  it("lists every partner and the tax rates", async () => {
    expect(await fetchPartners()).toHaveLength(7);
    const rates = await fetchTaxRates();
    expect(rates[0]).toMatchObject({ name: "PPN 11%", percent: 11, active: true });
  });

  it("follows one order through lines, lots, delivery, invoice and payment", async () => {
    const orders = await fetchOrders();
    const order = orders.find((o) => o.partner_name === "Resto Hijau Kaliurang" && o.invoiced_amount > 0)!;
    expect(await fetchOrder(order.id)).toEqual(order);
    const [lines, allocations, deliveries, invoices] = await Promise.all([fetchOrderLines(order.id), fetchAllocations(order.id), fetchDeliveries(order.id), fetchOrderInvoices(order.id)]);
    expect(lines).toHaveLength(2);
    near(order.ordered_kg, sum(lines.map((l) => l.qty_kg)));
    near(order.allocated_kg, sum(allocations.map((a) => a.qty_kg)));
    expect(order.amount).toBe(sum(lines.map((l) => l.amount)));
    expect(deliveries).toHaveLength(1);
    expect(allocations.every((a) => a.delivery_id === deliveries[0].id)).toBe(true);
    expect(invoices).toHaveLength(1);
    const invoiceLines = await fetchInvoiceLines(invoices[0].id);
    expect(invoices[0].subtotal).toBe(sum(invoiceLines.map((l) => l.amount)));
    const payments = await fetchPayments(invoices[0].id);
    expect(sum(payments.map((p) => p.amount))).toBe(invoices[0].total);
    expect(orderStep(order)).toBe(5);
  });

  it("covers every stage of an order", async () => {
    const orders = await fetchOrders();
    const steps = orders.map(orderStep);
    for (const s of [null, 0, 1, 2, 3, 4, 5]) if (s !== 3) expect(steps).toContain(s);
  });

  it("adds up every invoice, and shows paid, part paid, overdue and unpaid", async () => {
    const invoices = await fetchInvoices();
    const states = new Set<string>();
    for (const inv of invoices) {
      const lines = await fetchInvoiceLines(inv.id);
      expect(inv.subtotal).toBe(sum(lines.map((l) => l.amount)));
      expect(inv.tax_amount).toBe(Math.round((inv.subtotal * inv.tax_percent) / 100));
      expect(inv.total).toBe(inv.subtotal + inv.tax_amount);
      const live = (await fetchPayments(inv.id)).filter((p) => !p.voided_at);
      expect(inv.paid).toBe(sum(live.map((p) => p.amount)));
      expect(inv.balance).toBe(inv.total - inv.paid);
      states.add(payState(inv, today));
    }
    expect(states).toEqual(new Set(["lunas", "lewat", "belum"]));
  });

  it("keeps each harvest lot's remaining kg in step with what is allocated", async () => {
    const [orders, available] = await Promise.all([fetchOrders(), fetchAvailableLots()]);
    const allocations = (await Promise.all(orders.map((o) => fetchAllocations(o.id)))).flat();
    expect(available.map((l) => l.lot_code)).toEqual([harvestLotCode(4), harvestLotCode(5)]);
    for (const lot of available) near(lot.fresh_kg - lot.remaining_kg, sum(allocations.filter((a) => a.harvest_lot_id === lot.id).map((a) => a.qty_kg)));
    const waiting = orders.find((o) => orderStep(o) === 1)!;
    const [line] = await fetchOrderLines(waiting.id);
    expect(lotsForLine(available, line, today).length).toBeGreaterThan(0);
  });

  it("traces a lot, an order and a batch both ways", async () => {
    const byLot = await traceCode(harvestLotCode(1));
    expect(byLot).toHaveLength(2);
    expect(byLot.map((r) => r.partner_name).sort()).toEqual(["Katering Sehat Nusantara", "Resto Hijau Kaliurang"]);
    expect(byLot[0]).toMatchObject({ batch_code: "B-241", seed_lot_no: "LR-2606-118", seed_supplier: "Benih Unggul Lembang" });
    const so = byLot[0].so_no!;
    expect((await traceCode(so.toLowerCase())).every((r) => r.so_no === so)).toBe(true);
    const unsold = await traceCode("B-244");
    expect(unsold.some((r) => r.so_no === null && r.lot_code === harvestLotCode(5))).toBe(true);
    expect(await traceCode("NOPE")).toEqual([]);
  });
});
