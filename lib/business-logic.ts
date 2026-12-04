import type {
  AppState,
  CashShift,
  Expense,
  Product,
  Sale,
  SaleItem,
  SerialUnit,
  StoreSettings,
  UserAccount,
  UserRole,
} from './types';

export const FCFA_DENOMINATIONS = [10000, 5000, 2000, 1000, 500, 100, 50] as const;
export const POS_QUICK_BILLS = [10000, 5000, 2000, 1000, 500] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrateur / Patron',
  GERANT: 'Gérant',
  CAISSIER: 'Caissier / Vendeur',
  MAGASINIER: 'Magasinier',
  TECHNICIEN_SAV: 'Technicien SAV',
};

/**
 * Formate un montant en Francs CFA sans décimales avec séparateur espace (ex: 185 000 FCFA).
 */
export function formatFCFA(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = rounded < 0 ? '-' : '';
  const absStr = Math.abs(rounded).toString();
  const grouped = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${grouped} FCFA`;
}

export function formatNumberFR(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = rounded < 0 ? '-' : '';
  const absStr = Math.abs(rounded).toString();
  return `${sign}${absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`;
}

export function formatDateFR(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateTimeFR(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hh}:${mm}`;
}

export function addMonthsToDate(isoDate: string, months: number): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const copy = new Date(d.getTime());
  copy.setMonth(copy.getMonth() + months);
  return copy.toISOString();
}

export interface WarrantyCheckResult {
  valid: boolean;
  daysRemaining: number;
  label: string;
}

export function checkWarrantyStatus(
  warrantyExpiryIso?: string,
  referenceDate: Date = new Date()
): WarrantyCheckResult {
  if (!warrantyExpiryIso) {
    return { valid: false, daysRemaining: 0, label: 'SANS GARANTIE' };
  }
  const expiry = new Date(warrantyExpiryIso);
  if (Number.isNaN(expiry.getTime())) {
    return { valid: false, daysRemaining: 0, label: 'DATE INVALIDE' };
  }
  const diffMs = expiry.getTime() - referenceDate.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (daysRemaining > 0) {
    return {
      valid: true,
      daysRemaining,
      label: `GARANTIE VALIDE (${daysRemaining} jours restants)`,
    };
  }
  return {
    valid: false,
    daysRemaining: 0,
    label: 'GARANTIE EXPIRÉE',
  };
}

export type Permission =
  | 'VIEW_PURCHASE_PRICE'
  | 'VIEW_NET_PROFIT'
  | 'APPROVE_OVERRIDE'
  | 'VOID_SALE'
  | 'MANAGE_USERS'
  | 'VIEW_AUDIT_LOGS'
  | 'MANAGE_STOCK'
  | 'MANAGE_SUPPLIERS'
  | 'MANAGE_SAV'
  | 'PROCESS_SALES'
  | 'MANAGE_CASH'
  | 'VIEW_DASHBOARD';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: [
    'VIEW_PURCHASE_PRICE',
    'VIEW_NET_PROFIT',
    'APPROVE_OVERRIDE',
    'VOID_SALE',
    'MANAGE_USERS',
    'VIEW_AUDIT_LOGS',
    'MANAGE_STOCK',
    'MANAGE_SUPPLIERS',
    'MANAGE_SAV',
    'PROCESS_SALES',
    'MANAGE_CASH',
    'VIEW_DASHBOARD',
  ],
  GERANT: [
    'APPROVE_OVERRIDE',
    'VOID_SALE',
    'VIEW_AUDIT_LOGS',
    'MANAGE_STOCK',
    'MANAGE_SUPPLIERS',
    'MANAGE_SAV',
    'PROCESS_SALES',
    'MANAGE_CASH',
    'VIEW_DASHBOARD',
  ],
  CAISSIER: ['PROCESS_SALES', 'MANAGE_CASH', 'VIEW_DASHBOARD'],
  MAGASINIER: ['MANAGE_STOCK', 'MANAGE_SUPPLIERS', 'VIEW_DASHBOARD'],
  TECHNICIEN_SAV: ['MANAGE_SAV', 'VIEW_DASHBOARD'],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/**
 * Les caissiers, magasiniers et techniciens SAV ne doivent JAMAIS voir le Prix d'Achat (PA) ni la marge nette.
 * Le Patron (ADMIN) a accès complet au PA et bénéfice net.
 */
export function canSeePurchasePrice(role: UserRole): boolean {
  return role === 'ADMIN';
}

export function canSeeNetProfit(role: UserRole): boolean {
  return role === 'ADMIN';
}

export function requiresManagerOverride(
  negotiatedPrice: number,
  floorPrice: number
): boolean {
  return negotiatedPrice < floorPrice;
}

