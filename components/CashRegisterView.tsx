'use client';

import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Lock,
  Plus,
  Printer,
  Download,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { CashShift, ExpenseCategory } from '@/lib/types';
import {
  FCFA_DENOMINATIONS,
  calculateBillCounterTotal,
  calculateShiftExpectedTotals,
  downloadCSV,
  formatDateTimeFR,
  formatFCFA,
} from '@/lib/business-logic';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Transport / Moto',
  'Livraison client',
  'Commission démarcheur',
  'ENEO / Électricité',
  'Crédit / Internet',
  'Loyer',
  'Ration / Repas',
  'Autres',
];

export function CashRegisterView() {
  const { state, activeShift, openCashShift, addExpense, closeCashShift } = useStore();

  // Ouverture de caisse
  const [openingFloat, setOpeningFloat] = useState(50000);

  // Dépense de boutique
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Transport / Moto');
  const [expAmount, setExpAmount] = useState(0);
  const [expSource, setExpSource] = useState<'ESPECES' | 'MOMO' | 'OM'>('ESPECES');
  const [expBeneficiary, setExpBeneficiary] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expError, setExpError] = useState('');

  // Clôture aveugle (Rapport Z)
  const [zModalOpen, setZModalOpen] = useState(false);
  const [useCounter, setUseCounter] = useState(true);
  const [denominations, setDenominations] = useState<Record<number, number>>({
    10000: 0,
    5000: 0,
    2000: 0,
    1000: 0,
    500: 0,
    100: 0,
    50: 0,
  });
  const [manualCash, setManualCash] = useState(0);
  const [declaredMomo, setDeclaredMomo] = useState(0);
  const [declaredOm, setDeclaredOm] = useState(0);
  const [closingNote, setClosingNote] = useState('');
  const [zError, setZError] = useState('');
  const [zReportToView, setZReportToView] = useState<CashShift | null>(null);

  const counterTotal = useMemo(
    () => calculateBillCounterTotal(denominations),
    [denominations]
  );

  const effectiveDeclaredCash = useCounter ? counterTotal : manualCash;

  const currentShiftSummary = useMemo(() => {
    if (!activeShift) return null;
    return calculateShiftExpectedTotals(activeShift, state.sales, state.expenses);
  }, [activeShift, state.sales, state.expenses]);

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    openCashShift(openingFloat);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setExpError('');
    if (expAmount <= 0) {
      setExpError('Veuillez saisir un montant supérieur à 0 FCFA.');
      return;
    }
    if (!expBeneficiary.trim() || !expDesc.trim()) {
      setExpError('Le bénéficiaire et la description sont obligatoires.');
      return;
    }
    addExpense({
      category: expCategory,
      amount: expAmount,
      paymentSource: expSource,
      beneficiary: expBeneficiary.trim(),
      description: expDesc.trim(),
    });
    setExpAmount(0);
    setExpBeneficiary('');
    setExpDesc('');
  };

  const handleConfirmZClosing = (e: React.FormEvent) => {
    e.preventDefault();
    setZError('');
    if (!activeShift) return;
    if (!closingNote.trim() || closingNote.trim().length < 4) {
      setZError('Veuillez saisir une note de clôture obligatoire avant verrouillage.');
      return;
    }
    const closed = closeCashShift({
      shiftId: activeShift.id,
      declaredCash: effectiveDeclaredCash,
      declaredMomo,
      declaredOm,
      denominations: useCounter ? denominations : undefined,
      closingNote: closingNote.trim(),
    });
    if (closed) {
      setZModalOpen(false);
      setClosingNote('');
      setZReportToView(closed);
    }
  };

  const handleExportExpensesCSV = () => {
    downloadCSV(
      `dream-telecom-depenses-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Catégorie', 'Bénéficiaire', 'Description', 'Source', 'Montant FCFA', 'Opérateur'],
      state.expenses.map((e) => [
        formatDateTimeFR(e.date),
        e.category,
        e.beneficiary,
        e.description,
        e.paymentSource,
        e.amount,
        e.userName,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Caisse, Dépenses &amp; Clôture Aveugle (Rapport Z)
          </h1>
          <p className="text-sm text-slate-500">
            Ouverture de session, sortie de petite caisse, comptage des billets FCFA et contrôle des écarts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExpensesCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export Dépenses CSV
          </button>
          {activeShift && (
            <button
              type="button"
              onClick={() => {
                setZError('');
                setZModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              <Lock className="h-4 w-4" />
              Clôture Aveugle (Rapport Z)
            </button>
          )}
        </div>
      </div>

      {/* Statut de Session de Caisse */}
      {!activeShift ? (
        <form
          onSubmit={handleOpenShift}
          className="rounded-xl border border-amber-300 bg-amber-50/70 p-6 flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Caisse actuellement fermée
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Saisissez le fond de caisse initial (Espèces en tiroir) pour démarrer la journée commerciale.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div>
              <label htmlFor="open-float" className="block text-xs font-semibold text-slate-700 mb-1">
                Fond de caisse (FCFA)
              </label>
              <input
                id="open-float"
                type="number"
                min={0}
                step={1}
                value={openingFloat}
                onChange={(e) => setOpeningFloat(Math.max(0, Number(e.target.value) || 0))}
                className="w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Ouvrir la Caisse
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="text-xs font-semibold text-emerald-800">
              Session Ouverte · {activeShift.reference}
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Ouverte par <strong>{activeShift.openedByName}</strong> à{' '}
              {formatDateTimeFR(activeShift.openedAt)}
            </div>
            <div className="mt-2 text-xs text-slate-700">
              Fond initial :{' '}
              <strong className="font-mono">{formatFCFA(activeShift.openingFloat)}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Ventes &amp; Recouvrements (Session)</div>
            <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-slate-900">
              {formatFCFA(
                (currentShiftSummary?.cashSalesAndCollections || 0) +
                  (currentShiftSummary?.momoSalesAndCollections || 0) +
                  (currentShiftSummary?.omSalesAndCollections || 0)
              )}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Espèces + MTN MoMo + Orange Money
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Dépenses de Boutique (Session)</div>
            <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-red-700">
              {formatFCFA(
                (currentShiftSummary?.cashExpenses || 0) +
                  (currentShiftSummary?.momoExpenses || 0) +
                  (currentShiftSummary?.omExpenses || 0)
              )}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Sorties enregistrées sur la session
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Contrôle Clôture Aveugle</div>
            <div className="mt-1.5 text-xs text-slate-700 leading-relaxed">
              Les soldes attendus sont masqués jusqu&apos;au comptage physique final lors de la Clôture Z.
            </div>
          </div>
        </div>
      )}

      {/* Formulaire Dépense + Liste Dépenses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAddExpense}
          className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5 text-xs"
        >
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-slate-700" />
            Enregistrer une Dépense
          </h2>
          <div>
            <label htmlFor="exp-cat" className="block font-semibold text-slate-700 mb-1">
              Catégorie
            </label>
            <select
              id="exp-cat"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-amt" className="block font-semibold text-slate-700 mb-1">
                Montant (FCFA) *
              </label>
              <input
                id="exp-amt"
                type="number"
                min={0}
                step={1}
                value={expAmount}
                onChange={(e) => setExpAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                required
              />
            </div>
            <div>
              <label htmlFor="exp-src" className="block font-semibold text-slate-700 mb-1">
                Source de paiement
              </label>
              <select
                id="exp-src"
                value={expSource}
                onChange={(e) => setExpSource(e.target.value as 'ESPECES' | 'MOMO' | 'OM')}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                <option value="ESPECES">Espèces Caisse</option>
                <option value="MOMO">MTN MoMo</option>
                <option value="OM">Orange Money</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="exp-ben" className="block font-semibold text-slate-700 mb-1">
              Bénéficiaire *
            </label>
            <input
              id="exp-ben"
              type="text"
              value={expBeneficiary}
              onChange={(e) => setExpBeneficiary(e.target.value)}
              placeholder="Ex : ENEO, Livreur Moto, Démarcheur..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              required
            />
          </div>
          <div>
            <label htmlFor="exp-desc" className="block font-semibold text-slate-700 mb-1">
              Description / Motif *
            </label>
            <input
              id="exp-desc"
              type="text"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Détail de la dépense..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              required
            />
          </div>
          {expError && (
            <p className="font-semibold text-red-600" role="alert">
              {expError}
            </p>
          )}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Enregistrer la sortie
          </button>
        </form>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-bold text-slate-900">
              Journal des Dépenses de Boutique ({state.expenses.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Catégorie &amp; Motif</th>
                  <th className="px-4 py-3 font-semibold">Bénéficiaire</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 text-right font-semibold">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {formatDateTimeFR(exp.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{exp.category}</div>
                      <div className="text-[11px] text-slate-500">{exp.description}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{exp.beneficiary}</td>
                    <td className="px-4 py-3 font-medium text-slate-600">{exp.paymentSource}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-red-700 whitespace-nowrap">
                      -{formatFCFA(exp.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Historique des Rapports Z */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-bold text-slate-900">
            Historique des Sessions &amp; Rapports Z Clôturés
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {state.shifts.map((sh) => {
            const totalDiff =
              (sh.cashDiscrepancy || 0) + (sh.momoDiscrepancy || 0) + (sh.omDiscrepancy || 0);
            return (
              <div key={sh.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-mono font-bold text-slate-900">
                    {sh.reference} ·{' '}
                    <span className={sh.status === 'OUVERTE' ? 'text-emerald-700' : 'text-slate-600'}>
                      {sh.status === 'OUVERTE' ? 'SESSION EN COURS' : 'CLÔTURÉE (RAPPORT Z)'}
                    </span>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Ouverte par {sh.openedByName} ({formatDateTimeFR(sh.openedAt)})
                    {sh.closedAt ? ` · Clôturée le ${formatDateTimeFR(sh.closedAt)} par ${sh.closedByName}` : ''}
                  </div>
                  {sh.closingNote && (
                    <div className="text-slate-600 mt-0.5">Note : {sh.closingNote}</div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {sh.status === 'CLOTUREE' && (
                    <>
                      <span
                        className={`font-mono font-bold ${
                          totalDiff < 0
                            ? 'text-red-700'
                            : totalDiff > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {totalDiff < 0
                          ? `MANQUANT : ${formatFCFA(totalDiff)}`
                          : totalDiff > 0
                          ? `EXCÉDENT : +${formatFCFA(totalDiff)}`
                          : 'CAISSE ÉQUILIBRÉE (0 FCFA)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setZReportToView(sh)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Voir Rapport Z
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MODALE CLÔTURE AVEUGLE (RAPPORT Z) */}
      {zModalOpen && activeShift && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="z-closing-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="z-closing-title" className="text-base font-bold text-slate-900">
                  Clôture Aveugle de Fin de Journée (Rapport Z)
                </h2>
                <p className="text-xs text-slate-500">
                  Comptez les espèces physiques et relevez vos soldes réels MoMo / OM sans consulter le solde théorique.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZModalOpen(false)}
                aria-label="Fermer clôture aveugle"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmZClosing} className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">1. Comptage Espèces Physiques (FCFA)</span>
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={useCounter}
                    onChange={(e) => setUseCounter(e.target.checked)}
                  />
                  Utiliser le compteur de billets / pièces FCFA
                </label>
              </div>

              {useCounter ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  {FCFA_DENOMINATIONS.map((bill) => (
                    <div key={bill} className="space-y-1">
                      <label htmlFor={`bill-${bill}`} className="block font-mono font-semibold text-slate-700">
                        {formatFCFA(bill).replace(' FCFA', '')} F
                      </label>
                      <input
                        id={`bill-${bill}`}
                        type="number"
                        min={0}
                        value={denominations[bill] || 0}
                        onChange={(e) =>
                          setDenominations((prev) => ({
                            ...prev,
                            [bill]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono font-bold text-slate-900"
                      />
                    </div>
                  ))}
                  <div className="flex flex-col justify-end rounded-md bg-slate-900 p-2 text-white">
                    <span className="text-[10px] text-slate-400">Total Espèces</span>
                    <span className="font-mono font-bold text-sm">{formatFCFA(counterTotal)}</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="z-manual-cash" className="block font-semibold text-slate-700 mb-1">
                    Montant total Espèces comptées (FCFA)
                  </label>
                  <input
                    id="z-manual-cash"
                    type="number"
                    min={0}
                    value={manualCash}
                    onChange={(e) => setManualCash(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-bold"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200 pt-3">
                <div>
                  <label htmlFor="z-momo" className="block font-semibold text-slate-700 mb-1">
                    2. Solde réel MTN Mobile Money (FCFA)
                  </label>
                  <input
                    id="z-momo"
                    type="number"
                    min={0}
                    value={declaredMomo}
                    onChange={(e) => setDeclaredMomo(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="z-om" className="block font-semibold text-slate-700 mb-1">
                    3. Solde réel Orange Money (FCFA)
                  </label>
                  <input
                    id="z-om"
                    type="number"
                    min={0}
                    value={declaredOm}
                    onChange={(e) => setDeclaredOm(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="z-note" className="block font-semibold text-slate-700 mb-1">
                  Note / Observation de clôture obligatoire *
                </label>
                <textarea
                  id="z-note"
                  rows={2}
                  required
                  value={closingNote}
                  onChange={(e) => {
                    setZError('');
                    setClosingNote(e.target.value);
                  }}
                  placeholder="Ex : Journée clôturée sans incident, espèces remises au coffre..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              {zError && (
                <p className="font-semibold text-red-600" role="alert">
                  {zError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setZModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-5 py-2.5 font-bold text-white hover:bg-red-700"
                >
                  Verrouiller Session &amp; Générer Rapport Z
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RAPPORT Z IMPRIMABLE */}
      {zReportToView && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-bold text-slate-900">
                Rapport Z de Clôture — {zReportToView.reference}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer Rapport Z
                </button>
                <button
                  type="button"
                  onClick={() => setZReportToView(null)}
                  aria-label="Fermer Rapport Z"
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="print-area p-6 text-xs space-y-4">
              <div className="flex justify-between border-b border-slate-300 pb-3">
                <div>
                  <div className="text-lg font-extrabold">{state.settings.storeName}</div>
                  <div className="text-slate-600">{state.settings.address}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold">RAPPORT Z — CLÔTURE DE CAISSE</div>
                  <div className="font-mono font-bold">{zReportToView.reference}</div>
                  <div className="text-slate-500">
                    Clôturé le {formatDateTimeFR(zReportToView.closedAt)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-slate-700">
                <div>Ouvert par : <strong>{zReportToView.openedByName}</strong></div>
                <div>Clôturé par : <strong>{zReportToView.closedByName}</strong></div>
                <div>Fond de caisse : <strong className="font-mono">{formatFCFA(zReportToView.openingFloat)}</strong></div>
              </div>

              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-2 text-left">Canal</th>
                    <th className="py-2 text-right">Attendu Système</th>
                    <th className="py-2 text-right">Déclaré Physique</th>
                    <th className="py-2 text-right">Écart</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {[
                    {
                      label: 'Espèces',
                      exp: zReportToView.expectedCash || 0,
                      dec: zReportToView.declaredCash || 0,
                      diff: zReportToView.cashDiscrepancy || 0,
                    },
                    {
                      label: 'MTN Mobile Money',
                      exp: zReportToView.expectedMomo || 0,
                      dec: zReportToView.declaredMomo || 0,
                      diff: zReportToView.momoDiscrepancy || 0,
                    },
                    {
                      label: 'Orange Money',
                      exp: zReportToView.expectedOm || 0,
                      dec: zReportToView.declaredOm || 0,
                      diff: zReportToView.omDiscrepancy || 0,
                    },
                  ].map((r) => (
                    <tr key={r.label}>
                      <td className="py-2 font-sans font-semibold text-slate-900">{r.label}</td>
                      <td className="py-2 text-right">{formatFCFA(r.exp)}</td>
                      <td className="py-2 text-right font-bold">{formatFCFA(r.dec)}</td>
                      <td
                        className={`py-2 text-right font-bold ${
                          r.diff < 0
                            ? 'text-red-700'
                            : r.diff > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {r.diff > 0 ? `+${formatFCFA(r.diff)}` : formatFCFA(r.diff)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {(() => {
                const totalDiff =
                  (zReportToView.cashDiscrepancy || 0) +
                  (zReportToView.momoDiscrepancy || 0) +
                  (zReportToView.omDiscrepancy || 0);
                return (
                  <div
                    className={`rounded-lg border p-3 flex items-center justify-between font-bold ${
                      totalDiff < 0
                        ? 'border-red-300 bg-red-50 text-red-800'
                        : totalDiff > 0
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {totalDiff === 0 ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      {totalDiff < 0
                        ? 'MANQUANT EN CAISSE'
                        : totalDiff > 0
                        ? 'EXCÉDENT EN CAISSE'
                        : 'CAISSE PARFAITEMENT ÉQUILIBRÉE'}
                    </span>
                    <span className="font-mono text-sm">
                      {totalDiff > 0 ? `+${formatFCFA(totalDiff)}` : formatFCFA(totalDiff)}
                    </span>
                  </div>
                );
              })()}

              <div className="text-slate-600">
                <strong>Note de clôture :</strong> {zReportToView.closingNote}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
