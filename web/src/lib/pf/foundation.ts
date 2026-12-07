import { supabase } from "../auth/supabase";
import { isErpDemo } from "./demo-mode";
import { demoClient } from "./demo";
import { DEMO_READ_ONLY } from "./demo/client";
import { RACK_SPEC, holeId } from "./facility";
import { SHELVES, slotId } from "./chamber";
import type { Lang } from "../i18n-core";

// The ERP's master data (supabase/pf-foundation.sql): places, crops, versioned
// recipes, roles and the audit log. RLS decides who may do what; the checks here
// only keep people from being offered something that would be refused.

/* ------------------------------------------------------------------ roles */

export const ERP_ROLES = [
  { key: "pimpinan", label: "Leadership", note: "Sees all data and the audit log" },
  { key: "admin", label: "System admin", note: "Manages roles and locations" },
  { key: "manajer_produksi", label: "Production manager", note: "Manages crops, recipes, seed lots and batches" },
  { key: "staf_penjualan", label: "Sales staff", note: "Manages customers, orders, invoices and payments" },
  { key: "staf_sdm", label: "HR staff", note: "Manages people, contracts, schedules and attendance" },
  { key: "teknisi", label: "Technician", note: "Manages devices, calibration and tokens" },
  { key: "operator", label: "Operator", note: "Records sowing, transplanting and harvest" },
  { key: "peneliti", label: "Researchers and students", note: "Reading data" },
] as const;

export type ErpRole = (typeof ERP_ROLES)[number]["key"];

const ERP_ROLES_ID: Record<ErpRole, { label: string; note: string }> = {
  pimpinan: { label: "Pimpinan", note: "Melihat semua data dan log audit" },
  admin: { label: "Admin sistem", note: "Mengelola peran dan lokasi" },
  manajer_produksi: { label: "Manajer produksi", note: "Mengelola tanaman, resep, lot benih, dan batch" },
  staf_penjualan: { label: "Staf penjualan", note: "Mengelola pelanggan, pesanan, invoice, dan pembayaran" },
  staf_sdm: { label: "Staf SDM", note: "Mengelola personel, kontrak, jadwal, dan presensi" },
  teknisi: { label: "Teknisi", note: "Mengelola perangkat, kalibrasi, dan token" },
  operator: { label: "Operator", note: "Mencatat semai, pindah tanam, dan panen" },
  peneliti: { label: "Peneliti dan mahasiswa", note: "Membaca data" },
};

/** A role's name in the reader's language; an unknown key comes back as it is. */
export function roleLabel(key: string, lang: Lang = "en"): string {
  const en = ERP_ROLES.find((x) => x.key === key);
  if (!en) return key;
  return lang === "id" ? ERP_ROLES_ID[en.key].label : en.label;
}

/** What a role may do, in the reader's language. */
export function roleNote(key: string, lang: Lang = "en"): string {
  const en = ERP_ROLES.find((x) => x.key === key);
  if (!en) return "";
  return lang === "id" ? ERP_ROLES_ID[en.key].note : en.note;
}

export type ErpAccess = { canAdmin: boolean; canManageProduction: boolean; canOperate: boolean; canMaintain: boolean; canReadAudit: boolean; canSell: boolean; canReadSales: boolean; canReadPurchase: boolean; canManagePeople: boolean; canSchedule: boolean; canReadPeople: boolean; canReadPrivate: boolean; canWriteContracts: boolean; canSweepPhotos: boolean; canReadCost: boolean; canReadMaintenance: boolean };

/** Mirrors pf_is_admin(), pf_can_manage_production(), pf_can_operate() and pf_can_read_audit(). */
export function accessOf(roles: readonly string[], isLabAdmin: boolean): ErpAccess {
  const canAdmin = isLabAdmin || roles.includes("admin");
  const canManageProduction = canAdmin || roles.includes("manajer_produksi");
  const canSell = canAdmin || roles.includes("staf_penjualan");
  const canManagePeople = canAdmin || roles.includes("staf_sdm");
  const canSchedule = canManagePeople || roles.includes("manajer_produksi");
  const canMaintain = canAdmin || roles.includes("teknisi");
  const canReadCost = canManageProduction || roles.includes("pimpinan");
  return {
    canAdmin,
    canManageProduction,
    canOperate: canManageProduction || roles.includes("operator"),
    canMaintain,
    canReadAudit: canAdmin || roles.includes("pimpinan"),
    canSell,
    canReadSales: canSell || roles.includes("pimpinan") || roles.includes("manajer_produksi"),
    canReadPurchase: canManageProduction || roles.includes("pimpinan"),
    canManagePeople,
    canSchedule,
    canReadPeople: canSchedule || roles.includes("pimpinan"),
    // Contracts and photos: deliberately not ERP admins.
    canReadPrivate: roles.includes("staf_sdm") || roles.includes("pimpinan"),
    canWriteContracts: roles.includes("staf_sdm"),
    canSweepPhotos: roles.includes("staf_sdm"),
    canReadCost,
    canReadMaintenance: canMaintain || canReadCost,
  };
}

