import type {
  AppState,
  Branch,
  Product,
  PromoCampaign,
  Sale,
  SerialUnit,
  TreasuryAccountType,
  UserAccount,
} from './types';
import {
  calculateExecutiveKPIs,
  getProductStockSummary,
  sanitizePhoneForWhatsApp,
} from './business-logic';

export const CAMEROON_VAT_RATE = 19.25;

export const TREASURY_ACCOUNT_LABELS: Record<TreasuryAccountType, string> = {
  CAISSE_BOUTIQUE: 'Caisse Boutique (Active)',
  COFFRE_FORT: 'Coffre-Fort Principal',
  MOMO_MARCHAND: 'Compte MTN MoMo Marchand',
  OM_MARCHAND: 'Compte Orange Money Marchand',
  BANQUE: 'Compte Bancaire',
};

/**
 * Calcule la TVA camerounaise à 19,25% sur un montant HT (arrondi à l'entier FCFA).
 */
export function calculateCameroonVAT(
  netHT: number,
  vatEnabled: boolean,
  vatRate: number = CAMEROON_VAT_RATE
): { totalHT: number; vatAmount: number; totalTTC: number } {
  const safeHT = Math.max(0, Math.round(netHT));
  if (!vatEnabled) {
    return { totalHT: safeHT, vatAmount: 0, totalTTC: safeHT };
  }
  const vatAmount = Math.round((safeHT * vatRate) / 100);
  return {
    totalHT: safeHT,
    vatAmount,
    totalTTC: safeHT + vatAmount,
  };
}

/**
 * Déduit la valeur de reprise (Troc) d'un total facture sans descendre sous 0 FCFA.
 */
export function calculateNetAfterTradeIn(
  grossTotal: number,
  tradeInValueFCFA: number
): { deduction: number; netPayable: number } {
  const safeGross = Math.max(0, Math.round(grossTotal));
  const safeTrade = Math.max(0, Math.round(tradeInValueFCFA));
  const deduction = Math.min(safeGross, safeTrade);
  return {
    deduction,
    netPayable: Math.max(0, safeGross - deduction),
  };
}

/**
 * Évalue une campagne promotionnelle ou un code promo sur les lignes du panier.
 */
export function evaluatePromoDiscount(
  lines: { product: Product; quantity: number; unitPrice: number }[],
  promo: PromoCampaign,
  referenceDateIso: string = new Date().toISOString()
): { valid: boolean; discountFCFA: number; reason?: string } {
  if (!promo.active) {
    return { valid: false, discountFCFA: 0, reason: 'Cette promotion est désactivée.' };
  }
  const refDate = referenceDateIso.slice(0, 10);
  if (refDate < promo.startDate || refDate > promo.endDate) {
    return {
      valid: false,
      discountFCFA: 0,
      reason: `Campagne valide du ${promo.startDate} au ${promo.endDate}.`,
    };
  }
  if (promo.maxUses !== undefined && promo.maxUses > 0 && promo.currentUses >= promo.maxUses) {
    return {
      valid: false,
      discountFCFA: 0,
      reason: "Limite d'utilisations atteinte pour ce code promo.",
    };
  }

  let eligibleAmount = 0;
  for (const line of lines) {
    const lineTotal = Math.round(line.unitPrice * line.quantity);
    if (promo.scope === 'ALL') {
      eligibleAmount += lineTotal;
    } else if (promo.scope === 'CATEGORY' && line.product.category === promo.targetValue) {
      eligibleAmount += lineTotal;
    } else if (
      promo.scope === 'BRAND' &&
      line.product.brand.toLowerCase() === (promo.targetValue || '').toLowerCase()
    ) {
      eligibleAmount += lineTotal;
    } else if (promo.scope === 'PRODUCT' && line.product.id === promo.targetValue) {
      eligibleAmount += lineTotal;
    }
  }

  if (eligibleAmount <= 0) {
    return {
      valid: false,
      discountFCFA: 0,
      reason: 'Aucun article du panier ne correspond aux critères de cette promotion.',
    };
  }

  const rawDiscount =
    promo.discountType === 'PERCENT'
      ? Math.round((eligibleAmount * promo.discountValue) / 100)
      : Math.round(promo.discountValue);

  return {
    valid: true,
    discountFCFA: Math.min(eligibleAmount, Math.max(0, rawDiscount)),
  };
}