export function validateManagerPin(
  pin: string,
  users: UserAccount[]
): UserAccount | null {
  const cleaned = pin.trim();
  if (!cleaned) return null;
  const match = users.find(
    (u) =>
      u.active &&
      u.pin === cleaned &&
      (u.role === 'ADMIN' || u.role === 'GERANT')
  );
  return match ?? null;
}

export interface ProductStockSummary {
  showroom: number;
  warehouse: number;
  totalAvailable: number;
  reserved: number;
  inSav: number;
  defective: number;
  sold: number;
  isLowStock: boolean;
}

export function getProductStockSummary(
  product: Product,
  serialUnits: SerialUnit[]
): ProductStockSummary {
  if (product.trackingMode === 'QUANTITY') {
    const showroom = Math.max(0, product.qtyShowroom);
    const warehouse = Math.max(0, product.qtyWarehouse);
    const totalAvailable = showroom + warehouse;
    return {
      showroom,
      warehouse,
      totalAvailable,
      reserved: 0,
      inSav: 0,
      defective: 0,
      sold: 0,
      isLowStock: totalAvailable <= product.lowStockThreshold,
    };
  }

  const units = serialUnits.filter((u) => u.productId === product.id);
  const showroom = units.filter(
    (u) => u.status === 'EN_STOCK' && u.location === 'BOUTIQUE'
  ).length;
  const warehouse = units.filter(
    (u) => u.status === 'EN_STOCK' && u.location === 'DEPOT'
  ).length;
  const reserved = units.filter((u) => u.status === 'RESERVE').length;
  const inSav = units.filter((u) => u.status === 'EN_SAV').length;
  const defective = units.filter((u) => u.status === 'DEFECTUEUX').length;
  const sold = units.filter((u) => u.status === 'VENDU').length;
  const totalAvailable = showroom + warehouse;

  return {
    showroom,
    warehouse,
    totalAvailable,
    reserved,
    inSav,
    defective,
    sold,
    isLowStock: totalAvailable <= product.lowStockThreshold,
  };
}

export function calculateCartTotals(
  items: { quantity: number; unitPrice: number }[],
  globalDiscount: number
): { subtotal: number; discount: number; grandTotal: number } {
  const subtotal = items.reduce(
    (sum, item) => sum + Math.round(item.quantity * item.unitPrice),
    0
  );
  const safeDiscount = Math.max(0, Math.min(subtotal, Math.round(globalDiscount || 0)));
  return {
    subtotal,
    discount: safeDiscount,
    grandTotal: Math.max(0, subtotal - safeDiscount),
  };
}

export function calculateChangeDue(grandTotal: number, amountTendered: number): number {
  return Math.max(0, Math.round(amountTendered - grandTotal));
}

export function calculateBillCounterTotal(
  denominations: Record<number, number>
): number {
  return FCFA_DENOMINATIONS.reduce((sum, bill) => {
    const count = Math.max(0, Math.floor(Number(denominations[bill] || 0)));
    return sum + bill * count;
  }, 0);
}

export interface ShiftExpectedTotals {
  openingFloat: number;
  cashSalesAndCollections: number;
  momoSalesAndCollections: number;
  omSalesAndCollections: number;
  bankSalesAndCollections: number;
  cashExpenses: number;
  momoExpenses: number;
  omExpenses: number;
  expectedCash: number;
  expectedMomo: number;
  expectedOm: number;
  totalExpected: number;
}

export function calculateShiftExpectedTotals(
  shift: CashShift,
  sales: Sale[],
  expenses: Expense[]
): ShiftExpectedTotals {
  let cashIn = 0;
  let momoIn = 0;
  let omIn = 0;
  let bankIn = 0;

  for (const sale of sales) {
    if (sale.status === 'PROFORMA' || sale.status === 'ANNULE') continue;
    if (sale.shiftId === shift.id) {
      for (const p of sale.payments) {
        if (p.method === 'ESPECES') cashIn += p.amount;
        else if (p.method === 'MOMO') momoIn += p.amount;
        else if (p.method === 'OM') omIn += p.amount;
        else if (p.method === 'VIREMENT_CARTE') bankIn += p.amount;
      }
    }
    for (const inst of sale.installments) {
      if (inst.shiftId === shift.id) {
        if (inst.method === 'ESPECES') cashIn += inst.amount;
        else if (inst.method === 'MOMO') momoIn += inst.amount;
        else if (inst.method === 'OM') omIn += inst.amount;
        else if (inst.method === 'VIREMENT_CARTE') bankIn += inst.amount;
      }
    }
  }

  let cashOut = 0;
  let momoOut = 0;
  let omOut = 0;

  for (const exp of expenses) {
    if (exp.shiftId === shift.id) {
      if (exp.paymentSource === 'ESPECES') cashOut += exp.amount;
      else if (exp.paymentSource === 'MOMO') momoOut += exp.amount;
      else if (exp.paymentSource === 'OM') omOut += exp.amount;
    }
  }

  const expectedCash = shift.openingFloat + cashIn - cashOut;
  const expectedMomo = momoIn - momoOut;
  const expectedOm = omIn - omOut;

  return {
    openingFloat: shift.openingFloat,
    cashSalesAndCollections: cashIn,
    momoSalesAndCollections: momoIn,
    omSalesAndCollections: omIn,
    bankSalesAndCollections: bankIn,
    cashExpenses: cashOut,
    momoExpenses: momoOut,
    omExpenses: omOut,
    expectedCash,
    expectedMomo,
    expectedOm,
    totalExpected: expectedCash + expectedMomo + expectedOm,
  };
}

