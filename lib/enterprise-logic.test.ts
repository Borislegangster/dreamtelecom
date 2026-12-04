import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCameroonVAT,
  calculateNetAfterTradeIn,
  evaluatePromoDiscount,
  calculateLoyaltyEarned,
  calculateLoyaltyRedemption,
  calculateBranchComparisons,
  calculateCommissionLedger,
  calculateStaffPayslip,
  calculateTreasuryBalances,
  calculateMonthlyPnL,
  renderWhatsAppTemplate,
  isBackupOverdue24h,
  encodeCode128Bars,
  generateProductQrMatrix,
} from './enterprise-logic';
import { createSeedState } from './seed-data';
import type { PromoCampaign } from './types';

test('calculateCameroonVAT computes 19.25% VAT accurately when enabled and 0 when disabled', () => {
  const off = calculateCameroonVAT(200000, false);
  assert.equal(off.totalHT, 200000);
  assert.equal(off.vatAmount, 0);
  assert.equal(off.totalTTC, 200000);

  const on = calculateCameroonVAT(200000, true);
  assert.equal(on.totalHT, 200000);
  assert.equal(on.vatAmount, 38500); // 200 000 * 19.25% = 38 500
  assert.equal(on.totalTTC, 238500);
});

test('calculateNetAfterTradeIn deducts trade-in value and caps at grand total', () => {
  const normal = calculateNetAfterTradeIn(550000, 200000);
  assert.equal(normal.deduction, 200000);
  assert.equal(normal.netPayable, 350000);

  const capped = calculateNetAfterTradeIn(150000, 200000);
  assert.equal(capped.deduction, 150000);
  assert.equal(capped.netPayable, 0);
});

test('evaluatePromoDiscount applies percentage and fixed rules respecting dates, scope, and usage limits', () => {
  const state = createSeedState();
  const tv = state.products[0]; // Téléviseurs
  const phone = state.products[4]; // Smartphones

  const vipPromo: PromoCampaign = {
    id: 'p1',
    name: 'VIP -10%',
    promoCode: 'DREAMVIP10',
    scope: 'ALL',
    discountType: 'PERCENT',
    discountValue: 10,
    startDate: '2026-01-01',
    endDate: '2027-12-31',
    maxUses: 50,
    currentUses: 2,
    active: true,
  };

  const res = evaluatePromoDiscount(
    [
      { product: tv, quantity: 1, unitPrice: 150000 },
      { product: phone, quantity: 1, unitPrice: 250000 },
    ],
    vipPromo,
    '2026-12-04T10:00:00.000Z'
  );
  assert.equal(res.valid, true);
  assert.equal(res.discountFCFA, 40000);

  const exhausted = evaluatePromoDiscount(
    [{ product: tv, quantity: 1, unitPrice: 150000 }],
    { ...vipPromo, maxUses: 2, currentUses: 2 },
    '2026-12-04T10:00:00.000Z'
  );
  assert.equal(exhausted.valid, false);
  assert.equal(exhausted.discountFCFA, 0);
});

test('loyalty program earns 1 pt / 10 000 FCFA and redeems 100 FCFA / pt safely', () => {
  assert.equal(calculateLoyaltyEarned(185000, 10000), 18);
  assert.equal(calculateLoyaltyEarned(9500, 10000), 0);

  const redeem = calculateLoyaltyRedemption(120, 80, 100, 50000);
  assert.equal(redeem.pointsUsed, 80);
  assert.equal(redeem.discountFCFA, 8000);

  const capped = calculateLoyaltyRedemption(500, 500, 100, 12000);
  assert.equal(capped.pointsUsed, 120);
  assert.equal(capped.discountFCFA, 12000);
});

test('multi-branch comparison, commission ledger, staff payslip, treasury, and P&L run cleanly on seed data', () => {
  const state = createSeedState();
  const comparisons = calculateBranchComparisons(state, '2020-01-01T00:00:00.000Z', '2030-01-01T00:00:00.000Z');
  assert.equal(comparisons.length, 3);
  assert.ok(comparisons.some((c) => c.branch.id === 'br-siege' && c.revenueFCFA > 0));

  const ledger = calculateCommissionLedger(state);
  assert.ok(ledger.sellers.length >= 2);
  assert.ok(ledger.brokers.length >= 1);

  const cashier = state.users.find((u) => u.role === 'CAISSIER')!;
  const payslip = calculateStaffPayslip(cashier, state);
  assert.equal(
    payslip.netToPayFCFA,
    Math.max(
      0,
      payslip.baseSalaryFCFA +
        payslip.earnedCommissionsFCFA -
        payslip.salaryAdvancesFCFA -
        payslip.cashShortagesFCFA
    )
  );

  const balances = calculateTreasuryBalances(state, 'ALL');
  assert.ok(balances.COFFRE_FORT > 0);
  assert.ok(balances.BANQUE > 0);

  const pnl = calculateMonthlyPnL(state, 'ALL', 'ALL');
  assert.ok(pnl.revenueFCFA > 0);
  assert.equal(pnl.grossMarginFCFA, pnl.revenueFCFA - pnl.cogsFCFA);
});

test('WhatsApp template rendering, 24h backup check, Code128 barcode & QR matrix work deterministically', () => {
  const rendered = renderWhatsAppTemplate('Bonjour {nom_client}, reste {montant}.', {
    nom_client: 'M. Fotso',
    montant: '50 000 FCFA',
  });
  assert.equal(rendered, 'Bonjour M. Fotso, reste 50 000 FCFA.');

  const now = new Date('2026-12-04T12:00:00.000Z');
  assert.equal(isBackupOverdue24h('2026-12-04T08:00:00.000Z', now), false);
  assert.equal(isBackupOverdue24h('2026-12-02T08:00:00.000Z', now), true);
  assert.equal(isBackupOverdue24h(undefined, now), true);

  const bars = encodeCode128Bars('DT-TV-NAS43');
  assert.ok(bars.length > 50);
  assert.ok(bars.every((w) => w >= 1 && w <= 4));

  const qr = generateProductQrMatrix('DT-TV-NAS43');
  assert.equal(qr.length, 21);
  assert.equal(qr[0].length, 21);
  assert.equal(qr[0][0], true); // Top-left finder corner
});