/**
 * Programme Fidélité : calcul des points gagnés et valeur de remise lors de l'utilisation.
 */
export function calculateLoyaltyEarned(
  amountPaidFCFA: number,
  fcfaPerPoint: number = 10000
): number {
  if (fcfaPerPoint <= 0 || amountPaidFCFA <= 0) return 0;
  return Math.floor(amountPaidFCFA / fcfaPerPoint);
}

export function calculateLoyaltyRedemption(
  availablePoints: number,
  pointsToRedeem: number,
  fcfaValuePerPoint: number = 100,
  maxOrderTotal: number = Number.MAX_SAFE_INTEGER
): { pointsUsed: number; discountFCFA: number } {
  const safeAvail = Math.max(0, Math.floor(availablePoints));
  const requested = Math.max(0, Math.min(safeAvail, Math.floor(pointsToRedeem)));
  if (requested === 0 || fcfaValuePerPoint <= 0) {
    return { pointsUsed: 0, discountFCFA: 0 };
  }
  const maxPointsByTotal = Math.floor(Math.max(0, maxOrderTotal) / fcfaValuePerPoint);
  const pointsUsed = Math.min(requested, maxPointsByTotal);
  return {
    pointsUsed,
    discountFCFA: pointsUsed * fcfaValuePerPoint,
  };
}

/**
 * Stock disponible d'un produit pour une succursale donnée (ou consolidé si 'ALL').
 */
export function getProductBranchStock(
  product: Product,
  serialUnits: SerialUnit[],
  branchId: string
): number {
  if (branchId === 'ALL') {
    return getProductStockSummary(product, serialUnits).totalAvailable;
  }
  if (product.trackingMode === 'SERIALIZED') {
    return serialUnits.filter(
      (u) =>
        u.productId === product.id &&
        u.status === 'EN_STOCK' &&
        (u.branchId || (u.location === 'DEPOT' ? 'br-mboppi' : 'br-siege')) === branchId
    ).length;
  }
  if (product.branchStock && typeof product.branchStock[branchId] === 'number') {
    return Math.max(0, product.branchStock[branchId]);
  }
  if (branchId === 'br-siege') return Math.max(0, product.qtyShowroom);
  if (branchId === 'br-mboppi') return Math.max(0, product.qtyWarehouse);
  return 0;
}

/**
 * Comparatif Multi-Boutiques (Module 12) : CA, Bénéfice Net, Valeur Stock, Ratio Cash/Crédit.
 */
export interface BranchComparisonRow {
  branch: Branch;
  revenueFCFA: number;
  collectedFCFA: number;
  netProfitFCFA: number;
  stockValueRetailFCFA: number;
  stockValuePurchaseFCFA: number;
  receivablesFCFA: number;
  cashRatioPct: number;
  salesCount: number;
}

export function calculateBranchComparisons(
  state: AppState,
  startIso: string,
  endIso: string
): BranchComparisonRow[] {
  return state.branches.map((branch) => {
    const branchSales = state.sales.filter(
      (s) => (s.branchId || 'br-siege') === branch.id
    );
    const branchExpenses = state.expenses.filter(
      (e) => (e.branchId || 'br-siege') === branch.id
    );
    const subState: AppState = {
      ...state,
      sales: branchSales,
      expenses: branchExpenses,
    };
    const kpi = calculateExecutiveKPIs(subState, startIso, endIso);

    let stockValueRetailFCFA = 0;
    let stockValuePurchaseFCFA = 0;
    for (const prod of state.products) {
      const qty = getProductBranchStock(prod, state.serialUnits, branch.id);
      stockValueRetailFCFA += qty * prod.standardPrice;
      stockValuePurchaseFCFA += qty * prod.purchasePrice;
    }

    const cashRatioPct =
      kpi.grossSalesFCFA > 0
        ? Math.min(100, Math.round(((kpi.grossSalesFCFA - kpi.paymentBreakdown.CREDIT_IMPAYE) / kpi.grossSalesFCFA) * 100))
        : 100;

    return {
      branch,
      revenueFCFA: kpi.grossSalesFCFA,
      collectedFCFA: kpi.actualCollectedFCFA,
      netProfitFCFA: kpi.netProfitFCFA,
      stockValueRetailFCFA,
      stockValuePurchaseFCFA,
      receivablesFCFA: kpi.totalReceivablesFCFA,
      cashRatioPct,
      salesCount: kpi.salesCount,
    };
  });
}

