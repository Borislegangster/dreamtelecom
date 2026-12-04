'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  Wallet,
  Printer,
  Plus,
  X,
  Banknote,
  FileSpreadsheet,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { CommissionPayout, PaymentMethod, TreasuryAccountType } from '@/lib/types';
import { ROLE_LABELS, formatDateTimeFR, formatFCFA } from '@/lib/business-logic';
import {
  TREASURY_ACCOUNT_LABELS,
  calculateCommissionLedger,
  calculateStaffPayslip,
} from '@/lib/enterprise-logic';

export function CommissionsHrView() {
  const { state, payCommission, recordSalaryAdvance } = useStore();
  const [tab, setTab] = useState<'COMMISSIONS' | 'PAYSLIPS'>('COMMISSIONS');

  // Modale paiement commission
  const [payingTarget, setPayingTarget] = useState<{
    recipientType: 'VENDEUR' | 'DEMARCHEUR';
    recipientId?: string;
    recipientName: string;
    suggestedAmount: number;
  } | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('ESPECES');
  const [payAccount, setPayAccount] = useState<TreasuryAccountType>('CAISSE_BOUTIQUE');
  const [payNote, setPayNote] = useState('');

  // Reçu de Commission imprimable
  const [receiptToPrint, setReceiptToPrint] = useState<CommissionPayout | null>(null);

  // Modale Avance sur Salaire
  const [advOpen, setAdvOpen] = useState(false);
  const [advUserId, setAdvUserId] = useState(
    state.users.find((u) => u.role === 'CAISSIER')?.id || state.users[0]?.id || ''
  );
  const [advAmount, setAdvAmount] = useState(20000);
  const [advMethod, setAdvMethod] = useState<PaymentMethod>('ESPECES');
  const [advReason, setAdvReason] = useState('Acompte mi-mois / Ration');

  // Fiche de Paie imprimable
  const [payslipUserId, setPayslipUserId] = useState<string | null>(null);

  const ledger = useMemo(() => calculateCommissionLedger(state), [state]);

  const payslips = useMemo(
    () =>
      state.users
        .filter((u) => u.active && (u.baseSalaryFCFA || 0) > 0)
        .map((u) => calculateStaffPayslip(u, state)),
    [state]
  );

  const selectedPayslip = useMemo(() => {
    if (!payslipUserId) return null;
    return payslips.find((p) => p.user.id === payslipUserId) || null;
  }, [payslipUserId, payslips]);

  const openPayModal = (row: {
    recipientType: 'VENDEUR' | 'DEMARCHEUR';
    recipientId?: string;
    recipientName: string;
    balanceToPayFCFA: number;
  }) => {
    setPayingTarget({
      recipientType: row.recipientType,
      recipientId: row.recipientId,
      recipientName: row.recipientName,
      suggestedAmount: row.balanceToPayFCFA,
    });
    setPayAmount(row.balanceToPayFCFA);
    setPayMethod('ESPECES');
    setPayAccount('CAISSE_BOUTIQUE');
    setPayNote('');
  };

  const handleConfirmPayCommission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingTarget || payAmount <= 0) return;
    const payout = payCommission({
      recipientType: payingTarget.recipientType,
      recipientId: payingTarget.recipientId,
      recipientName: payingTarget.recipientName,
      amount: payAmount,
      method: payMethod,
      sourceAccount: payAccount,
      note: payNote.trim() || undefined,
    });
    setPayingTarget(null);
    setReceiptToPrint(payout);
  };

  const handleSubmitAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!advUserId || advAmount <= 0) return;
    recordSalaryAdvance({
      userId: advUserId,
      amount: advAmount,
      method: advMethod,
      reason: advReason.trim() || 'Avance sur salaire',
    });
    setAdvOpen(false);
  };

  const totalDueCommissions =
    ledger.sellers.reduce((s, r) => s + r.balanceToPayFCFA, 0) +
    ledger.brokers.reduce((s, r) => s + r.balanceToPayFCFA, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Commissions Vendeurs, Démarcheurs &amp; Paie RH
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Calcul automatique des commissions, paiements avec Reçu de Commission, avances sur salaire et fiches récapitulatives de paie.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAdvOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Enregistrer Avance sur Salaire
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Solde Commissions à Payer</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700">
            {formatFCFA(totalDueCommissions)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Vendeurs internes + Démarcheurs</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Avances sur Salaire (Mois)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
            {formatFCFA(state.salaryAdvances.reduce((s, a) => s + a.amount, 0))}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {state.salaryAdvances.length} avance(s) / ration(s) enregistrée(s)
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold text-emerald-800">Masse Salariale Nette Estimée</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-900">
            {formatFCFA(payslips.reduce((s, p) => s + p.netToPayFCFA, 0))}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            Après commissions, avances et manquants caisse
          </div>
        </div>
      </div>

      {/* Onglets */}
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('COMMISSIONS')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'COMMISSIONS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          Commissions Vendeurs &amp; Démarcheurs
        </button>
        <button
          type="button"
          onClick={() => setTab('PAYSLIPS')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'PAYSLIPS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Avances &amp; Fiches de Paie ({payslips.length})
        </button>
      </div>

      {tab === 'COMMISSIONS' ? (
        <div className="space-y-5">
          {[
            { title: 'Vendeurs & Caissiers Internes', rows: ledger.sellers },
            { title: "Apporteurs d'Affaires & Démarcheurs Externes", rows: ledger.brokers },
          ].map((section) => (
            <div
              key={section.title}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">{section.title}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Bénéficiaire</th>
                      <th className="px-4 py-3 text-right font-semibold">Ventes</th>
                      <th className="px-4 py-3 text-right font-semibold">CA Généré</th>
                      <th className="px-4 py-3 text-right font-semibold">Commissions Gagnées</th>
                      <th className="px-4 py-3 text-right font-semibold">Déjà Payé</th>
                      <th className="px-4 py-3 text-right font-semibold">Solde à Payer</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {section.rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          Aucune commission enregistrée.
                        </td>
                      </tr>
                    ) : (
                      section.rows.map((r) => (
                        <tr key={r.recipientName} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {r.recipientName}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">{r.salesCount}</td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatFCFA(r.salesRevenueFCFA)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                            {formatFCFA(r.earnedFCFA)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-700">
                            {formatFCFA(r.paidFCFA)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-amber-700">
                            {formatFCFA(r.balanceToPayFCFA)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={r.balanceToPayFCFA <= 0}
                              onClick={() => openPayModal(r)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                            >
                              <Banknote className="h-3.5 w-3.5" />
                              Payer Commission
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {/* Historique des reçus de commission */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Historique des Règlements de Commissions ({state.commissionPayouts.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {state.commissionPayouts.map((cp) => (
                <div
                  key={cp.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-900">{cp.receiptNumber}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="font-semibold text-slate-800">{cp.recipientName}</span>
                    <span className="ml-2 text-slate-500">
                      ({cp.recipientType} · {formatDateTimeFR(cp.date)})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-emerald-700">
                      {formatFCFA(cp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReceiptToPrint(cp)}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Reçu
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Fiche Récapitulative Paie Mensuelle (Salaire + Commissions − Avances − Manquants)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Employé &amp; Poste</th>
                    <th className="px-4 py-3 text-right font-semibold">Salaire de Base</th>
                    <th className="px-4 py-3 text-right font-semibold">+ Commissions Dues</th>
                    <th className="px-4 py-3 text-right font-semibold">− Avances / Rations</th>
                    <th className="px-4 py-3 text-right font-semibold">− Manquants Caisse</th>
                    <th className="px-4 py-3 text-right font-semibold">Net à Payer</th>
                    <th className="px-4 py-3 text-right font-semibold">Fiche</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payslips.map((ps) => (
                    <tr key={ps.user.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{ps.user.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {ROLE_LABELS[ps.user.role]}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatFCFA(ps.baseSalaryFCFA)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700 font-semibold">
                        +{formatFCFA(ps.earnedCommissionsFCFA)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-700">
                        -{formatFCFA(ps.salaryAdvancesFCFA)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-red-700">
                        -{formatFCFA(ps.cashShortagesFCFA)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-slate-900">
                        {formatFCFA(ps.netToPayFCFA)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPayslipUserId(ps.user.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Imprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Journal des Avances sur Salaire ({state.salaryAdvances.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {state.salaryAdvances.map((adv) => (
                <div
                  key={adv.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{adv.userName}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="text-slate-600">{adv.reason}</span>
                    <span className="ml-2 text-slate-400">({formatDateTimeFR(adv.date)})</span>
                  </div>
                  <span className="font-mono font-bold text-amber-700">
                    -{formatFCFA(adv.amount)} ({adv.method})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODALE PAIEMENT COMMISSION */}
      {payingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Payer Commission — {payingTarget.recipientName}
              </h2>
              <button
                type="button"
                onClick={() => setPayingTarget(null)}
                aria-label="Fermer paiement commission"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmPayCommission} className="p-5 space-y-3 text-xs">
              <div>
                <label htmlFor="com-amt" className="block font-semibold text-slate-700 mb-1">
                  Montant à régler (FCFA) *
                </label>
                <input
                  id="com-amt"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="com-method" className="block font-semibold text-slate-700 mb-1">
                    Mode
                  </label>
                  <select
                    id="com-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="ESPECES">Espèces</option>
                    <option value="MOMO">MTN MoMo</option>
                    <option value="OM">Orange Money</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="com-acc" className="block font-semibold text-slate-700 mb-1">
                    Compte débité
                  </label>
                  <select
                    id="com-acc"
                    value={payAccount}
                    onChange={(e) => setPayAccount(e.target.value as TreasuryAccountType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {(Object.keys(TREASURY_ACCOUNT_LABELS) as TreasuryAccountType[]).map((k) => (
                      <option key={k} value={k}>
                        {TREASURY_ACCOUNT_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="com-note" className="block font-semibold text-slate-700 mb-1">
                  Motif / Note
                </label>
                <input
                  id="com-note"
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Règlement commissions période..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Valider &amp; Émettre Reçu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE AVANCE SUR SALAIRE */}
      {advOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="h-4 w-4 text-slate-700" />
                Enregistrer une Avance sur Salaire
              </h2>
              <button
                type="button"
                onClick={() => setAdvOpen(false)}
                aria-label="Fermer avance salaire"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitAdvance} className="p-5 space-y-3 text-xs">
              <div>
                <label htmlFor="adv-emp" className="block font-semibold text-slate-700 mb-1">
                  Employé *
                </label>
                <select
                  id="adv-emp"
                  value={advUserId}
                  onChange={(e) => setAdvUserId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {state.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({ROLE_LABELS[u.role]})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adv-amt" className="block font-semibold text-slate-700 mb-1">
                    Montant (FCFA) *
                  </label>
                  <input
                    id="adv-amt"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={advAmount}
                    onChange={(e) => setAdvAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="adv-mth" className="block font-semibold text-slate-700 mb-1">
                    Mode
                  </label>
                  <select
                    id="adv-mth"
                    value={advMethod}
                    onChange={(e) => setAdvMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="ESPECES">Espèces</option>
                    <option value="MOMO">MTN MoMo</option>
                    <option value="OM">Orange Money</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="adv-rsn" className="block font-semibold text-slate-700 mb-1">
                  Motif *
                </label>
                <input
                  id="adv-rsn"
                  type="text"
                  required
                  value={advReason}
                  onChange={(e) => setAdvReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdvOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white"
                >
                  Enregistrer l&apos;avance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REÇU DE COMMISSION IMPRIMABLE */}
      {receiptToPrint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-bold text-slate-900">
                Reçu de Commission — {receiptToPrint.receiptNumber}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptToPrint(null)}
                  aria-label="Fermer reçu commission"
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="print-area p-6 text-xs space-y-4">
              <div className="text-center border-b border-slate-300 pb-3">
                <div className="text-base font-extrabold">{state.settings.storeName}</div>
                <div className="font-bold text-emerald-700 mt-1">REÇU DE PAIEMENT COMMISSION</div>
                <div className="font-mono font-bold">{receiptToPrint.receiptNumber}</div>
                <div className="text-slate-500">{formatDateTimeFR(receiptToPrint.date)}</div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Bénéficiaire :</span>
                  <strong>{receiptToPrint.recipientName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Catégorie :</span>
                  <strong>{receiptToPrint.recipientType}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Compte débité :</span>
                  <span>{TREASURY_ACCOUNT_LABELS[receiptToPrint.sourceAccount]}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-emerald-700 border-t border-slate-200 pt-2">
                  <span>Montant versé :</span>
                  <span className="font-mono">{formatFCFA(receiptToPrint.amount)}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-8 text-center text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-1.5">Signature Caisse</div>
                <div className="border-t border-slate-400 pt-1.5">Signature Bénéficiaire</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FICHE RÉCAPITULATIVE PAIE IMPRIMABLE */}
      {selectedPayslip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-bold text-slate-900">
                Fiche Récapitulative Paie — {selectedPayslip.user.name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer
                </button>
                <button
                  type="button"
                  onClick={() => setPayslipUserId(null)}
                  aria-label="Fermer fiche paie"
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="print-area p-6 text-xs space-y-4">
              <div className="flex justify-between border-b border-slate-300 pb-3">
                <div>
                  <div className="text-base font-extrabold">{state.settings.storeName}</div>
                  <div className="text-slate-500">{state.settings.address}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold">FICHE RÉCAPITULATIVE PAIE</div>
                  <div className="text-slate-500">{new Date().toISOString().slice(0, 7)}</div>
                </div>
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900">{selectedPayslip.user.name}</div>
                <div className="text-slate-600">{ROLE_LABELS[selectedPayslip.user.role]}</div>
              </div>
              <div className="space-y-2 border-y border-slate-200 py-3 font-mono">
                <div className="flex justify-between">
                  <span>Salaire mensuel de base</span>
                  <span>{formatFCFA(selectedPayslip.baseSalaryFCFA)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>+ Commissions ventes dues</span>
                  <span>+{formatFCFA(selectedPayslip.earnedCommissionsFCFA)}</span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>− Avances sur salaire / Rations</span>
                  <span>-{formatFCFA(selectedPayslip.salaryAdvancesFCFA)}</span>
                </div>
                <div className="flex justify-between text-red-700">
                  <span>− Manquants de caisse non justifiés</span>
                  <span>-{formatFCFA(selectedPayslip.cashShortagesFCFA)}</span>
                </div>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 font-mono">
                <span>NET À PAYER</span>
                <span>{formatFCFA(selectedPayslip.netToPayFCFA)}</span>
              </div>
              <div className="grid grid-cols-2 gap-6 pt-8 text-center text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-1.5">Signature Direction</div>
                <div className="border-t border-slate-400 pt-1.5">Signature Employé (Pour acquit)</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
