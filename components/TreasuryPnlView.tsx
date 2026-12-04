'use client';

import React, { useMemo, useState } from 'react';
import {
  Landmark,
  ArrowRightLeft,
  Printer,
  Lock,
  TrendingUp,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { TreasuryAccountType } from '@/lib/types';
import {
  canSeeNetProfit,
  formatDateTimeFR,
  formatFCFA,
} from '@/lib/business-logic';
import {
  TREASURY_ACCOUNT_LABELS,
  calculateMonthlyPnL,
  calculateTreasuryBalances,
} from '@/lib/enterprise-logic';
import { ManagerOverrideModal } from './PinModals';

const ACCOUNTS: TreasuryAccountType[] = [
  'CAISSE_BOUTIQUE',
  'COFFRE_FORT',
  'MOMO_MARCHAND',
  'OM_MARCHAND',
  'BANQUE',
];

export function TreasuryPnlView() {
  const { state, currentUser, effectiveBranchId, recordTreasuryTransfer } = useStore();
  const [tab, setTab] = useState<'TREASURY' | 'PNL'>('TREASURY');

  // Transfert / Versement au Coffre (protégé par PIN Gérant/Patron)
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [fromAccount, setFromAccount] = useState<TreasuryAccountType>('CAISSE_BOUTIQUE');
  const [toAccount, setToAccount] = useState<TreasuryAccountType>('COFFRE_FORT');
  const [transferAmount, setTransferAmount] = useState(100000);
  const [transferReason, setTransferReason] = useState('Versement au coffre-fort mi-journée');
  const [pendingApproval, setPendingApproval] = useState(false);

  // Filtre Mois pour Compte de Résultat
  const [monthFilter, setMonthFilter] = useState<string>('ALL');

  const balances = useMemo(
    () => calculateTreasuryBalances(state, effectiveBranchId),
    [state, effectiveBranchId]
  );

  const totalLiquidity = useMemo(
    () => ACCOUNTS.reduce((sum, acc) => sum + balances[acc], 0),
    [balances]
  );

  const pnl = useMemo(
    () => calculateMonthlyPnL(state, monthFilter, effectiveBranchId),
    [state, monthFilter, effectiveBranchId]
  );

  const allowProfitView = canSeeNetProfit(currentUser.role);

  const handleRequestTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (transferAmount <= 0 || fromAccount === toAccount) return;
    setPendingApproval(true);
  };

  const handleManagerApproved = (approverName: string) => {
    recordTreasuryTransfer({
      type:
        fromAccount === 'CAISSE_BOUTIQUE' && toAccount === 'COFFRE_FORT'
          ? 'VERSEMENT_COFFRE'
          : 'TRANSFERT_COMPTE',
      fromAccount,
      toAccount,
      amount: transferAmount,
      reason: transferReason.trim() || 'Transfert de trésorerie',
      approvedBy: approverName,
    });
    setPendingApproval(false);
    setTransferModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Trésorerie, Coffre-Fort &amp; Compte de Résultat (P&amp;L)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Soldes temps réel des 5 comptes financiers, versements sécurisés au coffre et compte de résultat mensuel imprimable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTransferModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <ArrowRightLeft className="h-4 w-4" />
            Versement au Coffre / Transfert
          </button>
          {tab === 'PNL' && allowProfitView && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Imprimer Compte de Résultat
            </button>
          )}
        </div>
      </div>

      {/* Onglets */}
      <div className="no-print flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('TREASURY')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'TREASURY' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Landmark className="h-3.5 w-3.5" />
          Trésorerie &amp; Coffre-Fort (5 Comptes)
        </button>
        <button
          type="button"
          onClick={() => setTab('PNL')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'PNL' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          Compte de Résultat Simplifié (P&amp;L)
        </button>
      </div>

      {tab === 'TREASURY' ? (
        <div className="space-y-5">
          {/* Solde Consolidé + 5 Comptes */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-400">
                Trésorerie Totale Disponible (Tous Comptes Confondus)
              </div>
              <div className="mt-1 font-mono text-3xl font-extrabold tabular-nums">
                {formatFCFA(totalLiquidity)}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
              <ShieldCheck className="h-5 w-5" />
              Double validation PIN Gérant/Patron active sur les mouvements coffre
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ACCOUNTS.map((acc) => (
              <div
                key={acc}
                className={`rounded-xl border p-4 ${
                  acc === 'COFFRE_FORT'
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="text-xs font-semibold text-slate-600">
                  {TREASURY_ACCOUNT_LABELS[acc]}
                </div>
                <div className="mt-2 font-mono text-lg font-extrabold tabular-nums text-slate-900">
                  {formatFCFA(balances[acc])}
                </div>
              </div>
            ))}
          </div>

          {/* Journal des Mouvements de Trésorerie */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Journal des Versements au Coffre &amp; Transferts ({state.treasuryTransactions.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Réf. &amp; Date</th>
                    <th className="px-4 py-3 font-semibold">Mouvement</th>
                    <th className="px-4 py-3 font-semibold">Motif</th>
                    <th className="px-4 py-3 font-semibold">Validé par</th>
                    <th className="px-4 py-3 text-right font-semibold">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.treasuryTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{tx.reference}</div>
                        <div className="text-[11px] text-slate-500">{formatDateTimeFR(tx.date)}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {tx.fromAccount ? TREASURY_ACCOUNT_LABELS[tx.fromAccount] : 'Apport'} →{' '}
                        {tx.toAccount ? TREASURY_ACCOUNT_LABELS[tx.toAccount] : 'Sortie'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{tx.reason}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {tx.approvedBy || tx.recordedBy}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatFCFA(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : !allowProfitView ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <Lock className="h-8 w-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            Accès réservé à la Direction (Administrateur / Patron)
          </h2>
          <p className="text-xs text-slate-500">
            Le Compte de Résultat (Coût d&apos;achat, Marge brute et Résultat net) est masqué pour votre rôle.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="no-print flex items-center gap-3">
            <label htmlFor="pnl-month" className="text-xs font-semibold text-slate-700">
              Période comptable :
            </label>
            <select
              id="pnl-month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">Cumul global (Toutes les périodes)</option>
              <option value={new Date().toISOString().slice(0, 7)}>
                Mois en cours ({new Date().toISOString().slice(0, 7)})
              </option>
            </select>
          </div>

          {/* COMPTE DE RÉSULTAT SIMPLIFIÉ IMPRIMABLE */}
          <div className="print-area rounded-xl border border-slate-200 bg-white p-7 space-y-5 text-xs max-w-3xl">
            <div className="flex justify-between border-b border-slate-300 pb-4">
              <div>
                <div className="text-xl font-extrabold text-slate-900">
                  {state.settings.storeName}
                </div>
                <div className="text-slate-600">{state.settings.address}</div>
                <div className="text-slate-500">
                  NIU : {state.settings.niu} · RCCM : {state.settings.rccm}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-slate-900">
                  COMPTE DE RÉSULTAT SIMPLIFIÉ
                </div>
                <div className="font-mono text-slate-600 mt-0.5">
                  Période : {monthFilter === 'ALL' ? 'Cumul Complet' : monthFilter}
                </div>
                <div className="text-slate-500">Devise : Franc CFA (XAF)</div>
              </div>
            </div>

            <div className="space-y-2.5 font-mono">
              <div className="flex justify-between text-sm font-bold text-slate-900">
                <span>1. Chiffre d&apos;Affaires Total (Ventes Validées)</span>
                <span>{formatFCFA(pnl.revenueFCFA)}</span>
              </div>
              {pnl.vatCollectedFCFA > 0 && (
                <div className="flex justify-between text-slate-500 pl-4">
                  <span>dont TVA Cameroun collectée (19,25%)</span>
                  <span>{formatFCFA(pnl.vatCollectedFCFA)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-700">
                <span>2. Coût d&apos;Achat des Marchandises Vendues (CAMV / COGS)</span>
                <span>-{formatFCFA(pnl.cogsFCFA)}</span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-100 px-3 py-2 text-sm font-extrabold text-slate-900">
                <span>MARGE BRUTE COMMERCIALE ({pnl.grossMarginPct}%)</span>
                <span>{formatFCFA(pnl.grossMarginFCFA)}</span>
              </div>

              <div className="pt-2 space-y-1.5">
                <div className="font-sans font-bold text-slate-800">
                  3. Charges d&apos;Exploitation par Catégorie
                </div>
                {Object.entries(pnl.expensesByCategory).length === 0 ? (
                  <div className="pl-4 text-slate-400">Aucune charge sur cette période.</div>
                ) : (
                  Object.entries(pnl.expensesByCategory).map(([cat, amt]) => (
                    <div key={cat} className="flex justify-between pl-4 text-slate-700">
                      <span className="font-sans">{cat}</span>
                      <span>-{formatFCFA(amt)}</span>
                    </div>
                  ))
                )}
                <div className="flex justify-between font-bold text-slate-800 border-t border-slate-200 pt-1.5">
                  <span>Total Charges d&apos;Exploitation</span>
                  <span>-{formatFCFA(pnl.totalOperatingExpensesFCFA)}</span>
                </div>
              </div>

              <div className="flex justify-between text-slate-700 pt-1">
                <span>4. Commissions Vendeurs &amp; Démarcheurs</span>
                <span>-{formatFCFA(pnl.commissionsTotalFCFA)}</span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span>5. Pertes d&apos;Inventaire &amp; Casse / Aviries</span>
                <span>-{formatFCFA(pnl.inventoryLossesFCFA)}</span>
              </div>

              <div
                className={`mt-4 flex justify-between rounded-xl px-4 py-3 text-base font-extrabold ${
                  pnl.netOperatingProfitFCFA >= 0
                    ? 'bg-emerald-600 text-white'
                    : 'bg-red-600 text-white'
                }`}
              >
                <span>RÉSULTAT NET RÉEL D&apos;EXPLOITATION</span>
                <span>{formatFCFA(pnl.netOperatingProfitFCFA)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE VERSEMENT AU COFFRE / TRANSFERT */}
      {transferModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Versement au Coffre / Transfert de Compte
              </h2>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                aria-label="Fermer transfert trésorerie"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRequestTransfer} className="p-5 space-y-3.5 text-xs">
              <div>
                <label htmlFor="tr-src-acc" className="block font-semibold text-slate-700 mb-1">
                  Compte Source (Débité)
                </label>
                <select
                  id="tr-src-acc"
                  value={fromAccount}
                  onChange={(e) => setFromAccount(e.target.value as TreasuryAccountType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {ACCOUNTS.map((a) => (
                    <option key={a} value={a}>
                      {TREASURY_ACCOUNT_LABELS[a]} ({formatFCFA(balances[a])})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tr-dst-acc" className="block font-semibold text-slate-700 mb-1">
                  Compte Destination (Crédité)
                </label>
                <select
                  id="tr-dst-acc"
                  value={toAccount}
                  onChange={(e) => setToAccount(e.target.value as TreasuryAccountType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {ACCOUNTS.map((a) => (
                    <option key={a} value={a}>
                      {TREASURY_ACCOUNT_LABELS[a]} ({formatFCFA(balances[a])})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tr-amt" className="block font-semibold text-slate-700 mb-1">
                  Montant à transférer (FCFA) *
                </label>
                <input
                  id="tr-amt"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base font-bold"
                />
              </div>
              <div>
                <label htmlFor="tr-rsn" className="block font-semibold text-slate-700 mb-1">
                  Motif *
                </label>
                <input
                  id="tr-rsn"
                  type="text"
                  required
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
                Validation anti-fraude : la saisie d&apos;un code PIN Gérant/Patron est requise pour exécuter ce mouvement.
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Valider avec PIN Gérant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ManagerOverrideModal
        open={pendingApproval}
        title="Validation PIN — Mouvement Coffre / Trésorerie"
        description={`Autoriser le transfert de ${formatFCFA(transferAmount)} de ${TREASURY_ACCOUNT_LABELS[fromAccount]} vers ${TREASURY_ACCOUNT_LABELS[toAccount]}.`}
        onCancel={() => setPendingApproval(false)}
        onApprove={(approverName) => handleManagerApproved(approverName)}
      />
    </div>
  );
}
