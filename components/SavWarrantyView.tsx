'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  ShieldCheck,
  ShieldX,
  Wrench,
  Printer,
  Plus,
  X,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { SavStatus, SavTicket } from '@/lib/types';
import {
  checkWarrantyStatus,
  formatDateFR,
  formatDateTimeFR,
  formatFCFA,
} from '@/lib/business-logic';

const SAV_STATUSES: SavStatus[] = [
  'Reçu',
  'En diagnostic',
  'En réparation',
  'Prêt pour retrait',
  'Livré au client',
];

export function SavWarrantyView() {
  const { state, createSavTicket, updateSavTicket } = useStore();
  const [query, setQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<SavTicket | null>(null);
  const [printTicket, setPrintTicket] = useState<SavTicket | null>(null);

  // Formulaire création ticket SAV
  const [createOpen, setCreateOpen] = useState(false);
  const [ticketSerial, setTicketSerial] = useState('');
  const [ticketProductId, setTicketProductId] = useState('');
  const [ticketProductName, setTicketProductName] = useState('');
  const [ticketSaleId, setTicketSaleId] = useState<string | undefined>(undefined);
  const [ticketInvoiceNumber, setTicketInvoiceNumber] = useState<string | undefined>(undefined);
  const [ticketCustomerId, setTicketCustomerId] = useState<string | undefined>(undefined);
  const [ticketCustomerName, setTicketCustomerName] = useState('');
  const [ticketCustomerPhone, setTicketCustomerPhone] = useState('');
  const [reportedIssue, setReportedIssue] = useState('');
  const [physicalCondition, setPhysicalCondition] = useState('Bon état général, sans fissure');
  const [accessoriesLeft, setAccessoriesLeft] = useState('Carton, câble / chargeur');

  // Gestion résolution SAV (Échange / Avoir)
  const [techNotes, setTechNotes] = useState('');
  const [resolutionType, setResolutionType] = useState<'REPARATION' | 'ECHANGE' | 'AVOIR'>('REPARATION');
  const [replacementSerial, setReplacementSerial] = useState('');
  const [creditNoteAmount, setCreditNoteAmount] = useState(0);

  // Vérification instantanée de garantie par S/N, IMEI ou N° Facture
  const warrantyLookup = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (q.length < 3) return null;

    const unit = state.serialUnits.find(
      (u) => u.serialNumber.toUpperCase() === q || u.serialNumber.toUpperCase().includes(q)
    );
    if (unit && (unit.saleId || unit.soldAt)) {
      const prod = state.products.find((p) => p.id === unit.productId);
      const sale = state.sales.find((s) => s.id === unit.saleId);
      const status = checkWarrantyStatus(unit.warrantyExpiry);
      return {
        serialNumber: unit.serialNumber,
        productId: unit.productId,
        productName: prod?.name || 'Produit',
        customerName: unit.customerName || sale?.customerName || 'Client',
        customerPhone: sale?.customerPhone || '',
        customerId: unit.customerId || sale?.customerId,
        saleId: sale?.id,
        invoiceNumber: unit.invoiceNumber || sale?.invoiceNumber,
        soldAt: unit.soldAt || sale?.date,
        warrantyExpiry: unit.warrantyExpiry,
        unitPrice:
          sale?.items.find((i) => i.productId === unit.productId)?.unitPrice ||
          prod?.standardPrice ||
          0,
        status,
      };
    }

    const saleByInv = state.sales.find(
      (s) => s.invoiceNumber.toUpperCase().includes(q) && s.type !== 'PROFORMA'
    );
    if (saleByInv) {
      const firstItem = saleByInv.items[0];
      if (!firstItem) return null;
      const status = checkWarrantyStatus(firstItem.warrantyExpiry);
      return {
        serialNumber: firstItem.serialNumbers[0] || 'N/A',
        productId: firstItem.productId,
        productName: firstItem.productName,
        customerName: saleByInv.customerName,
        customerPhone: saleByInv.customerPhone || '',
        customerId: saleByInv.customerId,
        saleId: saleByInv.id,
        invoiceNumber: saleByInv.invoiceNumber,
        soldAt: saleByInv.date,
        warrantyExpiry: firstItem.warrantyExpiry,
        unitPrice: firstItem.unitPrice,
        status,
      };
    }

    return null;
  }, [query, state.serialUnits, state.products, state.sales]);

  const openCreateFromLookup = () => {
    if (!warrantyLookup) return;
    setTicketSerial(warrantyLookup.serialNumber);
    setTicketProductId(warrantyLookup.productId);
    setTicketProductName(warrantyLookup.productName);
    setTicketSaleId(warrantyLookup.saleId);
    setTicketInvoiceNumber(warrantyLookup.invoiceNumber);
    setTicketCustomerId(warrantyLookup.customerId);
    setTicketCustomerName(warrantyLookup.customerName);
    setTicketCustomerPhone(warrantyLookup.customerPhone);
    setReportedIssue('');
    setCreateOpen(true);
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSerial.trim() || !reportedIssue.trim()) return;
    const created = createSavTicket({
      saleId: ticketSaleId,
      invoiceNumber: ticketInvoiceNumber,
      productId: ticketProductId || state.products[0]?.id || '',
      productName: ticketProductName || 'Appareil',
      serialNumber: ticketSerial.trim(),
      customerId: ticketCustomerId,
      customerName: ticketCustomerName.trim() || 'Client',
      customerPhone: ticketCustomerPhone.trim(),
      reportedIssue: reportedIssue.trim(),
      physicalCondition: physicalCondition.trim(),
      accessoriesLeft: accessoriesLeft.trim(),
      technicianNotes: '',
    });
    setCreateOpen(false);
    setPrintTicket(created);
  };

  const availableReplacementSerials = useMemo(() => {
    if (!selectedTicket) return [];
    return state.serialUnits.filter(
      (u) => u.productId === selectedTicket.productId && u.status === 'EN_STOCK'
    );
  }, [selectedTicket, state.serialUnits]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Vérification Garantie, Retours &amp; SAV
          </h1>
          <p className="text-sm text-slate-500">
            Contrôle anti-fraude instantané par IMEI / S/N, tickets d&apos;atelier, échanges standard et avoirs
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTicketSerial('');
            setTicketProductId(state.products[0]?.id || '');
            setTicketProductName(state.products[0]?.name || '');
            setTicketSaleId(undefined);
            setTicketInvoiceNumber(undefined);
            setTicketCustomerId(undefined);
            setTicketCustomerName('');
            setTicketCustomerPhone('+237 6');
            setReportedIssue('');
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Nouveau Dépôt SAV
        </button>
      </div>

      {/* Vérificateur Instantané de Garantie */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Vérificateur Instantané de Garantie (Anti-Fraude)
          </h2>
          <p className="text-xs text-slate-500">
            Scannez ou saisissez un Numéro de Série / IMEI (ex :{' '}
            <span className="font-mono font-semibold text-slate-700">358492104829088</span> ou{' '}
            <span className="font-mono font-semibold text-slate-700">NAS43-2026-00098</span>) ou un
            N° de Facture
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label="Vérifier une garantie par Numéro de Série, IMEI ou Facture"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Saisir IMEI, Numéro de Série ou N° Facture (ex: DT-2026-000142)..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 font-mono text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        {query.trim().length >= 3 && !warrantyLookup && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            Aucune vente correspondante trouvée dans la base DREAM TELECOM pour « {query} ». Vérifiez le numéro de série (risque d&apos;appareil non acheté chez DREAM TELECOM).
          </div>
        )}

        {warrantyLookup && (
          <div
            className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
              warrantyLookup.status.valid
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-red-300 bg-red-50/70'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {warrantyLookup.status.valid ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                ) : (
                  <ShieldX className="h-5 w-5 text-red-700" />
                )}
                <span
                  className={`text-sm font-extrabold ${
                    warrantyLookup.status.valid ? 'text-emerald-800' : 'text-red-800'
                  }`}
                >
                  {warrantyLookup.status.label}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900">{warrantyLookup.productName}</div>
              <div className="text-xs text-slate-700 space-x-2">
                <span>
                  S/N : <strong className="font-mono">{warrantyLookup.serialNumber}</strong>
                </span>
                <span>·</span>
                <span>
                  Client : <strong>{warrantyLookup.customerName}</strong> ({warrantyLookup.customerPhone})
                </span>
              </div>
              <div className="text-xs text-slate-600 space-x-2">
                <span>Facture : {warrantyLookup.invoiceNumber || '—'}</span>
                <span>·</span>
                <span>Acheté le : {formatDateFR(warrantyLookup.soldAt)}</span>
                <span>·</span>
                <span>Expire le : {formatDateFR(warrantyLookup.warrantyExpiry)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateFromLookup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Wrench className="h-4 w-4" />
              Ouvrir Ticket SAV / Retour
            </button>
          </div>
        )}
      </div>

      {/* Liste des Tickets SAV */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Dossiers SAV &amp; Réparations ({state.savTickets.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {state.savTickets.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-400">
              Aucun dossier SAV enregistré.
            </p>
          ) : (
            state.savTickets.map((ticket) => (
              <div
                key={ticket.id}
                className="p-4 flex flex-wrap items-start justify-between gap-4 hover:bg-slate-50"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-900">{ticket.ticketNumber}</span>
                    <span className="text-slate-300">·</span>
                    <span
                      className={`font-bold ${
                        ticket.status === 'Livré au client'
                          ? 'text-emerald-700'
                          : ticket.status === 'Prêt pour retrait'
                          ? 'text-blue-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {ticket.status}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">Déposé le {formatDateFR(ticket.date)}</span>
                  </div>

                  <div className="text-sm font-bold text-slate-900">
                    {ticket.productName}{' '}
                    <span className="font-mono text-xs font-normal text-slate-600">
                      (S/N : {ticket.serialNumber})
                    </span>
                  </div>

                  <div className="text-xs text-slate-700">
                    Client : <strong>{ticket.customerName}</strong> ({ticket.customerPhone})
                    {ticket.invoiceNumber ? ` · Facture ${ticket.invoiceNumber}` : ''}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Panne signalée :</strong> {ticket.reportedIssue}
                  </div>
                  {ticket.technicianNotes && (
                    <div className="text-xs text-slate-500">
                      <strong>Diagnostic / Atelier :</strong> {ticket.technicianNotes}
                    </div>
                  )}
                  {ticket.resolution && (
                    <div className="text-xs font-semibold text-emerald-700">
                      Résolution : {ticket.resolution}
                      {ticket.replacementSerialNumber
                        ? ` (Nouveau S/N : ${ticket.replacementSerialNumber} — ancien isolé en DÉFECTUEUX)`
                        : ''}
                      {ticket.creditNoteAmount
                        ? ` (Avoir émis : ${formatFCFA(ticket.creditNoteAmount)})`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPrintTicket(ticket)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Bon de Dépôt
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTicket(ticket);
                      setTechNotes(ticket.technicianNotes || '');
                      setResolutionType(ticket.resolution || 'REPARATION');
                      setReplacementSerial('');
                      setCreditNoteAmount(0);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Traiter / Statut
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* MODALE CRÉATION TICKET SAV */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Enregistrer un Dépôt SAV</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Fermer dépôt SAV"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitTicket} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">N° de Série / IMEI *</label>
                  <input
                    type="text"
                    required
                    value={ticketSerial}
                    onChange={(e) => setTicketSerial(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Produit *</label>
                  <input
                    type="text"
                    required
                    value={ticketProductName}
                    onChange={(e) => setTicketProductName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nom Client *</label>
                  <input
                    type="text"
                    required
                    value={ticketCustomerName}
                    onChange={(e) => setTicketCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Téléphone Client *</label>
                  <input
                    type="tel"
                    required
                    value={ticketCustomerPhone}
                    onChange={(e) => setTicketCustomerPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Panne signalée *</label>
                <textarea
                  rows={2}
                  required
                  value={reportedIssue}
                  onChange={(e) => setReportedIssue(e.target.value)}
                  placeholder="Décrivez précisément le défaut constaté au comptoir..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">État physique à réception</label>
                <input
                  type="text"
                  value={physicalCondition}
                  onChange={(e) => setPhysicalCondition(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Accessoires laissés (chargeur, télécommande, carton...)
                </label>
                <input
                  type="text"
                  value={accessoriesLeft}
                  onChange={(e) => setAccessoriesLeft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white"
                >
                  Créer &amp; Imprimer Bon SAV
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE TRAITEMENT TICKET / ÉCHANGE / AVOIR */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Suivi &amp; Résolution {selectedTicket.ticketNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedTicket.productName} · S/N {selectedTicket.serialNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                aria-label="Fermer suivi ticket"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <span className="block font-semibold text-slate-700 mb-1.5">
                  Avancement réparation :
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SAV_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        updateSavTicket(selectedTicket.id, {
                          status: st,
                          technicianNotes: techNotes,
                        });
                        setSelectedTicket({ ...selectedTicket, status: st });
                      }}
                      className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors ${
                        selectedTicket.status === st
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Notes Technicien SAV
                </label>
                <textarea
                  rows={2}
                  value={techNotes}
                  onChange={(e) => setTechNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-3">
                <span className="block font-bold text-slate-900">
                  Action de Clôture / Retour (Échange Standard ou Avoir)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['REPARATION', 'Réparation simple'],
                      ['ECHANGE', 'Échange standard'],
                      ['AVOIR', 'Émettre un Avoir'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setResolutionType(val)}
                      className={`rounded-lg border px-2.5 py-2 font-semibold ${
                        resolutionType === val
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {resolutionType === 'ECHANGE' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                    <p className="text-[11px] text-amber-900">
                      L&apos;appareil défectueux (<strong>{selectedTicket.serialNumber}</strong>) sera
                      automatiquement isolé en statut <strong>DÉFECTUEUX</strong> et ne sera jamais
                      remis en stock vendable.
                    </p>
                    <label className="block font-semibold text-slate-800">
                      Nouveau S/N de remplacement (En stock) :
                    </label>
                    <select
                      value={replacementSerial}
                      onChange={(e) => setReplacementSerial(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    >
                      <option value="">-- Choisir une unité neuve en stock --</option>
                      {availableReplacementSerials.map((u) => (
                        <option key={u.id} value={u.serialNumber}>
                          {u.serialNumber} ({u.location})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {resolutionType === 'AVOIR' && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <p className="text-[11px] text-slate-600">
                      L&apos;article retourné passe en statut DÉFECTUEUX et un Avoir est crédité sur le
                      compte client.
                    </p>
                    <label className="block font-semibold text-slate-800">
                      Montant de l&apos;Avoir (FCFA) :
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={creditNoteAmount}
                      onChange={(e) => setCreditNoteAmount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono font-bold"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Fermer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSavTicket(selectedTicket.id, {
                      technicianNotes: techNotes,
                      resolution: resolutionType,
                      replacementSerialNumber:
                        resolutionType === 'ECHANGE' ? replacementSerial : undefined,
                      creditNoteAmount:
                        resolutionType === 'AVOIR' ? creditNoteAmount : undefined,
                    });
                    setSelectedTicket(null);
                  }}
                  className="rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Enregistrer la Mise à Jour
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BON DE DÉPÔT SAV IMPRIMABLE */}
      {printTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-bold text-slate-900">
                Bon de Dépôt SAV — {printTicket.ticketNumber}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer Bon SAV
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTicket(null)}
                  aria-label="Fermer bon SAV"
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
                  <div className="text-slate-600">Tél : {state.settings.phone}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold">BON DE DÉPÔT SAV</div>
                  <div className="font-mono text-sm font-bold">{printTicket.ticketNumber}</div>
                  <div className="text-slate-500">{formatDateTimeFR(printTicket.date)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-slate-500">Client</div>
                  <div className="font-bold">{printTicket.customerName}</div>
                  <div>{printTicket.customerPhone}</div>
                </div>
                <div>
                  <div className="text-slate-500">Appareil déposé</div>
                  <div className="font-bold">{printTicket.productName}</div>
                  <div className="font-mono">S/N : {printTicket.serialNumber}</div>
                </div>
              </div>
              <div className="space-y-2">
                <div>
                  <strong>Panne signalée :</strong> {printTicket.reportedIssue}
                </div>
                <div>
                  <strong>État physique à réception :</strong> {printTicket.physicalCondition}
                </div>
                <div>
                  <strong>Accessoires déposés :</strong> {printTicket.accessoriesLeft}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-8 pt-6 text-center text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-1">Signature Client</div>
                <div className="border-t border-slate-400 pt-1">Cachet &amp; Signature SAV</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
