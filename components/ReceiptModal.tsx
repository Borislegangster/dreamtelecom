'use client';

import React, { useState } from 'react';
import { Printer, MessageCircle, X, FileText, Receipt } from 'lucide-react';
import type { InstallmentPayment, Sale, StoreSettings } from '@/lib/types';
import {
  buildWhatsAppInvoiceLink,
  formatDateFR,
  formatDateTimeFR,
  formatFCFA,
} from '@/lib/business-logic';

const METHOD_LABELS: Record<string, string> = {
  ESPECES: 'Espèces',
  MOMO: 'MTN Mobile Money',
  OM: 'Orange Money',
  VIREMENT_CARTE: 'Virement / Carte',
};

export function ReceiptModal({
  sale,
  settings,
  installmentReceipt,
  onClose,
}: {
  sale: Sale | null;
  settings: StoreSettings;
  installmentReceipt?: InstallmentPayment | null;
  onClose: () => void;
}) {
  const [template, setTemplate] = useState<'A4' | 'THERMAL'>('A4');

  if (!sale) return null;

  const waUrl = buildWhatsAppInvoiceLink(sale, settings);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="my-auto w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Barre d'actions (masquée à l'impression) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <h2 id="receipt-modal-title" className="text-xs font-bold text-slate-900 whitespace-nowrap">
              {installmentReceipt
                ? `Reçu ${installmentReceipt.receiptNumber}`
                : sale.invoiceNumber}
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 p-0.5">
              <button
                type="button"
                onClick={() => setTemplate('A4')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  template === 'A4'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                A4 / A5
              </button>
              <button
                type="button"
                onClick={() => setTemplate('THERMAL')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  template === 'THERMAL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Receipt className="h-3.5 w-3.5" />
                Ticket 80mm
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              Envoyer par WhatsApp
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              Imprimer
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l'aperçu facture"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Corps imprimable */}
        <div className="max-h-[75vh] overflow-y-auto bg-slate-100 p-6 flex justify-center">
          <div
            className={`print-area bg-white text-slate-900 border border-slate-200 shadow-xs ${
              template === 'THERMAL'
                ? 'print-thermal w-[320px] p-4 font-mono text-xs'
                : 'w-full max-w-[700px] p-8 text-sm'
            }`}
          >
            {/* En-tête DREAM TELECOM */}
            <div
              className={
                template === 'THERMAL'
                  ? 'text-center border-b border-dashed border-slate-400 pb-3 mb-3'
                  : 'flex items-start justify-between border-b border-slate-200 pb-5 mb-5'
              }
            >
              <div>
                <h3
                  className={
                    template === 'THERMAL'
                      ? 'text-base font-extrabold tracking-tight'
                      : 'text-2xl font-extrabold tracking-tight text-slate-900'
                  }
                >
                  {settings.storeName}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{settings.tagline}</p>
                <p className="text-xs text-slate-700 mt-1">{settings.address}</p>
                <p className="text-xs text-slate-700">
                  Tél / WhatsApp : {settings.phone}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  NIU : {settings.niu} · RCCM : {settings.rccm}
                </p>
              </div>
              <div className={template === 'THERMAL' ? 'mt-2' : 'text-right'}>
                <div className="text-xs font-bold text-slate-900">
                  {installmentReceipt
                    ? 'REÇU DE VERSEMENT'
                    : sale.type === 'PROFORMA'
                    ? 'FACTURE PROFORMA / DEVIS'
                    : sale.type === 'ACOMPTE'
                    ? 'REÇU DE RÉSERVATION / ACOMPTE'
                    : sale.type === 'CREDIT'
                    ? 'FACTURE VENTE À CRÉDIT'
                    : 'FACTURE & CERTIFICAT DE GARANTIE'}
                </div>
                <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">
                  {installmentReceipt ? installmentReceipt.receiptNumber : sale.invoiceNumber}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {formatDateTimeFR(installmentReceipt ? installmentReceipt.date : sale.date)}
                </div>
              </div>
            </div>

            {/* Bloc Reçu de Versement si applicable */}
            {installmentReceipt ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 border-b border-slate-200 pb-4 text-xs">
                  <div>
                    <div className="text-slate-500">Client</div>
                    <div className="font-semibold text-slate-900">{sale.customerName}</div>
                    {sale.customerPhone && <div>{sale.customerPhone}</div>}
                  </div>
                  <div className="text-right">
                    <div className="text-slate-500">Facture d&apos;origine</div>
                    <div className="font-mono font-semibold">{sale.invoiceNumber}</div>
                    <div className="text-slate-500">Encaissé par : {installmentReceipt.recordedBy}</div>
                  </div>
                </div>

                <div className="space-y-2 border-b border-slate-200 pb-4">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Ancien solde restant</span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatFCFA(installmentReceipt.previousBalance)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold text-base">
                    <span>Montant versé ce jour ({METHOD_LABELS[installmentReceipt.method]})</span>
                    <span className="font-mono tabular-nums">
                      {formatFCFA(installmentReceipt.amount)}
                    </span>
                  </div>
                  {installmentReceipt.txRef && (
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Référence transaction</span>
                      <span className="font-mono">{installmentReceipt.txRef}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold pt-2 border-t border-slate-100">
                    <span>Nouveau solde restant</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatFCFA(installmentReceipt.newBalance)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Infos client & caissier */}
                <div
                  className={
                    template === 'THERMAL'
                      ? 'space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5 text-[11px]'
                      : 'grid grid-cols-2 gap-4 border-b border-slate-200 pb-4 mb-4 text-xs'
                  }
                >
                  <div>
                    <div className="text-slate-500">Client</div>
                    <div className="font-semibold text-slate-900">{sale.customerName}</div>
                    {sale.customerPhone && (
                      <div className="text-slate-600">{sale.customerPhone}</div>
                    )}
                    {(sale.customerNiu || sale.customerRccm) && (
                      <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                        {sale.customerNiu ? `NIU : ${sale.customerNiu}` : ''}
                        {sale.customerNiu && sale.customerRccm ? ' · ' : ''}
                        {sale.customerRccm ? `RCCM : ${sale.customerRccm}` : ''}
                      </div>
                    )}
                  </div>
                  <div className={template === 'THERMAL' ? '' : 'text-right'}>
                    <div>
                      <span className="text-slate-500">Caissier : </span>
                      <span className="font-medium">{sale.cashierName}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Vendeur : </span>
                      <span className="font-medium">{sale.salespersonName}</span>
                    </div>
                    {sale.dueDate && sale.balanceDue > 0 && (
                      <div className="text-red-700 font-medium">
                        Échéance : {formatDateFR(sale.dueDate)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Tableau des articles */}
                <table className="w-full border-collapse mb-4">
                  <thead>
                    <tr className="border-b border-slate-300 text-left text-[11px] font-semibold text-slate-600">
                      <th className="py-1.5 pr-2">Désignation / S/N &amp; Garantie</th>
                      <th className="py-1.5 px-1 text-right">Qté</th>
                      {template === 'A4' && <th className="py-1.5 px-2 text-right">P.U.</th>}
                      <th className="py-1.5 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {sale.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 pr-2 align-top">
                          <div className="font-semibold text-slate-900">{item.productName}</div>
                          {item.serialNumbers.length > 0 && (
                            <div className="font-mono text-[11px] text-slate-700 mt-0.5">
                              S/N / IMEI : {item.serialNumbers.join(', ')}
                            </div>
                          )}
                          {item.warrantyExpiry ? (
                            <div className="text-[11px] text-emerald-700 font-medium">
                              Garantie {item.warrantyMonths} mois · Expire le{' '}
                              {formatDateFR(item.warrantyExpiry)}
                            </div>
                          ) : item.warrantyMonths > 0 ? (
                            <div className="text-[11px] text-slate-500">
                              Garantie prévue : {item.warrantyMonths} mois
                            </div>
                          ) : null}
                        </td>
                        <td className="py-2 px-1 text-right align-top font-mono tabular-nums">
                          {item.quantity}
                        </td>
                        {template === 'A4' && (
                          <td className="py-2 px-2 text-right align-top font-mono tabular-nums whitespace-nowrap">
                            {formatFCFA(item.unitPrice)}
                          </td>
                        )}
                        <td className="py-2 pl-2 text-right align-top font-mono tabular-nums font-semibold whitespace-nowrap">
                          {formatFCFA(item.unitPrice * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Totaux & Règlements */}
                <div className="border-t border-slate-300 pt-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">Sous-total articles</span>
                    <span className="font-mono tabular-nums">{formatFCFA(sale.subtotal)}</span>
                  </div>
                  {(sale.deliveryFeeBilledFCFA ?? 0) > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Frais de livraison</span>
                      <span className="font-mono tabular-nums">
                        +{formatFCFA(sale.deliveryFeeBilledFCFA || 0)}
                      </span>
                    </div>
                  )}
                  {(sale.installationFeeBilledFCFA ?? 0) > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Frais d&apos;installation</span>
                      <span className="font-mono tabular-nums">
                        +{formatFCFA(sale.installationFeeBilledFCFA || 0)}
                      </span>
                    </div>
                  )}
                  {sale.globalDiscount > 0 && (
                    <div className="flex justify-between text-xs text-amber-700">
                      <span>Remise commerciale</span>
                      <span className="font-mono tabular-nums">
                        -{formatFCFA(sale.globalDiscount)}
                      </span>
                    </div>
                  )}
                  {(sale.promoDiscountFCFA ?? 0) > 0 && (
                    <div className="flex justify-between text-xs text-amber-700">
                      <span>
                        Code Promo {sale.promoCodeUsed ? `(${sale.promoCodeUsed})` : ''}
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatFCFA(sale.promoDiscountFCFA || 0)}
                      </span>
                    </div>
                  )}
                  {(sale.loyaltyDiscountFCFA ?? 0) > 0 && (
                    <div className="flex justify-between text-xs text-emerald-700">
                      <span>
                        Remise Fidélité ({sale.loyaltyPointsRedeemed || 0} pts)
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatFCFA(sale.loyaltyDiscountFCFA || 0)}
                      </span>
                    </div>
                  )}

                  {sale.vatEnabled && (
                    <div className="border-t border-dashed border-slate-300 pt-1.5 mt-1.5 space-y-1">
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span>Total Hors Taxes (HT)</span>
                        <span className="font-mono tabular-nums">
                          {formatFCFA(sale.totalHT ?? sale.subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span>TVA ({sale.vatRate ?? 19.25}%)</span>
                        <span className="font-mono tabular-nums">
                          {formatFCFA(sale.vatAmount ?? 0)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs font-bold text-slate-900">
                        <span>Total Toutes Taxes Comprises (TTC)</span>
                        <span className="font-mono tabular-nums">
                          {formatFCFA(
                            (sale.totalHT ?? sale.subtotal) + (sale.vatAmount ?? 0)
                          )}
                        </span>
                      </div>
                    </div>
                  )}

                  {(sale.tradeInDeductionFCFA ?? 0) > 0 && (
                    <div className="flex justify-between text-xs font-semibold text-emerald-800 pt-1">
                      <span>
                        Déduction Reprise / Troc
                        {sale.tradeInLabel ? ` (${sale.tradeInLabel})` : ''}
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatFCFA(sale.tradeInDeductionFCFA || 0)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                    <span>TOTAL NET À PAYER</span>
                    <span className="font-mono tabular-nums">{formatFCFA(sale.grandTotal)}</span>
                  </div>

                  {sale.payments.length > 0 && (
                    <div className="pt-2 mt-2 border-t border-dashed border-slate-300 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-600">
                        Détail des règlements :
                      </div>
                      {sale.payments.map((p) => (
                        <div key={p.id} className="flex justify-between text-xs">
                          <span>
                            {METHOD_LABELS[p.method] || p.method}
                            {p.txRef ? ` (Réf: ${p.txRef})` : ''}
                          </span>
                          <span className="font-mono tabular-nums">{formatFCFA(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {sale.type !== 'PROFORMA' && (
                    <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                      <div className="flex justify-between font-semibold text-emerald-700">
                        <span>Total encaissé</span>
                        <span className="font-mono tabular-nums">{formatFCFA(sale.amountPaid)}</span>
                      </div>
                      {sale.balanceDue > 0 && (
                        <div className="flex justify-between font-bold text-red-700">
                          <span>Reste à payer</span>
                          <span className="font-mono tabular-nums">{formatFCFA(sale.balanceDue)}</span>
                        </div>
                      )}
                      {(sale.loyaltyPointsEarned ?? 0) > 0 && (
                        <div className="flex justify-between text-[11px] font-medium text-emerald-700 pt-1">
                          <span>Points fidélité crédités sur cette facture</span>
                          <span className="font-mono font-bold">
                            +{sale.loyaltyPointsEarned} pts
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Mention légale obligatoire */}
            <div className="mt-6 border-t border-slate-200 pt-3 text-[11px] text-slate-600 leading-relaxed text-center">
              <p>{settings.receiptFooter}</p>
              <p className="mt-2 font-semibold text-slate-800">
                Merci pour votre confiance — {settings.storeName} (Douala)
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