/* -------------------------------------------------------------- locations */

export type LocationLevel = "site" | "room" | "rack" | "tier" | "gully" | "hole" | "chamber" | "chamber_shelf" | "tray_position";
export type SlotStatus = "available" | "maintenance" | "retired" | "sanitasi";

export const SLOT_STATUSES: { key: SlotStatus; label: string; color: string }[] = [
  { key: "available", label: "Ready to use", color: "#2F9E57" },
  { key: "maintenance", label: "Maintenance", color: "#E0A526" },
  { key: "retired", label: "Not in use", color: "#8D9398" },
  { key: "sanitasi", label: "Sanitation", color: "#7FB7E8" },
];

const SLOT_STATUS_ID: Record<SlotStatus, string> = { available: "Siap dipakai", maintenance: "Pemeliharaan", retired: "Tidak dipakai", sanitasi: "Sanitasi" };

export function slotStatusLabel(key: SlotStatus, lang: Lang = "en"): string {
  return lang === "id" ? SLOT_STATUS_ID[key] : (SLOT_STATUSES.find((x) => x.key === key)?.label ?? key);
}

export const LEVEL_LABELS: Record<LocationLevel, string> = {
  site: "Site",
  room: "Room",
  rack: "Rack",
  tier: "Tier",
  gully: "Gully",
  hole: "Hole",
  chamber: "Chamber",
  chamber_shelf: "Chamber shelf",
  tray_position: "Tray position",
};

const LEVEL_LABELS_ID: Record<LocationLevel, string> = {
  site: "Situs",
  room: "Ruang",
  rack: "Rack",
  tier: "Tier",
  gully: "Gully",
  hole: "Lubang",
  chamber: "Chamber",
  chamber_shelf: "Rak chamber",
  tray_position: "Posisi tray",
};

export const levelLabel = (level: LocationLevel, lang: Lang = "en") => (lang === "id" ? LEVEL_LABELS_ID : LEVEL_LABELS)[level] ?? level;

export type PfLocation = {
  id: string;
  parent_id: string | null;
  level: LocationLevel;
  code: string;
  name: string;
  capacity: number | null;
  slot_status: SlotStatus | null;
};

export type LocationNode = PfLocation & { children: LocationNode[] };

const naturalOrder = new Intl.Collator("en", { numeric: true });

export const isSlot = (l: Pick<PfLocation, "level">) => l.level === "hole" || l.level === "tray_position";

/** Rows into a tree, children in natural order. A row whose parent is not in the list becomes a root. */
export function buildLocationTree(rows: readonly PfLocation[]): LocationNode[] {
  const nodes = new Map<string, LocationNode>(rows.map((r) => [r.id, { ...r, children: [] }]));
  const roots: LocationNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  const sort = (list: LocationNode[]) => {
    list.sort((a, b) => naturalOrder.compare(a.code, b.code));
    list.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
}

/** The slots under a node, or the node itself when it is one. */
export function slotsUnder(node: LocationNode): LocationNode[] {
  return isSlot(node) ? [node] : node.children.flatMap(slotsUnder);
}

/** Every hole and tray position the 3D models know; the finish line of Tahap 1. */
export function expectedSlotCodes(): string[] {
  const codes: string[] = [];
  for (let rack = 1; rack <= RACK_SPEC.count; rack++)
    for (let tier = 1; tier <= RACK_SPEC.tiers; tier++)
      for (let gully = 1; gully <= RACK_SPEC.gullies; gully++)
        for (let hole = 1; hole <= RACK_SPEC.holes; hole++) codes.push(holeId(rack, tier, gully, hole));
  for (const { shelf, positions } of SHELVES)
    for (let position = 1; position <= positions; position++) codes.push(slotId(shelf, position));
  return codes;
}

export type SlotCoverage = { expected: number; present: number; missing: string[] };

export function slotCoverage(rows: readonly Pick<PfLocation, "code">[]): SlotCoverage {
  const have = new Set(rows.map((r) => r.code));
  const expected = expectedSlotCodes();
  const missing = expected.filter((c) => !have.has(c));
  return { expected: expected.length, present: expected.length - missing.length, missing };
}

/* ------------------------------------------------------------------ crops */

export type PfCrop = {
  id: string;
  name: string;
  variety: string;
  cycle_days: number | null;
  germ_rate: number | null;
  notes: string;
  active: boolean;
};

export type CropForm = { name: string; variety: string; cycleDays: string; germRate: string; notes: string; active: boolean };
export type CropFields = Omit<PfCrop, "id">;

export const emptyCropForm: CropForm = { name: "", variety: "", cycleDays: "", germRate: "", notes: "", active: true };

export function cropToForm(c: PfCrop): CropForm {
  return {
    name: c.name,
    variety: c.variety,
    cycleDays: c.cycle_days?.toString() ?? "",
    germRate: c.germ_rate?.toString() ?? "",
    notes: c.notes,
    active: c.active,
  };
}

const parseNumber = (s: string) => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));

