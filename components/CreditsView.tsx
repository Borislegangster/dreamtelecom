'use client';

import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  Wallet,
  AlertTriangle,
  Download,
  X,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { InstallmentPayment, PaymentMethod, Sale } from '@/lib/types';
import {
  buildWhatsAppCreditReminderLink,
  downloadCSV,
  formatDateFR,
  formatFCFA,
  isSaleOverdue,
} from '@/lib/business-logic';
import { ReceiptModal } from './ReceiptModal';

export function CreditsView() {
  const { state, recordInstallment } = useStore();
  const [filterMode, setFilterMode] = useState<'ALL' | 'CREDIT' | 'ACOMPTE' | 'OVERDUE'>('ALL');
  const [payingSale, setPayingSale] = useState<Sale | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('ESPECES');
  const [payTxRef, setPayTxRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  const [receiptContext, setReceiptContext] = useState<{
    sale: Sale;
    installment: InstallmentPayment;
  } | null>(null);

  const openAccounts = useMemo(() => {
    return state.sales.filter(
      (s) =>
        s.status !== 'PROFORMA' &&
        s.status !== 'ANNULE' &&
        (s.balanceDue > 0 || s.type === 'CREDIT' || s.type === 'ACOMPTE')
    );
  }, [state.sales]);

  const activeBalances = useMemo(
    () => openAccounts.filter((s) => s.balanceDue > 0),
    [openAccounts]
  );

  const totalReceivables = useMemo(
    () => activeBalances.reduce((s, x) => s + x.balanceDue, 0),
    [activeBalances]
  );

  const totalCredits = useMemo(
    () =>
      activeBalances
        .filter((s) => s.type === 'CREDIT')
        .reduce((s, x) => s + x.balanceDue, 0),
    [activeBalances]
  );

  const totalLayaways = useMemo(
    () =>
      activeBalances
        .filter((s) => s.type === 'ACOMPTE')
        .reduce((s, x) => s + x.balanceDue, 0),
    [activeBalances]
  );

  const overdueList = useMemo(
    () => activeBalances.filter((s) => isSaleOverdue(s)),
    [activeBalances]
  );

  const filtered = useMemo(() => {
    return openAccounts.filter((s) => {
      if (filterMode === 'CREDIT') return s.type === 'CREDIT';
      if (filterMode === 'ACOMPTE') return s.type === 'ACOMPTE';
      if (filterMode === 'OVERDUE') return isSaleOverdue(s);
      return true;
    });
  }, [openAccounts, filterMode]);

  const handleOpenPayModal = (sale: Sale) => {
    setPayingSale(sale);
    setPayAmount(sale.balanceDue);
    setPayMethod('ESPECES');
    setPayTxRef('');
    setPayNote('');
    setPayError('');
  };

  const handleSubmitInstallment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingSale) return;
    if (payAmount <= 0 || payAmount > payingSale.balanceDue) {
      setPayError(
        `Le versement doit être compris entre 1 FCFA et ${formatFCFA(payingSale.balanceDue)}.`
      );
      return;
    }
    const inst = recordInstallment({
      saleId: payingSale.id,
      amount: payAmount,
      method: payMethod,
      txRef: payTxRef,
      note: payNote,
    });
    if (inst) {
      const updatedSale: Sale = {
        ...payingSale,
        amountPaid: payingSale.amountPaid + inst.amount,
        balanceDue: inst.newBalance,
      };
      setPayingSale(null);
      setReceiptContext({ sale: updatedSale, installment: inst });
    }
  };

  const handleExportCreditsCSV = () => {
    downloadCSV(
      `dream-telecom-creances-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Facture', 'Type', 'Client', 'Téléphone', 'Total FCFA', 'Payé FCFA', 'Reste FCFA', 'Échéance', 'En Retard'],
      activeBalances.map((s) => [
        s.invoiceNumber,
        s.type,
        s.customerName,
        s.customerPhone || '',
        s.grandTotal,
        s.amountPaid,
        s.balanceDue,
        formatDateFR(s.dueDate),
        isSaleOverdue(s) ? 'OUI' : 'NON',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Crédits, Acomptes &amp; Réservations
          </h1>
          <p className="text-sm text-slate-500">
            Suivi des créances clients, versements échelonnés, déblocage des réservations et relances WhatsApp
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCreditsCSV}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Exporter Créances CSV
        </button>
      </div>

      {/* KPIs Créances */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Créances Ouvertes</div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-red-700">
            {formatFCFA(totalReceivables)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {activeBalances.length} dossier(s) non soldé(s)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Ventes à Crédit (Livrées)</div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900">
            {formatFCFA(totalCredits)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Marchandise déjà emportée</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Réservations / Acomptes</div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-amber-700">
            {formatFCFA(totalLayaways)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Articles bloqués en boutique</div>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
          <div className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" />
            Échéances Dépassées
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-red-700">
            {overdueList.length} compte(s)
          </div>
          <div className="mt-1 text-xs text-red-700 font-mono">
            {formatFCFA(overdueList.reduce((s, x) => s + x.balanceDue, 0))} en retard
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 w-fit">
        {(
          [
            ['ALL', 'Tous les dossiers'],
            ['OVERDUE', `En retard (${overdueList.length})`],
            ['CREDIT', 'Ventes à Crédit'],
            ['ACOMPTE', 'Réservations / Acomptes'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilterMode(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filterMode === key
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Table des comptes */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Facture &amp; Mode</th>
                <th className="px-4 py-3 font-semibold">Client &amp; Articles</th>
                <th className="px-4 py-3 font-semibold">Échéance</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Versé</th>
                <th className="px-4 py-3 text-right font-semibold">Reste à payer</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Aucun crédit ou acompte dans cette vue.
                  </td>
                </tr>
              ) : (
                filtered.map((sale) => {
                  const overdue = isSaleOverdue(sale);
                  const settled = sale.balanceDue === 0;
                  return (
                    <tr
                      key={sale.id}
                      className={overdue ? 'bg-red-50/60 hover:bg-red-50' : 'hover:bg-slate-50'}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {sale.invoiceNumber}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {sale.type === 'ACOMPTE'
                            ? sale.delivered
                              ? 'Réservation · Livrée'
                              : 'Réservation · Article bloqué'
                            : 'Crédit · Livré'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{sale.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {sale.customerPhone || 'Sans téléphone'} ·{' '}
                          {sale.items.map((i) => i.productName).join(', ')}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {settled ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Soldé
                          </span>
                        ) : overdue ? (
                          <span className="inline-flex items-center gap-1 font-bold text-red-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            EN RETARD · {formatDateFR(sale.dueDate)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <Clock className="h-3.5 w-3.5 text-amber-600" />
                            {formatDateFR(sale.dueDate)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatFCFA(sale.grandTotal)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                        {formatFCFA(sale.amountPaid)}
                        {sale.installments.length > 0 && (
                          <div className="text-[10px] font-sans text-slate-500">
                            ({sale.installments.length} versement(s))
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        <span className={settled ? 'text-emerald-700' : 'text-red-700'}>
                          {formatFCFA(sale.balanceDue)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!settled && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(sale)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                <Wallet className="h-3.5 w-3.5" />
                                Encaisser versement
                              </button>
                              <a
                                href={buildWhatsAppCreditReminderLink(sale, state.settings)}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Relance WhatsApp pour ${sale.customerName}`}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                Relance WhatsApp
                              </a>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modale Enregistrement Versement */}
      {payingSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="installment-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="installment-modal-title" className="text-base font-bold text-slate-900">
                  Enregistrer un Versement
                </h2>
                <p className="text-xs text-slate-500">
                  {payingSale.invoiceNumber} · {payingSale.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingSale(null)}
                aria-label="Fermer fenêtre versement"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitInstallment} className="p-5 space-y-4">
              <div className="flex justify-between rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
                <span className="text-slate-600">Solde restant dû :</span>
                <span className="font-mono font-bold text-red-700">
                  {formatFCFA(payingSale.balanceDue)}
                </span>
              </div>

              <div>
                <label htmlFor="inst-amount" className="block text-xs font-semibold text-slate-700 mb-1">
                  Montant versé aujourd&apos;hui (FCFA) *
                </label>
                <input
                  id="inst-amount"
                  type="number"
                  min={1}
                  max={payingSale.balanceDue}
                  step={1}
                  value={payAmount}
                  onChange={(e) => {
                    setPayError('');
                    setPayAmount(Math.max(0, Number(e.target.value) || 0));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base font-bold text-slate-900"
                  required
                />
                <div className="mt-1 text-xs text-slate-500">
                  Nouveau solde après versement :{' '}
                  <strong className="font-mono text-slate-900">
                    {formatFCFA(Math.max(0, payingSale.balanceDue - payAmount))}
                  </strong>
                  {payingSale.type === 'ACOMPTE' && payingSale.balanceDue - payAmount === 0 && (
                    <span className="text-emerald-700 font-semibold">
                      {' '}
                      (Réservation soldée — article libéré pour remise client !)
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inst-method" className="block text-xs font-semibold text-slate-700 mb-1">
                    Mode de paiement
                  </label>
                  <select
                    id="inst-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="ESPECES">Espèces</option>
                    <option value="MOMO">MTN Mobile Money</option>
                    <option value="OM">Orange Money</option>
                    <option value="VIREMENT_CARTE">Virement / Carte</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="inst-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                    Référence MoMo / OM
                  </label>
                  <input
                    id="inst-ref"
                    type="text"
                    value={payTxRef}
                    onChange={(e) => setPayTxRef(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inst-note" className="block text-xs font-semibold text-slate-700 mb-1">
                  Note (optionnel)
                </label>
                <input
                  id="inst-note"
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ex : 2e tranche versée par son épouse"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {payError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {payError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingSale(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Valider &amp; Générer Reçu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reçu de Versement imprimable */}
      <ReceiptModal
        sale={receiptContext?.sale ?? null}
        installmentReceipt={receiptContext?.installment ?? null}
        settings={state.settings}
        onClose={() => setReceiptContext(null)}
      />
    </div>
  );
}