/**
 * Module 17 : Commissions Vendeurs & Démarcheurs + Fiche de Paie mensuelle.
 */
export interface CommissionLedgerRow {
  recipientType: 'VENDEUR' | 'DEMARCHEUR';
  recipientId?: string;
  recipientName: string;
  salesCount: number;
  salesRevenueFCFA: number;
  earnedFCFA: number;
  paidFCFA: number;
  balanceToPayFCFA: number;
}

export function calculateCommissionLedger(state: AppState): {
  sellers: CommissionLedgerRow[];
  brokers: CommissionLedgerRow[];
} {
  const validSales = state.sales.filter(
    (s) => s.status !== 'PROFORMA' && s.status !== 'ANNULE'
  );

  // Vendeurs
  const sellerMap = new Map<string, CommissionLedgerRow>();
  for (const user of state.users) {
    if (user.role === 'CAISSIER' || user.role === 'GERANT' || user.role === 'ADMIN') {
      sellerMap.set(user.name, {
        recipientType: 'VENDEUR',
        recipientId: user.id,
        recipientName: user.name,
        salesCount: 0,
        salesRevenueFCFA: 0,
        earnedFCFA: 0,
        paidFCFA: 0,
        balanceToPayFCFA: 0,
      });
    }
  }

  const brokerMap = new Map<string, CommissionLedgerRow>();

  for (const sale of validSales) {
    const userObj = state.users.find((u) => u.name === sale.salespersonName);
    const rule = userObj?.commissionRule || { type: 'PERCENT_REVENUE', value: 1 };
    const costOfGoods = sale.items.reduce(
      (sum, it) => sum + it.purchasePrice * it.quantity,
      0
    );
    const netMargin = Math.max(0, sale.grandTotal - costOfGoods);

    let sellerCommission = 0;
    if (rule.type === 'FIXED_PER_SALE') sellerCommission = Math.round(rule.value);
    else if (rule.type === 'PERCENT_REVENUE')
      sellerCommission = Math.round((sale.grandTotal * rule.value) / 100);
    else if (rule.type === 'PERCENT_MARGIN')
      sellerCommission = Math.round((netMargin * rule.value) / 100);

    const sRow = sellerMap.get(sale.salespersonName) || {
      recipientType: 'VENDEUR' as const,
      recipientId: userObj?.id,
      recipientName: sale.salespersonName,
      salesCount: 0,
      salesRevenueFCFA: 0,
      earnedFCFA: 0,
      paidFCFA: 0,
      balanceToPayFCFA: 0,
    };
    sRow.salesCount += 1;
    sRow.salesRevenueFCFA += sale.grandTotal;
    sRow.earnedFCFA += sellerCommission;
    sellerMap.set(sale.salespersonName, sRow);

    if (sale.brokerName && sale.brokerName.trim()) {
      const bName = sale.brokerName.trim();
      const bRow = brokerMap.get(bName) || {
        recipientType: 'DEMARCHEUR' as const,
        recipientName: bName,
        salesCount: 0,
        salesRevenueFCFA: 0,
        earnedFCFA: 0,
        paidFCFA: 0,
        balanceToPayFCFA: 0,
      };
      bRow.salesCount += 1;
      bRow.salesRevenueFCFA += sale.grandTotal;
      bRow.earnedFCFA += Math.round(sale.brokerCommissionFCFA || 0);
      brokerMap.set(bName, bRow);
    }
  }

  for (const payout of state.commissionPayouts) {
    if (payout.recipientType === 'VENDEUR') {
      const row = sellerMap.get(payout.recipientName);
      if (row) row.paidFCFA += payout.amount;
    } else {
      const row = brokerMap.get(payout.recipientName);
      if (row) row.paidFCFA += payout.amount;
    }
  }

  const finalize = (rows: CommissionLedgerRow[]) =>
    rows
      .map((r) => ({
        ...r,
        balanceToPayFCFA: Math.max(0, r.earnedFCFA - r.paidFCFA),
      }))
      .sort((a, b) => b.earnedFCFA - a.earnedFCFA);

  return {
    sellers: finalize(Array.from(sellerMap.values())),
    brokers: finalize(Array.from(brokerMap.values())),
  };
}