export function parseCropForm(f: CropForm, lang: Lang = "en"): { fields: CropFields; error: null } | { fields: null; error: string } {
  const id = lang === "id";
  const name = f.name.trim();
  if (!name) return { fields: null, error: id ? "Nama tanaman wajib diisi." : "A crop name is required." };
  const cycle = parseNumber(f.cycleDays);
  if (cycle !== null && (!Number.isInteger(cycle) || cycle <= 0)) return { fields: null, error: id ? "Siklus harus bilangan bulat di atas 0." : "The cycle must be a whole number above 0." };
  const germ = parseNumber(f.germRate);
  if (germ !== null && (!Number.isFinite(germ) || germ < 0 || germ > 100)) return { fields: null, error: id ? "Perkecambahan harus 0–100%." : "Germination must be 0–100%." };
  return {
    fields: { name, variety: f.variety.trim(), cycle_days: cycle, germ_rate: germ, notes: f.notes.trim(), active: f.active },
    error: null,
  };
}

export const cropLabel = (c: Pick<PfCrop, "name" | "variety">) => (c.variety ? `${c.name} ${c.variety}` : c.name);

/* ---------------------------------------------------------------- recipes */

export type RecipeStatus = "draft" | "active" | "retired";

export const RECIPE_STATUS: Record<RecipeStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-[#FFF6E5] text-[#8A5A07]" },
  active: { label: "Active", className: "bg-[#E3F7F0] text-[#0E7A5C]" },
  retired: { label: "Done", className: "bg-[#EEF3F4] text-[#4F6B73]" },
};

const RECIPE_STATUS_ID: Record<RecipeStatus, string> = { draft: "Draf", active: "Aktif", retired: "Selesai" };

export const recipeStatusLabel = (s: RecipeStatus, lang: Lang = "en") => (lang === "id" ? RECIPE_STATUS_ID[s] : RECIPE_STATUS[s].label);

export const RECIPE_PHASES = [
  { key: "semai", label: "Sow" },
  { key: "germinasi", label: "Germination" },
  { key: "bibit", label: "Seedlings" },
  { key: "vegetatif", label: "Vegetative" },
  { key: "pra_panen", label: "Pre-harvest" },
] as const;

export type RecipePhaseKey = (typeof RECIPE_PHASES)[number]["key"];

const RECIPE_PHASES_ID: Record<string, string> = { semai: "Semai", germinasi: "Perkecambahan", bibit: "Bibit", vegetatif: "Vegetatif", pra_panen: "Pra-panen" };

export const phaseLabel = (k: string, lang: Lang = "en") => (lang === "id" ? RECIPE_PHASES_ID[k] : undefined) ?? RECIPE_PHASES.find((p) => p.key === k)?.label ?? k;

export type PfRecipe = {
  id: string;
  crop_id: string;
  code: string;
  version: number;
  parent_version_id: string | null;
  status: RecipeStatus;
  notes: string;
  created_at: string;
  activated_at: string | null;
};

export type PfRecipePhase = {
  id: string;
  recipe_id: string;
  phase: RecipePhaseKey;
  seq: number;
  duration_days: number;
  photoperiod_h: number | null;
  ppfd_umol: number | null;
};

export type RecipeGroup = { code: string; cropId: string; versions: PfRecipe[]; current: PfRecipe };

/** Versions per recipe code, newest first. `current` is what a batch would use: the active one, else the newest. */
export function groupRecipes(recipes: readonly PfRecipe[]): RecipeGroup[] {
  const byCode = new Map<string, PfRecipe[]>();
  for (const r of recipes) byCode.set(r.code, [...(byCode.get(r.code) ?? []), r]);
  return [...byCode.entries()]
    .map(([code, list]) => {
      const versions = [...list].sort((a, b) => b.version - a.version);
      return { code, cropId: versions[0].crop_id, versions, current: versions.find((v) => v.status === "active") ?? versions[0] };
    })
    .sort((a, b) => naturalOrder.compare(a.code, b.code));
}

export const RECIPE_CODE = /^[A-Z0-9][A-Z0-9-]*$/;

export function normalizeRecipeCode(s: string) {
  return s.trim().toUpperCase().replace(/\s+/g, "-");
}

export type PhaseForm = { phase: RecipePhaseKey; durationDays: string; photoperiodH: string; ppfdUmol: string };
export type PhaseFields = Pick<PfRecipePhase, "phase" | "seq" | "duration_days" | "photoperiod_h" | "ppfd_umol">;