export interface ZClosingDiscrepancies {
  cashDiff: number;
  momoDiff: number;
  omDiff: number;
  totalDiff: number;
  status: 'EQUILIBRE' | 'MANQUANT' | 'EXCEDENT';
}

export function calculateZClosingDiscrepancies(
  expected: { expectedCash: number; expectedMomo: number; expectedOm: number },
  declared: { declaredCash: number; declaredMomo: number; declaredOm: number }
): ZClosingDiscrepancies {
  const cashDiff = Math.round(declared.declaredCash - expected.expectedCash);
  const momoDiff = Math.round(declared.declaredMomo - expected.expectedMomo);
  const omDiff = Math.round(declared.declaredOm - expected.expectedOm);
  const totalDiff = cashDiff + momoDiff + omDiff;

  let status: 'EQUILIBRE' | 'MANQUANT' | 'EXCEDENT' = 'EQUILIBRE';
  if (totalDiff < 0) status = 'MANQUANT';
  else if (totalDiff > 0) status = 'EXCEDENT';

  return { cashDiff, momoDiff, omDiff, totalDiff, status };
}

export function isSaleOverdue(sale: Sale, referenceDate: Date = new Date()): boolean {
  if (sale.balanceDue <= 0 || sale.status === 'ANNULE' || sale.status === 'PROFORMA') {
    return false;
  }
  if (!sale.dueDate) return false;
  const due = new Date(sale.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < referenceDate.getTime();
}

export interface ExecutiveKPIs {
  grossSalesFCFA: number;
  actualCollectedFCFA: number;
  grossMarginFCFA: number;
  totalExpensesFCFA: number;
  brokerCommissionsFCFA: number;
  netProfitFCFA: number;
  totalReceivablesFCFA: number;
  overdueReceivablesCount: number;
  stockValueAtPurchaseFCFA: number;
  stockValueAtRetailFCFA: number;
  paymentBreakdown: {
    ESPECES: number;
    MOMO: number;
    OM: number;
    VIREMENT_CARTE: number;
    CREDIT_IMPAYE: number;
  };
  salesCount: number;
}

export function calculateExecutiveKPIs(
  state: AppState,
  startDateIso: string,
  endDateIso: string
): ExecutiveKPIs {
  const startMs = new Date(startDateIso).getTime();
  const endMs = new Date(endDateIso).getTime();

  const validSales = state.sales.filter(
    (s) => s.status !== 'PROFORMA' && s.status !== 'ANNULE'
  );

  const periodSales = validSales.filter((s) => {
    const t = new Date(s.date).getTime();
    return t >= startMs && t <= endMs;
  });

  let grossSalesFCFA = 0;
  let grossMarginFCFA = 0;
  let brokerCommissionsFCFA = 0;
  let actualCollectedFCFA = 0;

  const paymentBreakdown = {
    ESPECES: 0,
    MOMO: 0,
    OM: 0,
    VIREMENT_CARTE: 0,
    CREDIT_IMPAYE: 0,
  };

  for (const sale of periodSales) {
    grossSalesFCFA += sale.grandTotal;
    brokerCommissionsFCFA += sale.brokerCommissionFCFA || 0;
    paymentBreakdown.CREDIT_IMPAYE += sale.balanceDue;

    const costOfGoods = sale.items.reduce(
      (sum: number, item: SaleItem) => sum + item.purchasePrice * item.quantity,
      0
    );
    grossMarginFCFA += sale.grandTotal - costOfGoods;

    for (const p of sale.payments) {
      actualCollectedFCFA += p.amount;
      paymentBreakdown[p.method] += p.amount;
    }
  }

  // Inclure les versements de crédits encaissés pendant la période
  for (const sale of validSales) {
    for (const inst of sale.installments) {
      const t = new Date(inst.date).getTime();
      if (t >= startMs && t <= endMs) {
        actualCollectedFCFA += inst.amount;
        paymentBreakdown[inst.method] += inst.amount;
      }
    }
  }

  const periodExpenses = state.expenses.filter((e) => {
    const t = new Date(e.date).getTime();
    return t >= startMs && t <= endMs;
  });

  // Éviter le double comptage si une dépense de catégorie "Commission démarcheur" existe déjà
  const totalExpensesFCFA = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfitFCFA = grossMarginFCFA - totalExpensesFCFA - brokerCommissionsFCFA;

  let totalReceivablesFCFA = 0;
  let overdueReceivablesCount = 0;
  for (const sale of validSales) {
    if (sale.balanceDue > 0) {
      totalReceivablesFCFA += sale.balanceDue;
      if (isSaleOverdue(sale)) overdueReceivablesCount += 1;
    }
  }

  let stockValueAtPurchaseFCFA = 0;
  let stockValueAtRetailFCFA = 0;
  for (const prod of state.products) {
    const summary = getProductStockSummary(prod, state.serialUnits);
    const qty = summary.totalAvailable + summary.reserved;
    stockValueAtPurchaseFCFA += qty * prod.purchasePrice;
    stockValueAtRetailFCFA += qty * prod.standardPrice;
  }

  return {
    grossSalesFCFA,
    actualCollectedFCFA,
    grossMarginFCFA,
    totalExpensesFCFA,
    brokerCommissionsFCFA,
    netProfitFCFA,
    totalReceivablesFCFA,
    overdueReceivablesCount,
    stockValueAtPurchaseFCFA,
    stockValueAtRetailFCFA,
    paymentBreakdown,
    salesCount: periodSales.length,
  };
}

export function sanitizePhoneForWhatsApp(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('237')) return digits;
  if (digits.length === 9 && digits.startsWith('6')) return `237${digits}`;
  return digits;
}