export interface StaffPayslipSummary {
  user: UserAccount;
  baseSalaryFCFA: number;
  earnedCommissionsFCFA: number;
  salaryAdvancesFCFA: number;
  cashShortagesFCFA: number;
  netToPayFCFA: number;
}

export function calculateStaffPayslip(
  user: UserAccount,
  state: AppState,
  monthPrefix?: string // ex: '2026-12'
): StaffPayslipSummary {
  const ledger = calculateCommissionLedger(state);
  const sellerRow = ledger.sellers.find((s) => s.recipientName === user.name);
  const earnedCommissionsFCFA = sellerRow ? sellerRow.balanceToPayFCFA : 0;

  const salaryAdvancesFCFA = state.salaryAdvances
    .filter((a) => a.userId === user.id && (!monthPrefix || a.date.startsWith(monthPrefix)))
    .reduce((sum, a) => sum + a.amount, 0);

  // Manquants de caisse non justifiés sur les sessions clôturées par ou ouvertes par cet employé
  const cashShortagesFCFA = state.shifts
    .filter(
      (sh) =>
        sh.status === 'CLOTUREE' &&
        (sh.openedById === user.id || sh.closedByName === user.name) &&
        (!monthPrefix || (sh.closedAt || sh.openedAt).startsWith(monthPrefix)) &&
        (sh.cashDiscrepancy || 0) < 0
    )
    .reduce((sum, sh) => sum + Math.abs(sh.cashDiscrepancy || 0), 0);

  const baseSalaryFCFA = user.baseSalaryFCFA || 0;
  const netToPayFCFA = Math.max(
    0,
    baseSalaryFCFA + earnedCommissionsFCFA - salaryAdvancesFCFA - cashShortagesFCFA
  );

  return {
    user,
    baseSalaryFCFA,
    earnedCommissionsFCFA,
    salaryAdvancesFCFA,
    cashShortagesFCFA,
    netToPayFCFA,
  };
}

/**
 * Module 19 : Soldes temps réel des 5 comptes de Trésorerie & Coffre-Fort.
 */
export function calculateTreasuryBalances(
  state: AppState,
  branchFilter: string = 'ALL'
): Record<TreasuryAccountType, number> {
  const balances: Record<TreasuryAccountType, number> = {
    CAISSE_BOUTIQUE: state.treasuryOpeningBalances.CAISSE_BOUTIQUE || 0,
    COFFRE_FORT: state.treasuryOpeningBalances.COFFRE_FORT || 0,
    MOMO_MARCHAND: state.treasuryOpeningBalances.MOMO_MARCHAND || 0,
    OM_MARCHAND: state.treasuryOpeningBalances.OM_MARCHAND || 0,
    BANQUE: state.treasuryOpeningBalances.BANQUE || 0,
  };

  const matchBranch = (bId?: string) =>
    branchFilter === 'ALL' || (bId || 'br-siege') === branchFilter;

  for (const sale of state.sales) {
    if (sale.status === 'PROFORMA' || sale.status === 'ANNULE') continue;
    if (!matchBranch(sale.branchId)) continue;
    for (const p of sale.payments) {
      if (p.method === 'ESPECES') balances.CAISSE_BOUTIQUE += p.amount;
      else if (p.method === 'MOMO') balances.MOMO_MARCHAND += p.amount;
      else if (p.method === 'OM') balances.OM_MARCHAND += p.amount;
      else if (p.method === 'VIREMENT_CARTE') balances.BANQUE += p.amount;
    }
    for (const inst of sale.installments) {
      if (!matchBranch(inst.branchId || sale.branchId)) continue;
      if (inst.method === 'ESPECES') balances.CAISSE_BOUTIQUE += inst.amount;
      else if (inst.method === 'MOMO') balances.MOMO_MARCHAND += inst.amount;
      else if (inst.method === 'OM') balances.OM_MARCHAND += inst.amount;
      else if (inst.method === 'VIREMENT_CARTE') balances.BANQUE += inst.amount;
    }
  }

  for (const exp of state.expenses) {
    if (!matchBranch(exp.branchId)) continue;
    if (exp.paymentSource === 'ESPECES') balances.CAISSE_BOUTIQUE -= exp.amount;
    else if (exp.paymentSource === 'MOMO') balances.MOMO_MARCHAND -= exp.amount;
    else if (exp.paymentSource === 'OM') balances.OM_MARCHAND -= exp.amount;
  }

  for (const cp of state.commissionPayouts) {
    if (!matchBranch(cp.branchId)) continue;
    balances[cp.sourceAccount] -= cp.amount;
  }

  for (const adv of state.salaryAdvances) {
    if (!matchBranch(adv.branchId)) continue;
    if (adv.method === 'ESPECES') balances.CAISSE_BOUTIQUE -= adv.amount;
    else if (adv.method === 'MOMO') balances.MOMO_MARCHAND -= adv.amount;
    else if (adv.method === 'OM') balances.OM_MARCHAND -= adv.amount;
    else balances.BANQUE -= adv.amount;
  }

  for (const tx of state.treasuryTransactions) {
    if (!matchBranch(tx.branchId)) continue;
    if (tx.fromAccount) balances[tx.fromAccount] -= tx.amount;
    if (tx.toAccount) balances[tx.toAccount] += tx.amount;
  }

  return balances;
}