export function phaseToForm(p: PfRecipePhase): PhaseForm {
  return {
    phase: p.phase,
    durationDays: p.duration_days.toString(),
    photoperiodH: p.photoperiod_h?.toString() ?? "",
    ppfdUmol: p.ppfd_umol?.toString() ?? "",
  };
}

/** Rows in screen order become seq 1, 2, 3... */
export function parsePhaseForms(forms: readonly PhaseForm[], lang: Lang = "en"): { fields: PhaseFields[]; error: null } | { fields: null; error: string } {
  const id = lang === "id";
  if (forms.length === 0) return { fields: null, error: id ? "Resep perlu minimal satu fase." : "A recipe needs at least one phase." };
  const fields: PhaseFields[] = [];
  for (const [i, f] of forms.entries()) {
    const where = id ? `Fase ${i + 1} (${phaseLabel(f.phase, lang)})` : `Phase ${i + 1} (${phaseLabel(f.phase)})`;
    const days = parseNumber(f.durationDays);
    if (days === null || !Number.isInteger(days) || days <= 0) return { fields: null, error: id ? `${where}: lama fase harus bilangan bulat di atas 0.` : `${where}: phase length must be a whole number above 0.` };
    const photo = parseNumber(f.photoperiodH);
    if (photo !== null && (!Number.isFinite(photo) || photo < 0 || photo > 24)) return { fields: null, error: id ? `${where}: fotoperiode harus 0–24 jam.` : `${where}: photoperiod must be 0–24 hours.` };
    const ppfd = parseNumber(f.ppfdUmol);
    if (ppfd !== null && (!Number.isFinite(ppfd) || ppfd < 0)) return { fields: null, error: id ? `${where}: PPFD tidak boleh negatif.` : `${where}: PPFD cannot be negative.` };
    fields.push({ phase: f.phase, seq: i + 1, duration_days: days, photoperiod_h: photo, ppfd_umol: ppfd });
  }
  return { fields, error: null };
}

export const totalDays = (phases: readonly { duration_days: number }[]) => phases.reduce((n, p) => n + p.duration_days, 0);

/* -------------------------------------------------------------- audit log */

export type AuditEntry = {
  id: number;
  at: string;
  actor_id: string | null;
  table_name: string;
  row_id: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
};

export const AUDIT_TABLES: { key: string; label: string }[] = [
  { key: "pf_location", label: "Location" },
  { key: "pf_crop", label: "Crops" },
  { key: "pf_recipe", label: "Recipes" },
  { key: "pf_recipe_phase", label: "Recipe phase" },
  { key: "pf_user_role", label: "Roles" },
  { key: "pf_batch", label: "Batch" },
  { key: "pf_harvest_lot", label: "Harvest lots" },
  { key: "pf_stock_lot", label: "Seed lots" },
  { key: "pf_item", label: "Item" },
  { key: "pf_cost_entry", label: "Bills" },
  { key: "pf_labor_rate", label: "Labour rate" },
  { key: "pf_lot_price", label: "Lot price" },
  { key: "pf_maintenance_plan", label: "Maintenance plan" },
  { key: "pf_work_order", label: "Work order" },
  { key: "pf_person", label: "People" },
  { key: "pf_shift", label: "Schedule" },
  { key: "pf_leave", label: "Leave" },
  { key: "pf_work_area", label: "Work area" },
  { key: "pf_labor_log", label: "Work hours" },
  { key: "pf_purchase_order", label: "Purchasing" },
  { key: "pf_po_line", label: "Purchase line" },
  { key: "pf_recipe_material", label: "Recipe materials" },
  { key: "pf_stock_count", label: "Stock count" },
  { key: "pf_stock_shortage", label: "Stock shortage" },
  { key: "pf_partner", label: "Customers" },
  { key: "pf_sales_order", label: "Orders" },
  { key: "pf_so_allocation", label: "Lot allocation" },
  { key: "pf_delivery", label: "Delivery" },
  { key: "pf_invoice", label: "Invoice" },
  { key: "pf_payment", label: "Payment" },
  { key: "pf_tax_rate", label: "Tax rate" },
  { key: "pf_asset", label: "Devices" },
  { key: "pf_calibration", label: "Calibration" },
  { key: "pf_alarm_rule", label: "Alarm rule" },
  { key: "pf_recipe_target", label: "Recipe reference" },
];

