import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFCFA,
  requiresManagerOverride,
  validateManagerPin,
  canSeePurchasePrice,
  canSeeNetProfit,
  checkWarrantyStatus,
  getProductStockSummary,
  calculateCartTotals,
  calculateChangeDue,
  calculateBillCounterTotal,
  calculateShiftExpectedTotals,
  calculateZClosingDiscrepancies,
  calculateExecutiveKPIs,
  buildWhatsAppCreditReminderLink,
} from './business-logic';
import { createSeedState } from './seed-data';

test('formatFCFA formats integer amounts with space separators and no decimals', () => {
  assert.equal(formatFCFA(185000), '185 000 FCFA');
  assert.equal(formatFCFA(0), '0 FCFA');
  assert.equal(formatFCFA(1250000.4), '1 250 000 FCFA');
  assert.equal(formatFCFA(-15000), '-15 000 FCFA');
});

test('RBAC prevents cashiers, stock clerks, and SAV technicians from seeing PA or net profit', () => {
  assert.equal(canSeePurchasePrice('ADMIN'), true);
  assert.equal(canSeeNetProfit('ADMIN'), true);
  assert.equal(canSeePurchasePrice('CAISSIER'), false);
  assert.equal(canSeeNetProfit('CAISSIER'), false);
  assert.equal(canSeePurchasePrice('MAGASINIER'), false);
  assert.equal(canSeePurchasePrice('TECHNICIEN_SAV'), false);
});

test('floor price override triggers only below Prix Plancher and validates Manager/Admin PIN only', () => {
  const seed = createSeedState();
  assert.equal(requiresManagerOverride(145000, 145000), false);
  assert.equal(requiresManagerOverride(150000, 145000), false);
  assert.equal(requiresManagerOverride(144500, 145000), true);

  // Admin PIN (0000) and Gérant PIN (1111) pass
  assert.equal(validateManagerPin('0000', seed.users)?.role, 'ADMIN');
  assert.equal(validateManagerPin('1111', seed.users)?.role, 'GERANT');
  // Cashier PIN (2222) and invalid PIN fail
  assert.equal(validateManagerPin('2222', seed.users), null);
  assert.equal(validateManagerPin('9999', seed.users), null);
});

test('dual-mode stock summary counts serialized showroom/depot/reserved/SAV and quantity products accurately', () => {
  const seed = createSeedState();
  const hisense = seed.products.find((p) => p.id === 'prd-cong-hisense-200')!;
  const hisenseStock = getProductStockSummary(hisense, seed.serialUnits);
  assert.equal(hisenseStock.showroom, 1);
  assert.equal(hisenseStock.warehouse, 2);
  assert.equal(hisenseStock.totalAvailable, 3);
  assert.equal(hisenseStock.reserved, 1);

  const hdmi = seed.products.find((p) => p.id === 'prd-acc-hdmi')!;
  const hdmiStock = getProductStockSummary(hdmi, seed.serialUnits);
  assert.equal(hdmiStock.showroom, 24);
  assert.equal(hdmiStock.warehouse, 40);
  assert.equal(hdmiStock.totalAvailable, 64);
});

test('warranty checker distinguishes valid and expired dates accurately', () => {
  const refDate = new Date('2026-06-01T12:00:00.000Z');
  const valid = checkWarrantyStatus('2026-06-11T12:00:00.000Z', refDate);
  assert.equal(valid.valid, true);
  assert.equal(valid.daysRemaining, 10);
  assert.match(valid.label, /GARANTIE VALIDE/);

  const expired = checkWarrantyStatus('2026-05-01T12:00:00.000Z', refDate);
  assert.equal(expired.valid, false);
  assert.equal(expired.daysRemaining, 0);
  assert.equal(expired.label, 'GARANTIE EXPIRÉE');
});

test('cart totals, change due, and FCFA bill counter compute accurately', () => {
  const totals = calculateCartTotals(
    [
      { quantity: 2, unitPrice: 150000 },
      { quantity: 1, unitPrice: 5000 },
    ],
    10000
  );
  assert.equal(totals.subtotal, 305000);
  assert.equal(totals.grandTotal, 295000);
  assert.equal(calculateChangeDue(295000, 300000), 5000);
  assert.equal(calculateChangeDue(295000, 200000), 0);

  const cashCount = calculateBillCounterTotal({
    10000: 12,
    5000: 4,
    2000: 3,
    1000: 2,
    500: 1,
  });
  assert.equal(cashCount, 120000 + 20000 + 6000 + 2000 + 500);
});

test('shift expected totals and blind Z-closing detect Manquant and Excedent properly', () => {
  const seed = createSeedState();
  const shift = seed.shifts[0];
  const expected = calculateShiftExpectedTotals(shift, seed.sales, seed.expenses);
  // Opening float 50 000 + Cash sales (120 000 + 100 000) - Cash expenses (5 000 + 3 500) = 261 500
  assert.equal(expected.expectedCash, 261500);
  // MoMo sales (75 000) - MoMo expenses (15 000) = 60 000
  assert.equal(expected.expectedMomo, 60000);
  // OM sales (155 000) - OM expenses (0) = 155 000
  assert.equal(expected.expectedOm, 155000);

  const shortage = calculateZClosingDiscrepancies(expected, {
    declaredCash: 256500,
    declaredMomo: 60000,
    declaredOm: 155000,
  });
  assert.equal(shortage.cashDiff, -5000);
  assert.equal(shortage.status, 'MANQUANT');

  const surplus = calculateZClosingDiscrepancies(expected, {
    declaredCash: 263500,
    declaredMomo: 60000,
    declaredOm: 155000,
  });
  assert.equal(surplus.cashDiff, 2000);
  assert.equal(surplus.status, 'EXCEDENT');
});

test('executive KPIs compute gross sales, receivables, stock valuation, and WhatsApp reminder links', () => {
  const seed = createSeedState();
  const start = new Date();
  start.setDate(start.getDate() - 30);
  const end = new Date();
  end.setDate(end.getDate() + 1);

  const kpis = calculateExecutiveKPIs(seed, start.toISOString(), end.toISOString());
  assert.ok(kpis.grossSalesFCFA > 0);
  assert.equal(kpis.totalReceivablesFCFA, 185000 + 140000 + 110000);
  assert.equal(kpis.overdueReceivablesCount, 1);
  assert.ok(kpis.stockValueAtRetailFCFA > kpis.stockValueAtPurchaseFCFA);

  const overdueSale = seed.sales.find((s) => s.id === 'sale-005')!;
  const waUrl = buildWhatsAppCreditReminderLink(overdueSale, seed.settings);
  assert.match(waUrl, /^https:\/\/wa\.me\/237699004571\?text=/);
  assert.match(decodeURIComponent(waUrl), /140 000 FCFA/);
});
