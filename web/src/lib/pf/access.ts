// Who may do what in the Plant Factory ERP, from the account's ERP roles. Kept free
// of the Supabase client so the server (server/api/cctv/ticket.post.ts) can use the
// same rule as the pages. RLS stays the real check.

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