const AUDIT_TABLES_ID: Record<string, string> = {
  pf_location: "Lokasi",
  pf_crop: "Tanaman",
  pf_recipe: "Resep",
  pf_recipe_phase: "Fase resep",
  pf_user_role: "Peran",
  pf_batch: "Batch",
  pf_harvest_lot: "Lot panen",
  pf_stock_lot: "Lot benih",
  pf_item: "Barang",
  pf_cost_entry: "Tagihan",
  pf_labor_rate: "Tarif tenaga kerja",
  pf_lot_price: "Harga lot",
  pf_maintenance_plan: "Rencana pemeliharaan",
  pf_work_order: "Perintah kerja",
  pf_person: "Personel",
  pf_shift: "Jadwal",
  pf_leave: "Cuti",
  pf_work_area: "Area kerja",
  pf_labor_log: "Jam kerja",
  pf_purchase_order: "Pembelian",
  pf_po_line: "Baris pembelian",
  pf_recipe_material: "Bahan resep",
  pf_stock_count: "Stok opname",
  pf_stock_shortage: "Kekurangan stok",
  pf_partner: "Pelanggan",
  pf_sales_order: "Pesanan",
  pf_so_allocation: "Alokasi lot",
  pf_delivery: "Pengiriman",
  pf_invoice: "Invoice",
  pf_payment: "Pembayaran",
  pf_tax_rate: "Tarif pajak",
  pf_asset: "Perangkat",
  pf_calibration: "Kalibrasi",
  pf_alarm_rule: "Aturan alarm",
  pf_recipe_target: "Acuan resep",
};

/** The kind of data a table holds, in the reader's language. */
export function auditTableLabel(key: string, lang: Lang = "en"): string {
  return (lang === "id" ? AUDIT_TABLES_ID[key] : undefined) ?? AUDIT_TABLES.find((x) => x.key === key)?.label ?? key;
}

export const AUDIT_ACTIONS: Record<AuditEntry["action"], string> = { INSERT: "Created", UPDATE: "Changed", DELETE: "Removed" };

const AUDIT_ACTIONS_ID: Record<AuditEntry["action"], string> = { INSERT: "Dibuat", UPDATE: "Diubah", DELETE: "Dihapus" };

export const auditActionLabel = (a: AuditEntry["action"], lang: Lang = "en") => (lang === "id" ? AUDIT_ACTIONS_ID : AUDIT_ACTIONS)[a];

export type AuditChange = { field: string; from: unknown; to: unknown };

export function auditChanges(e: Pick<AuditEntry, "old_data" | "new_data">): AuditChange[] {
  const before = e.old_data ?? {};
  const after = e.new_data ?? {};
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, from: before[field] ?? null, to: after[field] ?? null }));
}

/** A readable name for what an entry is about. */
export type AuditGroup = { key: number; entries: AuditEntry[] };

/** Rows from one saved operation (same person, kind of data, action and second) read as one line. */
export function groupAudit(entries: readonly AuditEntry[]): AuditGroup[] {
  const groups: AuditGroup[] = [];
  const stamp = (e: AuditEntry) => `${e.actor_id}|${e.table_name}|${e.action}|${e.at.slice(0, 19)}`;
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && stamp(last.entries[0]) === stamp(e)) last.entries.push(e);
    else groups.push({ key: e.id, entries: [e] });
  }
  return groups;
}

export function auditSubject(e: Pick<AuditEntry, "old_data" | "new_data" | "row_id">, lang: Lang = "en"): string {
  const d = e.new_data ?? e.old_data ?? {};
  const pick = (k: string) => (typeof d[k] === "string" && d[k] ? (d[k] as string) : "");
  if (pick("role")) return roleLabel(pick("role"), lang);
  if (pick("code")) return typeof d.version === "number" ? `${pick("code")} v${d.version}` : pick("code");
  if (pick("name")) return cropLabel({ name: pick("name"), variety: pick("variety") });
  if (pick("phase")) return phaseLabel(pick("phase"), lang);
  for (const k of ["wo_no", "po_no", "lot_code", "lot_no", "full_name", "title", "description", "sku"]) if (pick(k)) return pick(k);
  const day = pick("work_date") || pick("start_date") || pick("valid_from");
  if (day) return lang === "id" ? `untuk ${day}` : `for ${day}`;
  // An id means nothing to a reader; what changed is under Details.
  return "";
}