/**
 * Module 19 : Compte de Résultat Simplifié (Monthly P&L Statement).
 */
export interface MonthlyPnLStatement {
  revenueFCFA: number;
  vatCollectedFCFA: number;
  cogsFCFA: number;
  grossMarginFCFA: number;
  grossMarginPct: number;
  expensesByCategory: Record<string, number>;
  totalOperatingExpensesFCFA: number;
  commissionsTotalFCFA: number;
  inventoryLossesFCFA: number;
  netOperatingProfitFCFA: number;
}

export function calculateMonthlyPnL(
  state: AppState,
  monthPrefix: string, // 'YYYY-MM' ou 'ALL'
  branchFilter: string = 'ALL'
): MonthlyPnLStatement {
  const inScope = (dateIso: string, branchId?: string) => {
    const matchMonth = monthPrefix === 'ALL' || dateIso.startsWith(monthPrefix);
    const matchBranch = branchFilter === 'ALL' || (branchId || 'br-siege') === branchFilter;
    return matchMonth && matchBranch;
  };

  let revenueFCFA = 0;
  let vatCollectedFCFA = 0;
  let cogsFCFA = 0;
  let brokerCommissionsOnSales = 0;

  for (const sale of state.sales) {
    if (sale.status === 'PROFORMA' || sale.status === 'ANNULE') continue;
    if (!inScope(sale.date, sale.branchId)) continue;
    revenueFCFA += sale.grandTotal;
    vatCollectedFCFA += sale.vatAmount || 0;
    brokerCommissionsOnSales += sale.brokerCommissionFCFA || 0;
    for (const item of sale.items) {
      cogsFCFA += item.purchasePrice * item.quantity;
    }
  }

  const grossMarginFCFA = revenueFCFA - cogsFCFA;
  const grossMarginPct =
    revenueFCFA > 0 ? Math.round((grossMarginFCFA / revenueFCFA) * 1000) / 10 : 0;

  const expensesByCategory: Record<string, number> = {};
  let totalOperatingExpensesFCFA = 0;
  for (const exp of state.expenses) {
    if (!inScope(exp.date, exp.branchId)) continue;
    expensesByCategory[exp.category] = (expensesByCategory[exp.category] || 0) + exp.amount;
    totalOperatingExpensesFCFA += exp.amount;
  }

  const paidCommissions = state.commissionPayouts
    .filter((c) => inScope(c.date, c.branchId))
    .reduce((sum, c) => sum + c.amount, 0);
  const commissionsTotalFCFA = Math.max(paidCommissions, brokerCommissionsOnSales);

  // Pertes d'inventaire (Casse/Perte + Écarts d'inventaire négatifs)
  let inventoryLossesFCFA = 0;
  for (const mv of state.stockMovements) {
    if (mv.type !== 'CASSE_PERTE') continue;
    if (!inScope(mv.date, mv.branchId)) continue;
    const prod = state.products.find((p) => p.id === mv.productId);
    if (prod) {
      inventoryLossesFCFA += Math.abs(mv.quantity) * prod.purchasePrice;
    }
  }
  for (const rep of state.inventoryReports) {
    if (!inScope(rep.date, rep.branchId)) continue;
    if (rep.totalVarianceValueFCFA < 0) {
      inventoryLossesFCFA += Math.abs(rep.totalVarianceValueFCFA);
    }
  }

  const netOperatingProfitFCFA =
    grossMarginFCFA - totalOperatingExpensesFCFA - commissionsTotalFCFA - inventoryLossesFCFA;

  return {
    revenueFCFA,
    vatCollectedFCFA,
    cogsFCFA,
    grossMarginFCFA,
    grossMarginPct,
    expensesByCategory,
    totalOperatingExpensesFCFA,
    commissionsTotalFCFA,
    inventoryLossesFCFA,
    netOperatingProfitFCFA,
  };
}