export function buildWhatsAppInvoiceLink(
  sale: Sale,
  settings: StoreSettings
): string {
  const phone = sanitizePhoneForWhatsApp(sale.customerPhone);
  const lines = [
    `*${settings.storeName}* — ${settings.address}`,
    `Tél/WhatsApp: ${settings.phone}`,
    `--------------------------------`,
    `${sale.type === 'PROFORMA' ? 'FACTURE PROFORMA / DEVIS' : 'FACTURE OFFICIELLE'} N° *${sale.invoiceNumber}*`,
    `Date: ${formatDateTimeFR(sale.date)}`,
    `Client: ${sale.customerName}`,
    ``,
    `*Articles :*`,
    ...sale.items.map((it) => {
      const serialText =
        it.serialNumbers.length > 0
          ? ` | S/N-IMEI: ${it.serialNumbers.join(', ')}`
          : '';
      const warrantyText = it.warrantyExpiry
        ? ` | Garantie jusqu'au ${formatDateFR(it.warrantyExpiry)}`
        : '';
      return `• ${it.quantity}x ${it.productName} — ${formatFCFA(it.unitPrice * it.quantity)}${serialText}${warrantyText}`;
    }),
    ``,
    `Total Net : *${formatFCFA(sale.grandTotal)}*`,
    `Montant Payé : ${formatFCFA(sale.amountPaid)}`,
    sale.balanceDue > 0 ? `Reste à Payer : *${formatFCFA(sale.balanceDue)}*` : `Statut : SOLDÉ`,
    ``,
    settings.receiptFooter,
  ];
  const text = encodeURIComponent(lines.join('\n'));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildWhatsAppCreditReminderLink(
  sale: Sale,
  settings: StoreSettings
): string {
  const phone = sanitizePhoneForWhatsApp(sale.customerPhone);
  const typeLabel =
    sale.type === 'ACOMPTE' ? 'votre réservation (acompte)' : 'votre achat à crédit';
  const msg = [
    `Bonjour M./Mme ${sale.customerName},`,
    `C'est la boutique *${settings.storeName}* (${settings.address}).`,
    `Nous vous rappelons aimablement le solde restant sur ${typeLabel} réf. *${sale.invoiceNumber}* :`,
    `• Montant total : ${formatFCFA(sale.grandTotal)}`,
    `• Déjà réglé : ${formatFCFA(sale.amountPaid)}`,
    `• *Reste à payer : ${formatFCFA(sale.balanceDue)}*`,
    sale.dueDate ? `• Date d'échéance : ${formatDateFR(sale.dueDate)}` : '',
    `Vous pouvez régler en boutique, par MTN MoMo ou Orange Money au ${settings.phone}.`,
    `Merci pour votre confiance !`,
  ]
    .filter(Boolean)
    .join('\n');
  const text = encodeURIComponent(msg);
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join(
      '\n'
    );
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