/** "1 work order", "33 work orders": the kind of data counted in plain words. */
const AUDIT_NOUNS: Record<string, [string, string]> = {
  pf_location: ["location", "locations"],
  pf_crop: ["crop", "crops"],
  pf_recipe: ["recipe", "recipes"],
  pf_recipe_phase: ["recipe phase", "recipe phases"],
  pf_user_role: ["role", "roles"],
  pf_batch: ["batch", "batches"],
  pf_harvest_lot: ["harvest lot", "harvest lots"],
  pf_stock_lot: ["stock lot", "stock lots"],
  pf_item: ["item", "items"],
  pf_cost_entry: ["bill", "bills"],
  pf_labor_rate: ["labour rate", "labour rates"],
  pf_lot_price: ["lot price", "lot prices"],
  pf_maintenance_plan: ["maintenance plan", "maintenance plans"],
  pf_work_order: ["work order", "work orders"],
  pf_person: ["person", "people"],
  pf_shift: ["shift", "shifts"],
  pf_leave: ["leave request", "leave requests"],
  pf_work_area: ["work area", "work areas"],
  pf_labor_log: ["work hours entry", "work hours entries"],
  pf_purchase_order: ["purchase order", "purchase orders"],
  pf_po_line: ["purchase line", "purchase lines"],
  pf_recipe_material: ["recipe material", "recipe materials"],
  pf_stock_count: ["stock count", "stock counts"],
  pf_stock_shortage: ["stock shortage", "stock shortages"],
  pf_partner: ["customer", "customers"],
  pf_sales_order: ["order", "orders"],
  pf_so_allocation: ["lot allocation", "lot allocations"],
  pf_delivery: ["delivery", "deliveries"],
  pf_invoice: ["invoice", "invoices"],
  pf_payment: ["payment", "payments"],
  pf_tax_rate: ["tax rate", "tax rates"],
  pf_asset: ["device", "devices"],
  pf_calibration: ["calibration", "calibrations"],
  pf_alarm_rule: ["alarm rule", "alarm rules"],
  pf_recipe_target: ["recipe reference", "recipe references"],
};

/** Indonesian nouns do not change with the count. */
const AUDIT_NOUNS_ID: Record<string, string> = {
  pf_location: "lokasi",
  pf_crop: "tanaman",
  pf_recipe: "resep",
  pf_recipe_phase: "fase resep",
  pf_user_role: "peran",
  pf_batch: "batch",
  pf_harvest_lot: "lot panen",
  pf_stock_lot: "lot stok",
  pf_item: "barang",
  pf_cost_entry: "tagihan",
  pf_labor_rate: "tarif tenaga kerja",
  pf_lot_price: "harga lot",
  pf_maintenance_plan: "rencana pemeliharaan",
  pf_work_order: "perintah kerja",
  pf_person: "personel",
  pf_shift: "shift",
  pf_leave: "pengajuan cuti",
  pf_work_area: "area kerja",
  pf_labor_log: "catatan jam kerja",
  pf_purchase_order: "pesanan pembelian",
  pf_po_line: "baris pembelian",
  pf_recipe_material: "bahan resep",
  pf_stock_count: "stok opname",
  pf_stock_shortage: "kekurangan stok",
  pf_partner: "pelanggan",
  pf_sales_order: "pesanan",
  pf_so_allocation: "alokasi lot",
  pf_delivery: "pengiriman",
  pf_invoice: "invoice",
  pf_payment: "pembayaran",
  pf_tax_rate: "tarif pajak",
  pf_asset: "perangkat",
  pf_calibration: "kalibrasi",
  pf_alarm_rule: "aturan alarm",
  pf_recipe_target: "acuan resep",
};

export function auditNoun(table: string, count: number, lang: Lang = "en"): string {
  if (lang === "id" && AUDIT_NOUNS_ID[table]) return AUDIT_NOUNS_ID[table];
  const n = AUDIT_NOUNS[table];
  if (!n) return table.replace(/^pf_/, "").replace(/_/g, " ");
  return count === 1 ? n[0] : n[1];
}

/* ------------------------------------------------------------- data access */

export class ErpDataError extends Error {
  constructor(message: string, readonly notInstalled = false) {
    super(message);
  }
}

type PostgrestLikeError = { code?: string; message: string };

/** PGRST205 and 42P01: the table is not there, so pf-foundation.sql has not been run. */
export function toDataError(e: PostgrestLikeError): ErpDataError {
  const missing = e.code === "PGRST205" || e.code === "PGRST202" || e.code === "42P01";
  return new ErpDataError(friendlyMessage(e), missing);
}

const NETWORK_FAILURE = /failed to fetch|networkerror|load failed|fetch failed/i;

function friendlyMessage(e: PostgrestLikeError) {
  if (NETWORK_FAILURE.test(e.message)) return "Cannot reach the server. Check your internet connection, then try again.";
  if (e.code === "23505") return "Something with that name or code already exists.";
  if (e.code === "42501") return "Your account does not have permission for this.";
  return e.message;
}

/** Any failure, as an error whose message can be shown to the person using the page. */
export function toErpError(e: unknown): ErpDataError {
  if (e instanceof ErpDataError) return e;
  return toDataError({ message: e instanceof Error ? e.message : "Something went wrong" });
}

