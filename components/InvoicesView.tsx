'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Printer,
  MessageCircle,
  Ban,
  ArrowRightLeft,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { Sale } from '@/lib/types';
import {
  buildWhatsAppInvoiceLink,
  formatDateTimeFR,
  formatFCFA,
} from '@/lib/business-logic';
import { ReceiptModal } from './ReceiptModal';
import { ManagerOverrideModal } from './PinModals';

export function InvoicesView({
  onConvertProforma,
}: {
  onConvertProforma: (sale: Sale) => void;
}) {
  const { state, voidSale } = useStore();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'VENTE' | 'CREDIT' | 'ACOMPTE' | 'PROFORMA'>('ALL');
  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const [saleToVoid, setSaleToVoid] = useState<Sale | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.sales.filter((s) => {
      if (filterType !== 'ALL' && s.type !== filterType) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        (s.customerPhone || '').toLowerCase().includes(q) ||
        s.items.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.serialNumbers.some((sn) => sn.toLowerCase().includes(q))
        )
      );
    });
  }, [state.sales, search, filterType]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Factures &amp; Proformas (Devis)
          </h1>
          <p className="text-sm text-slate-500">
            Historique complet, réimpression 80mm / A4, partage WhatsApp et conversion de proformas
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par N° facture, client, téléphone, article ou IMEI..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ['ALL', 'Tout'],
              ['VENTE', 'Comptant'],
              ['CREDIT', 'Crédits'],
              ['ACOMPTE', 'Acomptes'],
              ['PROFORMA', 'Proformas'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterType(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterType === k
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">N° Document</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Client</th>
                <th className="px-4 py-3 font-semibold">Type / Statut</th>
                <th className="px-4 py-3 text-right font-semibold">Total Net</th>
                <th className="px-4 py-3 text-right font-semibold">Payé / Reste</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Aucun document trouvé.
                  </td>
                </tr>
              ) : (
                filtered.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {sale.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {formatDateTimeFR(sale.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{sale.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {sale.items.length} article(s) · Vendeur : {sale.salespersonName}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          sale.status === 'PAYE'
                            ? 'text-emerald-700'
                            : sale.status === 'ANNULE'
                            ? 'text-slate-400 line-through'
                            : sale.status === 'PARTIEL'
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {sale.type} · {sale.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatFCFA(sale.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="text-emerald-700">{formatFCFA(sale.amountPaid)}</div>
                      {sale.balanceDue > 0 && sale.type !== 'PROFORMA' && (
                        <div className="text-[11px] font-semibold text-red-600">
                          Reste {formatFCFA(sale.balanceDue)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewSale(sale)}
                          aria-label={`Imprimer ${sale.invoiceNumber}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Imprimer
                        </button>
                        <a
                          href={buildWhatsAppInvoiceLink(sale, state.settings)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Envoyer ${sale.invoiceNumber} par WhatsApp`}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 inline-flex items-center gap-1"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                        {sale.type === 'PROFORMA' && sale.status === 'PROFORMA' && (
                          <button
                            type="button"
                            onClick={() => onConvertProforma(sale)}
                            className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 inline-flex items-center gap-1"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            Convertir en vente
                          </button>
                        )}
                        {sale.status !== 'ANNULE' && sale.type !== 'PROFORMA' && (
                          <button
                            type="button"
                            onClick={() => setSaleToVoid(sale)}
                            aria-label={`Annuler ${sale.invoiceNumber}`}
                            className="rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Annuler
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptModal
        sale={previewSale}
        settings={state.settings}
        onClose={() => setPreviewSale(null)}
      />

      <ManagerOverrideModal
        open={saleToVoid !== null}
        title="Annulation de facture validée"
        description={
          saleToVoid
            ? `Vous êtes sur le point d'annuler la facture ${saleToVoid.invoiceNumber} (${formatFCFA(
                saleToVoid.grandTotal
              )}). Les articles seront réintégrés en stock et l'action sera tracée dans le Journal d'Audit.`
            : ''
        }
        onCancel={() => setSaleToVoid(null)}
        onApprove={(approver, reason) => {
          if (saleToVoid) {
            voidSale(saleToVoid.id, reason, approver);
          }
          setSaleToVoid(null);
        }}
      />
    </div>
  );
}
