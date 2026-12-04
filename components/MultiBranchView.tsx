'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  ArrowRightLeft,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Printer,
  X,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { InterBranchTransfer, InterBranchTransferItem } from '@/lib/types';
import { formatDateTimeFR, formatFCFA } from '@/lib/business-logic';
import { calculateBranchComparisons, getProductBranchStock } from '@/lib/enterprise-logic';

export function MultiBranchView() {
  const {
    state,
    currentUser,
    addBranch,
    createInterBranchTransfer,
    receiveInterBranchTransfer,
  } = useStore();

  const [tab, setTab] = useState<'TRANSFERS' | 'BRANCHES'>('TRANSFERS');

  // Création d'un Bon de Transfert Inter-Boutiques (Étape 1 : Expédition)
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [fromBranchId, setFromBranchId] = useState('br-mboppi');
  const [toBranchId, setToBranchId] = useState('br-akwa');
  const [selectedProductId, setSelectedProductId] = useState(state.products[0]?.id || '');
  const [qtyToSend, setQtyToSend] = useState(1);
  const [selectedSerials, setSelectedSerials] = useState<string[]>([]);
  const [draftItems, setDraftItems] = useState<InterBranchTransferItem[]>([]);
  const [transferNote, setTransferNote] = useState('');
  const [dispatchError, setDispatchError] = useState('');

  // Étape 2 & 3 : Réception & Vérification / Litige
  const [receivingTransfer, setReceivingTransfer] = useState<InterBranchTransfer | null>(null);
  const [recState, setRecState] = useState<
    Record<string, { qty: number; serials: string[]; note: string }>
  >({});
  const [disputeSummary, setDisputeSummary] = useState('');

  // Impression Bon de Transfert
  const [printingTransfer, setPrintingTransfer] = useState<InterBranchTransfer | null>(null);

  // Nouvelle succursale
  const [newBranchOpen, setNewBranchOpen] = useState(false);
  const [brName, setBrName] = useState('');
  const [brCode, setBrCode] = useState('');
  const [brType, setBrType] = useState<'BOUTIQUE' | 'DEPOT'>('BOUTIQUE');
  const [brAddress, setBrAddress] = useState('');
  const [brPhone, setBrPhone] = useState('+237 6');

  const branchComparisons = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - 30);
    return calculateBranchComparisons(state, start.toISOString(), new Date().toISOString());
  }, [state]);

  const selectedProduct = useMemo(
    () => state.products.find((p) => p.id === selectedProductId),
    [state.products, selectedProductId]
  );

  const availableSerialsAtSource = useMemo(() => {
    if (!selectedProduct || selectedProduct.trackingMode !== 'SERIALIZED') return [];
    return state.serialUnits.filter(
      (u) =>
        u.productId === selectedProduct.id &&
        u.status === 'EN_STOCK' &&
        (u.branchId || (u.location === 'DEPOT' ? 'br-mboppi' : 'br-siege')) === fromBranchId
    );
  }, [selectedProduct, state.serialUnits, fromBranchId]);

  const availableQtyAtSource = useMemo(() => {
    if (!selectedProduct) return 0;
    return getProductBranchStock(selectedProduct, state.serialUnits, fromBranchId);
  }, [selectedProduct, state.serialUnits, fromBranchId]);

  const handleAddDraftItem = () => {
    setDispatchError('');
    if (!selectedProduct) return;
    if (selectedProduct.trackingMode === 'SERIALIZED') {
      if (selectedSerials.length === 0) {
        setDispatchError('Sélectionnez au moins un numéro de série / IMEI à expédier.');
        return;
      }
      setDraftItems((prev) => [
        ...prev.filter((i) => i.productId !== selectedProduct.id),
        {
          productId: selectedProduct.id,
          productName: selectedProduct.name,
          trackingMode: 'SERIALIZED',
          quantitySent: selectedSerials.length,
          serialsSent: [...selectedSerials],
        },
      ]);
      setSelectedSerials([]);
    } else {
      if (qtyToSend <= 0 || qtyToSend > availableQtyAtSource) {
        setDispatchError(`Quantité invalide (disponible source : ${availableQtyAtSource}).`);
        return;
      }
      setDraftItems((prev) => [
        ...prev.filter((i) => i.productId !== selectedProduct.id),
        {
          productId: selectedProduct.id,
          productName: selectedProduct.name,
          trackingMode: 'QUANTITY',
          quantitySent: qtyToSend,
          serialsSent: [],
        },
      ]);
    }
  };

  const handleSubmitDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    setDispatchError('');
    if (fromBranchId === toBranchId) {
      setDispatchError('La boutique source et la destination doivent être différentes.');
      return;
    }
    if (draftItems.length === 0) {
      setDispatchError('Ajoutez au moins un article au bon de transfert.');
      return;
    }
    const created = createInterBranchTransfer({
      fromBranchId,
      toBranchId,
      items: draftItems,
      note: transferNote,
    });
    setDraftItems([]);
    setTransferNote('');
    setDispatchOpen(false);
    setPrintingTransfer(created);
  };

  const openReceiveModal = (tr: InterBranchTransfer) => {
    const initial: Record<string, { qty: number; serials: string[]; note: string }> = {};
    for (const item of tr.items) {
      initial[item.productId] = {
        qty: item.quantitySent,
        serials: [...item.serialsSent],
        note: '',
      };
    }
    setRecState(initial);
    setDisputeSummary('');
    setReceivingTransfer(tr);
  };

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingTransfer) return;
    receiveInterBranchTransfer({
      transferId: receivingTransfer.id,
      receivedItems: receivingTransfer.items.map((item) => {
        const st = recState[item.productId];
        return {
          productId: item.productId,
          quantityReceived: item.trackingMode === 'SERIALIZED' ? (st?.serials.length || 0) : (st?.qty ?? item.quantitySent),
          serialsReceived: item.trackingMode === 'SERIALIZED' ? (st?.serials || []) : [],
          discrepancyNote: st?.note || undefined,
        };
      }),
      disputeSummary: disputeSummary.trim() || undefined,
    });
    setReceivingTransfer(null);
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brName.trim() || !brCode.trim()) return;
    addBranch({
      name: brName.trim(),
      code: brCode.trim().toUpperCase(),
      type: brType,
      address: brAddress.trim() || 'Douala, Cameroun',
      phone: brPhone.trim(),
    });
    setBrName('');
    setBrCode('');
    setBrAddress('');
    setNewBranchOpen(false);
  };

  const inTransitCount = state.interBranchTransfers.filter(
    (t) => t.status === 'EXPEDIE_EN_TRANSIT'
  ).length;
  const disputeCount = state.interBranchTransfers.filter((t) => t.status === 'LITIGE').length;

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Multi-Boutiques &amp; Transferts Inter-Boutiques
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Gestion des succursales, dépôts centraux, suivi En Transit et détection des litiges de transfert.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentUser.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => setNewBranchOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Building2 className="h-4 w-4" />
              Nouvelle Boutique / Dépôt
            </button>
          )}
          <button
            type="button"
            onClick={() => setDispatchOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <ArrowRightLeft className="h-4 w-4" />
            Expédier un Transfert
          </button>
        </div>
      </div>

      {/* Cartes KPI Réseau */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Sites &amp; Entrepôts Actifs</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {state.branches.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.branches.filter((b) => b.type === 'BOUTIQUE').length} boutique(s) ·{' '}
            {state.branches.filter((b) => b.type === 'DEPOT').length} dépôt(s)
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
            <Truck className="h-4 w-4" />
            Transferts En Transit
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-900">
            {inTransitCount}
          </div>
          <div className="mt-1 text-xs text-amber-700">En attente de réception à destination</div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
          <div className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" />
            Litiges Transfert
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-red-700">
            {disputeCount}
          </div>
          <div className="mt-1 text-xs text-red-700">Alertés automatiquement dans l&apos;Audit Patron</div>
        </div>
      </div>

      {/* Onglets */}
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('TRANSFERS')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'TRANSFERS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Bons de Transfert ({state.interBranchTransfers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('BRANCHES')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'BRANCHES' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Succursales &amp; Stock Comparé ({state.branches.length})
        </button>
      </div>

      {tab === 'TRANSFERS' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Réf. &amp; Date</th>
                  <th className="px-4 py-3 font-semibold">Trajet (Source → Destination)</th>
                  <th className="px-4 py-3 font-semibold">Articles &amp; S/N Expédiés</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.interBranchTransfers.map((tr) => (
                  <tr
                    key={tr.id}
                    className={
                      tr.status === 'LITIGE'
                        ? 'bg-red-50/50 hover:bg-red-50'
                        : tr.status === 'EXPEDIE_EN_TRANSIT'
                        ? 'bg-amber-50/30 hover:bg-amber-50/60'
                        : 'hover:bg-slate-50'
                    }
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{tr.reference}</div>
                      <div className="text-[11px] text-slate-500">{formatDateTimeFR(tr.date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {tr.fromBranchName} → {tr.toBranchName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Expédié par {tr.dispatchedBy}
                        {tr.receivedBy ? ` · Reçu par ${tr.receivedBy}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      {tr.items.map((it) => (
                        <div key={it.productId} className="text-slate-700">
                          <span className="font-semibold">{it.quantitySent}x</span> {it.productName}
                          {it.serialsSent.length > 0 && (
                            <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                              [{it.serialsSent.join(', ')}]
                            </span>
                          )}
                        </div>
                      ))}
                      {tr.disputeSummary && (
                        <div className="text-[11px] font-semibold text-red-700">
                          Litige : {tr.disputeSummary}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                          tr.status === 'RECU_CONFORME'
                            ? 'bg-emerald-100 text-emerald-800'
                            : tr.status === 'LITIGE'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {tr.status === 'RECU_CONFORME'
                          ? 'Reçu conforme'
                          : tr.status === 'LITIGE'
                          ? 'Litige Transfert'
                          : 'En transit'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {tr.status === 'EXPEDIE_EN_TRANSIT' && (
                          <button
                            type="button"
                            onClick={() => openReceiveModal(tr)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Réceptionner
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintingTransfer(tr)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Bon
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {branchComparisons.map((row) => (
            <div
              key={row.branch.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-emerald-700">
                    {row.branch.code} · {row.branch.type}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">{row.branch.name}</h2>
                  <p className="text-xs text-slate-500">{row.branch.address}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 text-xs">
                <div>
                  <div className="text-slate-500">CA (30 jours)</div>
                  <div className="font-mono font-bold text-slate-900">
                    {formatFCFA(row.revenueFCFA)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Valeur Stock PV</div>
                  <div className="font-mono font-bold text-slate-900">
                    {formatFCFA(row.stockValueRetailFCFA)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Ratio Cash</div>
                  <div className="font-mono font-bold text-emerald-700">{row.cashRatioPct}%</div>
                </div>
                <div>
                  <div className="text-slate-500">Équipe affectée</div>
                  <div className="font-semibold text-slate-900">
                    {state.users.filter((u) => u.branchId === row.branch.id).length} agent(s)
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODALE 1 : EXPÉDITION BON DE TRANSFERT */}
      {dispatchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispatch-modal-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 id="dispatch-modal-title" className="text-base font-bold text-slate-900">
                Étape 1 : Expédier un Transfert Inter-Boutiques
              </h2>
              <button
                type="button"
                onClick={() => setDispatchOpen(false)}
                aria-label="Fermer fenêtre transfert"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitDispatch} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tr-from" className="block font-semibold text-slate-700 mb-1">
                    Site Expéditeur (Source) *
                  </label>
                  <select
                    id="tr-from"
                    value={fromBranchId}
                    onChange={(e) => {
                      setFromBranchId(e.target.value);
                      setSelectedSerials([]);
                      setDraftItems([]);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    {state.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tr-to" className="block font-semibold text-slate-700 mb-1">
                    Site Destinataire *
                  </label>
                  <select
                    id="tr-to"
                    value={toBranchId}
                    onChange={(e) => setToBranchId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    {state.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Ajout d'articles au bon */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                <div className="font-bold text-slate-800">Ajouter un article à expédier</div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-7">
                    <label htmlFor="tr-prod" className="block font-semibold text-slate-600 mb-1">
                      Produit
                    </label>
                    <select
                      id="tr-prod"
                      value={selectedProductId}
                      onChange={(e) => {
                        setSelectedProductId(e.target.value);
                        setSelectedSerials([]);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                    >
                      {state.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Dispo source :{' '}
                          {getProductBranchStock(p, state.serialUnits, fromBranchId)})
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedProduct?.trackingMode === 'QUANTITY' && (
                    <div className="sm:col-span-2">
                      <label htmlFor="tr-qty" className="block font-semibold text-slate-600 mb-1">
                        Qté
                      </label>
                      <input
                        id="tr-qty"
                        type="number"
                        min={1}
                        step={1}
                        max={Math.max(1, availableQtyAtSource)}
                        value={qtyToSend}
                        onChange={(e) => setQtyToSend(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono font-bold"
                      />
                    </div>
                  )}
                  <div
                    className={
                      selectedProduct?.trackingMode === 'QUANTITY' ? 'sm:col-span-3' : 'sm:col-span-5'
                    }
                  >
                    <button
                      type="button"
                      onClick={handleAddDraftItem}
                      className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 font-bold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Ajouter au bon
                    </button>
                  </div>
                </div>

                {selectedProduct?.trackingMode === 'SERIALIZED' && (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                      Sélectionnez les S/N / IMEI disponibles sur le site source (
                      {availableSerialsAtSource.length}) :
                    </div>
                    {availableSerialsAtSource.length === 0 ? (
                      <div className="text-[11px] text-amber-700">
                        Aucune unité sérialisée disponible sur ce site source.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {availableSerialsAtSource.map((u) => {
                          const checked = selectedSerials.includes(u.serialNumber);
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() =>
                                setSelectedSerials((prev) =>
                                  checked
                                    ? prev.filter((s) => s !== u.serialNumber)
                                    : [...prev, u.serialNumber]
                                )
                              }
                              className={`rounded border px-2 py-1 font-mono text-[11px] font-semibold ${
                                checked
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-300 bg-white text-slate-700'
                              }`}
                            >
                              {u.serialNumber}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {draftItems.length > 0 && (
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {draftItems.map((it) => (
                    <div
                      key={it.productId}
                      className="flex items-center justify-between px-3 py-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          {it.quantitySent}x {it.productName}
                        </div>
                        {it.serialsSent.length > 0 && (
                          <div className="font-mono text-[11px] text-slate-500">
                            S/N : {it.serialsSent.join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((x) => x.productId !== it.productId))
                        }
                        className="text-red-600 hover:underline font-semibold"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label htmlFor="tr-note" className="block font-semibold text-slate-700 mb-1">
                  Note d&apos;expédition / Transporteur
                </label>
                <input
                  id="tr-note"
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Ex : Remis au chauffeur Tricycle M. Ndiaye"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              {dispatchError && (
                <p className="font-semibold text-red-600" role="alert">
                  {dispatchError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDispatchOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Valider l&apos;Expédition (En Transit)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE 2 & 3 : RÉCEPTION & CONTRÔLE ÉCARTS / LITIGE */}
      {receivingTransfer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receive-modal-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="receive-modal-title" className="text-base font-bold text-slate-900">
                  Réception &amp; Contrôle — {receivingTransfer.reference}
                </h2>
                <p className="text-xs text-slate-500">
                  {receivingTransfer.fromBranchName} → {receivingTransfer.toBranchName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceivingTransfer(null)}
                aria-label="Fermer réception transfert"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReceive} className="p-5 space-y-4 text-xs">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                Cochez chaque numéro de série effectivement reçu en bon état ou ajustez la quantité.
                Tout article manquant ou endommagé déclenche automatiquement une alerte{' '}
                <strong>Litige Transfert</strong> dans le Journal d&apos;Audit du Patron.
              </div>

              <div className="space-y-3">
                {receivingTransfer.items.map((item) => {
                  const cur = recState[item.productId] || {
                    qty: item.quantitySent,
                    serials: item.serialsSent,
                    note: '',
                  };
                  return (
                    <div
                      key={item.productId}
                      className="rounded-lg border border-slate-200 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{item.productName}</span>
                        <span className="font-mono text-slate-500">
                          Expédié : {item.quantitySent}
                        </span>
                      </div>

                      {item.trackingMode === 'SERIALIZED' ? (
                        <div className="flex flex-wrap gap-2">
                          {item.serialsSent.map((sn) => {
                            const isPresent = cur.serials.includes(sn);
                            return (
                              <label
                                key={sn}
                                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono cursor-pointer ${
                                  isPresent
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                    : 'border-red-300 bg-red-50 text-red-700 line-through'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isPresent}
                                  onChange={() => {
                                    const nextSerials = isPresent
                                      ? cur.serials.filter((s) => s !== sn)
                                      : [...cur.serials, sn];
                                    setRecState((prev) => ({
                                      ...prev,
                                      [item.productId]: { ...cur, serials: nextSerials },
                                    }));
                                  }}
                                />
                                {sn}
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <label
                            htmlFor={`rec-qty-${item.productId}`}
                            className="font-semibold text-slate-700"
                          >
                            Quantité reçue :
                          </label>
                          <input
                            id={`rec-qty-${item.productId}`}
                            type="number"
                            min={0}
                            max={item.quantitySent}
                            step={1}
                            value={cur.qty}
                            onChange={(e) =>
                              setRecState((prev) => ({
                                ...prev,
                                [item.productId]: {
                                  ...cur,
                                  qty: Math.max(0, Math.min(item.quantitySent, Number(e.target.value) || 0)),
                                },
                              }))
                            }
                            className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-bold"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label htmlFor="tr-dispute-note" className="block font-semibold text-slate-700 mb-1">
                  Observation réception / Détail avarie (optionnel)
                </label>
                <input
                  id="tr-dispute-note"
                  type="text"
                  value={disputeSummary}
                  onChange={(e) => setDisputeSummary(e.target.value)}
                  placeholder="Ex : Carton intact, tous les S/N vérifiés ou 1 écran fissuré..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReceivingTransfer(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmer la Réception
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BON DE TRANSFERT IMPRIMABLE */}
      {printingTransfer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-bold text-slate-900">
                Bon de Transfert — {printingTransfer.reference}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer Bon
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingTransfer(null)}
                  aria-label="Fermer Bon de Transfert"
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="print-area p-7 text-xs space-y-5">
              <div className="flex justify-between border-b border-slate-300 pb-4">
                <div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {state.settings.storeName}
                  </div>
                  <div className="text-slate-600">{state.settings.address}</div>
                  <div className="text-slate-500">Tél : {state.settings.phone}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-900">BON DE TRANSFERT INTER-BOUTIQUES</div>
                  <div className="font-mono text-sm font-bold">{printingTransfer.reference}</div>
                  <div className="text-slate-500">{formatDateTimeFR(printingTransfer.date)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 p-3">
                <div>
                  <div className="text-slate-500">Expéditeur (Source)</div>
                  <div className="font-bold text-slate-900">{printingTransfer.fromBranchName}</div>
                  <div className="text-slate-600">Agent : {printingTransfer.dispatchedBy}</div>
                </div>
                <div>
                  <div className="text-slate-500">Destinataire</div>
                  <div className="font-bold text-slate-900">{printingTransfer.toBranchName}</div>
                  <div className="text-slate-600">
                    Réception : {printingTransfer.receivedBy || 'En attente de contrôle'}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-2 text-left">Désignation &amp; S/N / IMEI</th>
                    <th className="py-2 text-right">Qté Expédiée</th>
                    <th className="py-2 text-right">Qté Reçue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {printingTransfer.items.map((it) => (
                    <tr key={it.productId}>
                      <td className="py-2.5">
                        <div className="font-semibold text-slate-900">{it.productName}</div>
                        {it.serialsSent.length > 0 && (
                          <div className="font-mono text-[11px] text-slate-600">
                            S/N : {it.serialsSent.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold">{it.quantitySent}</td>
                      <td className="py-2.5 text-right font-mono font-bold">
                        {it.quantityReceived ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {printingTransfer.note && (
                <div className="text-slate-600">
                  <strong>Observation :</strong> {printingTransfer.note}
                </div>
              )}

              <div className="grid grid-cols-3 gap-4 pt-8 text-center text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-2">
                  Signature Expéditeur ({printingTransfer.dispatchedBy})
                </div>
                <div className="border-t border-slate-400 pt-2">Signature Transporteur</div>
                <div className="border-t border-slate-400 pt-2">
                  Signature Réceptionnaire ({printingTransfer.receivedBy || 'Destination'})
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE NOUVELLE SUCCURSALE */}
      {newBranchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Ajouter une Boutique / Dépôt</h2>
              <button
                type="button"
                onClick={() => setNewBranchOpen(false)}
                aria-label="Fermer création boutique"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBranch} className="p-5 space-y-3 text-xs">
              <div>
                <label htmlFor="br-name" className="block font-semibold text-slate-700 mb-1">
                  Nom du site *
                </label>
                <input
                  id="br-name"
                  type="text"
                  required
                  value={brName}
                  onChange={(e) => setBrName(e.target.value)}
                  placeholder="Ex : Annexe Bonabéri"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="br-code" className="block font-semibold text-slate-700 mb-1">
                    Code *
                  </label>
                  <input
                    id="br-code"
                    type="text"
                    required
                    value={brCode}
                    onChange={(e) => setBrCode(e.target.value)}
                    placeholder="DLA-BON"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="br-type" className="block font-semibold text-slate-700 mb-1">
                    Type
                  </label>
                  <select
                    id="br-type"
                    value={brType}
                    onChange={(e) => setBrType(e.target.value as 'BOUTIQUE' | 'DEPOT')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="BOUTIQUE">Boutique (Vente)</option>
                    <option value="DEPOT">Dépôt / Magasin</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="br-addr" className="block font-semibold text-slate-700 mb-1">
                  Adresse / Quartier
                </label>
                <input
                  id="br-addr"
                  type="text"
                  value={brAddress}
                  onChange={(e) => setBrAddress(e.target.value)}
                  placeholder="Ancienne Route Bonabéri, Douala"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="br-phone" className="block font-semibold text-slate-700 mb-1">
                  Téléphone
                </label>
                <input
                  id="br-phone"
                  type="text"
                  value={brPhone}
                  onChange={(e) => setBrPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewBranchOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800"
                >
                  Enregistrer le site
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