const MESSAGES_ID: Record<string, string> = {
  "Cannot reach the server. Check your internet connection, then try again.": "Server tidak terjangkau. Periksa koneksi internet, lalu coba lagi.",
  "Something with that name or code already exists.": "Sudah ada data dengan nama atau kode itu.",
  "Your account does not have permission for this.": "Akun Anda tidak punya izin untuk ini.",
  "Something went wrong": "Terjadi kesalahan",
  "Supabase is not configured in this environment.": "Supabase belum dikonfigurasi di lingkungan ini.",
  // Clocking in and out (pf-hr.sql, pf-attendance-flex.sql): what a person on a phone may see.
  "Your account is not in the people records yet. Contact HR staff.": "Akun Anda belum ada di data personel. Hubungi Staf SDM.",
  "Agree to the use of location and photo for clocking in first": "Setujui dulu penggunaan lokasi dan foto untuk absen.",
  "You have already clocked in. Clock out first.": "Anda sudah absen masuk. Absen pulang dulu.",
  "No clock-in yet": "Belum ada absen masuk.",
  "This record already has a clock-out time": "Catatan ini sudah punya jam pulang.",
  "Clock out with the button for today's record": "Untuk hari ini, absen pulang lewat tombol.",
  "A request for this day is already waiting": "Pengajuan untuk hari itu masih menunggu.",
  "The clock-out time must be after the clock-in time": "Jam pulang harus setelah jam masuk.",
  "The clock-out time cannot be in the future": "Jam pulang tidak boleh di masa depan.",
  "The clock-out time must be within 24 hours of clocking in": "Jam pulang harus dalam 24 jam setelah absen masuk.",
  "This request cannot be cancelled": "Pengajuan ini tidak bisa dibatalkan.",
  "Request not found or already decided": "Pengajuan tidak ditemukan atau sudah diputuskan.",
  "Your own request must be decided by someone else": "Pengajuan Anda sendiri harus diputuskan orang lain.",
  "Write the reason for rejecting": "Tulis alasan penolakan.",
  "The demo has no stored files.": "Versi demo tidak menyimpan berkas.",
  [DEMO_READ_ONLY]: "Ini versi demo: tidak ada yang disimpan. Buka Plant Factory yang asli untuk mencatat data sungguhan.",
};

/**
 * An error message for the screen, in the reader's language. The messages this file
 * writes itself are translated; one from the database is shown as it came.
 */
export function erpMessage(message: string, lang: Lang = "en"): string {
  return (lang === "id" ? MESSAGES_ID[message] : undefined) ?? message;
}

/** The database, or in the demo its made-up stand-in, which never writes (lib/pf/demo). */
export function db() {
  if (isErpDemo()) return demoClient();
  if (!supabase) throw new ErpDataError("Supabase is not configured in this environment.", true);
  return supabase;
}

export function unwrap<T>({ data, error }: { data: T | null; error: PostgrestLikeError | null }): T {
  if (error) throw toDataError(error);
  return data as T;
}

export function check({ error }: { error: PostgrestLikeError | null }) {
  if (error) throw toDataError(error);
}

const LOCATION_COLUMNS = "id,parent_id,level,code,name,capacity,slot_status";

export async function fetchLocations(): Promise<PfLocation[]> {
  return unwrap(await db().from("pf_location").select(LOCATION_COLUMNS).order("code").limit(5000)) as PfLocation[];
}

export async function updateSlotStatus(ids: readonly string[], status: SlotStatus) {
  check(await db().from("pf_location").update({ slot_status: status }).in("id", [...ids]));
}

export async function fetchCrops(): Promise<PfCrop[]> {
  return unwrap(await db().from("pf_crop").select("id,name,variety,cycle_days,germ_rate,notes,active").order("name").order("variety")) as PfCrop[];
}

export async function saveCrop(id: string | null, fields: CropFields) {
  check(id ? await db().from("pf_crop").update(fields).eq("id", id) : await db().from("pf_crop").insert(fields));
}

export async function fetchRecipes(): Promise<PfRecipe[]> {
  return unwrap(await db().from("pf_recipe").select("id,crop_id,code,version,parent_version_id,status,notes,created_at,activated_at").order("code").order("version")) as PfRecipe[];
}

export async function fetchRecipePhases(recipeId: string): Promise<PfRecipePhase[]> {
  return unwrap(await db().from("pf_recipe_phase").select("id,recipe_id,phase,seq,duration_days,photoperiod_h,ppfd_umol").eq("recipe_id", recipeId).order("seq")) as PfRecipePhase[];
}

export async function createRecipe(cropId: string, code: string, notes: string): Promise<string> {
  const row = unwrap(await db().from("pf_recipe").insert({ crop_id: cropId, code, notes }).select("id").single()) as { id: string };
  return row.id;
}

export async function updateRecipeNotes(id: string, notes: string) {
  check(await db().from("pf_recipe").update({ notes }).eq("id", id));
}

/** A draft's phases are replaced whole, since seq is unique and rows may swap places. */
export async function savePhases(recipeId: string, phases: readonly PhaseFields[]) {
  check(await db().from("pf_recipe_phase").delete().eq("recipe_id", recipeId));
  check(await db().from("pf_recipe_phase").insert(phases.map((p) => ({ ...p, recipe_id: recipeId }))));
}