/**
 * Module 18 : Interpolation dynamique des templates WhatsApp.
 */
export function renderWhatsAppTemplate(
  templateBody: string,
  variables: Record<string, string>
): string {
  return templateBody.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
    return variables[key] !== undefined ? variables[key] : `{${key}}`;
  });
}

export function buildCustomWhatsAppLink(phone: string | undefined, message: string): string {
  const clean = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Module 20 : Vérifie si aucune sauvegarde JSON n'a été exportée depuis plus de 24h.
 */
export function isBackupOverdue24h(
  lastBackupAt?: string,
  referenceDate: Date = new Date()
): boolean {
  if (!lastBackupAt) return true;
  const last = new Date(lastBackupAt);
  if (Number.isNaN(last.getTime())) return true;
  const diffHours = (referenceDate.getTime() - last.getTime()) / (1000 * 60 * 60);
  return diffHours >= 24;
}

/**
 * Module 16 : Encodeur Code 128B authentique (norme ISO/IEC 15417) -> tableau de largeurs de barres/espaces.
 * Génère un code-barres 100% scannable en SVG sans aucune dépendance externe.
 */
const CODE128_PATTERNS: string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export function encodeCode128Bars(input: string): number[] {
  const sanitized = (input || 'DREAM-TELECOM')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126 ? code - 32 : 0;
    });

  const START_B = 104;
  const STOP = 106;
  const codes: number[] = [START_B, ...sanitized];
  let checksum = START_B;
  for (let i = 0; i < sanitized.length; i++) {
    checksum += sanitized[i] * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(STOP);

  const widths: number[] = [];
  for (const c of codes) {
    const pattern = CODE128_PATTERNS[c] || CODE128_PATTERNS[0];
    for (const digit of pattern) {
      widths.push(Number(digit));
    }
  }
  return widths;
}

/**
 * Génère une matrice 21x21 déterministe de style QR Code (avec 3 marqueurs de positionnement authentiques)
 * encodant l'identifiant interne du produit pour les étiquettes de rayon.
 */
export function generateProductQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic hash-seeded data bits
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isReserved = (r: number, c: number) => {
    if (r < 8 && c < 8) return true;
    if (r < 8 && c >= size - 8) return true;
    if (r >= size - 8 && c < 8) return true;
    if (r === 6 || c === 6) return true;
    return false;
  };

  let bitIdx = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isReserved(r, c)) continue;
      const charCode = payload.charCodeAt(bitIdx % Math.max(1, payload.length)) || 42;
      const mixed = (hash ^ (charCode * (bitIdx + 17)) ^ (r * 31 + c * 13)) >>> 0;
      grid[r][c] = (mixed & 1) === 1;
      bitIdx++;
    }
  }

  return grid;
}

/**
 * Filtre les ventes pour la vue succursale active.
 */
export function filterSalesByBranch(sales: Sale[], branchFilter: string): Sale[] {
  if (branchFilter === 'ALL') return sales;
  return sales.filter((s) => (s.branchId || 'br-siege') === branchFilter);
}