export async function activateRecipe(id: string) {
  check(await db().rpc("pf_recipe_activate", { recipe: id }));
}

export async function retireRecipe(id: string) {
  check(await db().from("pf_recipe").update({ status: "retired" }).eq("id", id));
}

export async function newRecipeVersion(id: string): Promise<string> {
  return unwrap(await db().rpc("pf_recipe_new_version", { recipe: id })) as string;
}

export async function deleteRecipeDraft(id: string) {
  check(await db().from("pf_recipe").delete().eq("id", id));
}

export type LabMember = { id: string; full_name: string; preferred_name: string | null; lab_role: string; avatar_url?: string | null };

export async function fetchMembers(): Promise<LabMember[]> {
  return unwrap(await db().rpc("lab_directory")) as LabMember[];
}

export const memberName = (m: Pick<LabMember, "full_name" | "preferred_name">) => m.preferred_name || m.full_name || "Unnamed";

export type RoleGrant = { profile_id: string; role: ErpRole };

export async function fetchRoleGrants(): Promise<RoleGrant[]> {
  return unwrap(await db().from("pf_user_role").select("profile_id,role")) as RoleGrant[];
}

export async function setRole(profileId: string, role: ErpRole, on: boolean) {
  check(
    on
      ? await db().from("pf_user_role").insert({ profile_id: profileId, role })
      : await db().from("pf_user_role").delete().eq("profile_id", profileId).eq("role", role),
  );
}

export const AUDIT_PAGE = 100;

export async function fetchAudit(table: string | null): Promise<AuditEntry[]> {
  const query = db().from("pf_audit_log").select("id,at,actor_id,table_name,row_id,action,old_data,new_data").order("id", { ascending: false }).limit(AUDIT_PAGE);
  return unwrap(await (table ? query.eq("table_name", table) : query)) as AuditEntry[];
}

/** What one account changed. Readable by Admin and Pimpinan only, so a refusal comes back empty rather than as an error. */
export async function fetchActorAudit(actor: string): Promise<AuditEntry[]> {
  const { data, error } = await db().from("pf_audit_log").select("id,at,actor_id,table_name,row_id,action,old_data,new_data").eq("actor_id", actor).order("id", { ascending: false }).limit(AUDIT_PAGE);
  return error ? [] : ((data ?? []) as AuditEntry[]);
}

export type FoundationSummary = { slots: SlotCoverage; crops: number; activeRecipes: number; seedLots: number };

export async function fetchFoundationSummary(): Promise<FoundationSummary> {
  const [slots, crops, recipes, lots] = await Promise.all([
    db().from("pf_location").select("code").in("level", ["hole", "tray_position"]).limit(5000),
    db().from("pf_crop").select("id", { count: "exact", head: true }).eq("active", true),
    db().from("pf_recipe").select("id", { count: "exact", head: true }).eq("status", "active"),
    db().from("pf_stock_lot").select("id", { count: "exact", head: true }),
  ]);
  check(crops);
  check(recipes);
  return {
    slots: slotCoverage(unwrap(slots) as { code: string }[]),
    crops: crops.count ?? 0,
    activeRecipes: recipes.count ?? 0,
    // Tahap 2's table: the rest of this card still works before it is installed.
    seedLots: lots.error ? 0 : (lots.count ?? 0),
  };
}

/** The strongest thing this person is here as, for the profile menu. */
export function accessLabel(a: ErpAccess, lang: Lang = "en") {
  if (a.canAdmin) return roleLabel("admin", lang);
  if (a.canManageProduction) return roleLabel("manajer_produksi", lang);
  if (a.canSell) return roleLabel("staf_penjualan", lang);
  if (a.canManagePeople) return roleLabel("staf_sdm", lang);
  if (a.canMaintain) return roleLabel("teknisi", lang);
  if (a.canOperate) return roleLabel("operator", lang);
  if (a.canReadAudit) return roleLabel("pimpinan", lang);
  return roleLabel("peneliti", lang);
}

/**
 * A money amount as people type it, in either habit: 1.500.000, 1,500,000, 12,5 or 12.5.
 * A separator followed by exactly three digits, every time, groups thousands; otherwise it
 * marks decimals. NaN when it is not a number at all, null when empty.
 */
export function parseAmount(text: string): number | null {
  const clean = text.trim().replace(/^rp\.?\s*/i, "").replace(/\s/g, "");
  if (clean === "") return null;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(clean)) return Number(clean.replace(/\./g, ""));
  if (/^-?\d{1,3}(,\d{3})+$/.test(clean)) return Number(clean.replace(/,/g, ""));
  const lastDot = clean.lastIndexOf(".");
  const lastComma = clean.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? "." : ",";
    const group = decimal === "." ? /,/g : /\./g;
    return Number(clean.replace(group, "").replace(decimal, "."));
  }
  return Number(clean.replace(",", "."));
}
