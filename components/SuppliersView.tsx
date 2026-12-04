'use client';

import React, { useMemo, useState } from 'react';
import { Truck, Plus, PackagePlus, Wallet, X } from 'lucide-react';
import { useStore } from '@/lib/store';
import type { PaymentMethod, PurchaseOrder, StockLocation } from '@/lib/types';
import { formatDateFR, formatFCFA } from '@/lib/business-logic';

export function SuppliersView() {
  const { state, addSupplier, createPurchaseOrder, paySupplierBalance } = useStore();

  const [newSupOpen, setNewSupOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('+237 6');
  const [supLocation, setSupLocation] = useState('Marché Mboppi, Douala');
  const [supNotes, setSupNotes] = useState('');

  // Réception Marchandise (Entrée Stock)
  const [poOpen, setPoOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState(state.suppliers[0]?.id || '');
  const [poProductId, setPoProductId] = useState(state.products[0]?.id || '');
  const [poLocation, setPoLocation] = useState<StockLocation>('DEPOT');
  const [poQty, setPoQty] = useState(2);
  const [poUnitPA, setPoUnitPA] = useState(state.products[0]?.purchasePrice || 0);
  const [poSerialText, setPoSerialText] = useState('');
  const [poAmountPaid, setPoAmountPaid] = useState(0);
  const [poMethod, setPoMethod] = useState<PaymentMethod>('ESPECES');
  const [poNote, setPoNote] = useState('');
  const [poError, setPoError] = useState('');

  // Paiement solde fournisseur
  const [payingPo, setPayingPo] = useState<PurchaseOrder | null>(null);
  const [payPoAmt, setPayPoAmt] = useState(0);
  const [payPoMethod, setPayPoMethod] = useState<PaymentMethod>('ESPECES');
  const [payPoNote, setPayPoNote] = useState('');

  const selectedProduct = useMemo(
    () => state.products.find((p) => p.id === poProductId),
    [state.products, poProductId]
  );

  const totalSupplierDebt = useMemo(
    () => state.purchaseOrders.reduce((s, po) => s + po.balanceDue, 0),
    [state.purchaseOrders]
  );

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supPhone.trim()) return;
    addSupplier({
      name: supName.trim(),
      contactPerson: supContact.trim() || 'Responsable',
      phone: supPhone.trim(),
      location: supLocation.trim(),
      notes: supNotes.trim() || undefined,
    });
    setNewSupOpen(false);
    setSupName('');
    setSupContact('');
    setSupNotes('');
  };

  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    setPoError('');
    if (!poSupplierId || !selectedProduct) {
      setPoError('Sélectionnez un fournisseur et un produit.');
      return;
    }

    let qty = poQty;
    let serialNumbers: string[] | undefined;

    if (selectedProduct.trackingMode === 'SERIALIZED') {
      const parsed = poSerialText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length === 0) {
        setPoError(
          'Ce produit est suivi par Numéro de Série / IMEI : saisissez au moins un numéro de série.'
        );
        return;
      }
      serialNumbers = parsed;
      qty = parsed.length;
    } else if (qty <= 0) {
      setPoError('La quantité doit être supérieure à 0.');
      return;
    }

    createPurchaseOrder({
      supplierId: poSupplierId,
      items: [
        {
          productId: selectedProduct.id,
          productName: selectedProduct.name,
          quantity: qty,
          unitPurchasePrice: Math.max(0, poUnitPA),
          serialNumbers,
          location: poLocation,
        },
      ],
      amountPaid: Math.max(0, poAmountPaid),
      paymentMethod: poMethod,
      note: poNote.trim() || undefined,
    });

    setPoOpen(false);
    setPoSerialText('');
    setPoNote('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Fournisseurs &amp; Approvisionnements
          </h1>
          <p className="text-sm text-slate-500">
            Répertoire fournisseurs Douala/Import, entrées en stock par lot S/N et suivi des dettes fournisseurs
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNewSupOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Nouveau Fournisseur
          </button>
          <button
            type="button"
            onClick={() => {
              setPoError('');
              setPoSupplierId(state.suppliers[0]?.id || '');
              const firstProd = state.products[0];
              if (firstProd) {
                setPoProductId(firstProd.id);
                setPoUnitPA(firstProd.purchasePrice);
              }
              setPoOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <PackagePlus className="h-4 w-4" />
            Entrée en Stock (Réception)
          </button>
        </div>
      </div>

      {/* Résumé Dettes Fournisseurs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Fournisseurs Actifs</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900">
            {state.suppliers.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Approvisionnements Enregistrés</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900">
            {state.purchaseOrders.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Dettes Fournisseurs à Régler</div>
          <div
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              totalSupplierDebt > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {formatFCFA(totalSupplierDebt)}
          </div>
        </div>
      </div>

      {/* Répertoire Fournisseurs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {state.suppliers.map((sup) => {
          const debt = state.purchaseOrders
            .filter((po) => po.supplierId === sup.id)
            .reduce((s, po) => s + po.balanceDue, 0);
          return (
            <div key={sup.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Truck className="h-4 w-4 text-slate-500" />
                    {sup.name}
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Contact : {sup.contactPerson} · {sup.phone}
                  </div>
                  <div className="text-xs text-slate-600">{sup.location}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Solde dû</div>
                  <div
                    className={`font-mono text-xs font-bold tabular-nums ${
                      debt > 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatFCFA(debt)}
                  </div>
                </div>
              </div>
              {sup.notes && <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">{sup.notes}</p>}
            </div>
          );
        })}
      </div>

      {/* Historique des Réceptions / Dettes */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-bold text-slate-900">
            Historique des Approvisionnements &amp; Paiements Fournisseurs
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Référence</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Fournisseur &amp; Articles</th>
                <th className="px-4 py-3 text-right font-semibold">Total Achat</th>
                <th className="px-4 py-3 text-right font-semibold">Payé</th>
                <th className="px-4 py-3 text-right font-semibold">Reste Dû</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.purchaseOrders.map((po) => (
                <tr key={po.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                    {po.reference}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                    {formatDateFR(po.date)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{po.supplierName}</div>
                    <div className="text-[11px] text-slate-500">
                      {po.items.map((i) => `${i.quantity}x ${i.productName}`).join(', ')}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    {formatFCFA(po.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatFCFA(po.amountPaid)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                    <span className={po.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'}>
                      {formatFCFA(po.balanceDue)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {po.balanceDue > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPayingPo(po);
                          setPayPoAmt(po.balanceDue);
                          setPayPoMethod('ESPECES');
                          setPayPoNote('');
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        Régler solde
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700">Soldé</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modale Nouveau Fournisseur */}
      {newSupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Nouveau Fournisseur</h2>
              <button type="button" onClick={() => setNewSupOpen(false)} aria-label="Fermer" className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddSupplier} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nom / Raison sociale *</label>
                <input type="text" required value={supName} onChange={(e) => setSupName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Personne contact</label>
                  <input type="text" value={supContact} onChange={(e) => setSupContact(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Téléphone / WhatsApp *</label>
                  <input type="tel" required value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Localisation (Mboppi, Akwa, Import...)</label>
                <input type="text" value={supLocation} onChange={(e) => setSupLocation(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                <input type="text" value={supNotes} onChange={(e) => setSupNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setNewSupOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Annuler</button>
                <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale Entrée en Stock (Réception Fournisseur) */}
      {poOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto" role="dialog" aria-modal="true">
          <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Entrée en Stock / Réception Fournisseur</h2>
              <button type="button" onClick={() => setPoOpen(false)} aria-label="Fermer réception" className="text-slate-500 hover:text-slate-900">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePO} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fournisseur *</label>
                  <select value={poSupplierId} onChange={(e) => setPoSupplierId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2">
                    {state.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Emplacement réception</label>
                  <select value={poLocation} onChange={(e) => setPoLocation(e.target.value as StockLocation)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2">
                    <option value="DEPOT">Dépôt / Magasin</option>
                    <option value="BOUTIQUE">Boutique Ancien 3ème</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Produit réceptionné *</label>
                <select
                  value={poProductId}
                  onChange={(e) => {
                    setPoProductId(e.target.value);
                    const p = state.products.find((x) => x.id === e.target.value);
                    if (p) setPoUnitPA(p.purchasePrice);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                >
                  {state.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.trackingMode === 'SERIALIZED' ? 'S/N' : 'Quantité'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prix d&apos;Achat Unitaire (PA FCFA)</label>
                  <input type="number" min={0} step={1} value={poUnitPA} onChange={(e) => setPoUnitPA(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold" />
                </div>
                {selectedProduct?.trackingMode === 'QUANTITY' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Quantité reçue</label>
                    <input type="number" min={1} value={poQty} onChange={(e) => setPoQty(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold" />
                  </div>
                )}
              </div>

              {selectedProduct?.trackingMode === 'SERIALIZED' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Scanner / Saisir les Numéros de Série / IMEI du lot (un par ligne ou virgule) *
                  </label>
                  <textarea
                    rows={3}
                    value={poSerialText}
                    onChange={(e) => setPoSerialText(e.target.value)}
                    placeholder="Ex:&#10;358492104829210&#10;358492104829211"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Montant payé au fournisseur (FCFA)</label>
                  <input type="number" min={0} step={1} value={poAmountPaid} onChange={(e) => setPoAmountPaid(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mode de règlement</label>
                  <select value={poMethod} onChange={(e) => setPoMethod(e.target.value as PaymentMethod)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2">
                    <option value="ESPECES">Espèces</option>
                    <option value="MOMO">MTN MoMo</option>
                    <option value="OM">Orange Money</option>
                    <option value="VIREMENT_CARTE">Virement / Chèque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Note / N° Bordereau</label>
                <input type="text" value={poNote} onChange={(e) => setPoNote(e.target.value)} placeholder="Optionnel" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>

              {poError && <p className="font-semibold text-red-600" role="alert">{poError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPoOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Annuler</button>
                <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700">Valider l&apos;Entrée en Stock</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale Règlement Dette Fournisseur */}
      {payingPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 text-xs">
            <h2 className="text-base font-bold text-slate-900">Régler Dette Fournisseur</h2>
            <p className="text-slate-600">
              {payingPo.reference} · {payingPo.supplierName} · Reste dû :{' '}
              <strong className="font-mono text-red-700">{formatFCFA(payingPo.balanceDue)}</strong>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (payPoAmt > 0) {
                  paySupplierBalance(payingPo.id, payPoAmt, payPoMethod, payPoNote);
                  setPayingPo(null);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Montant versé (FCFA)</label>
                <input type="number" min={1} max={payingPo.balanceDue} value={payPoAmt} onChange={(e) => setPayPoAmt(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold" required />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mode</label>
                <select value={payPoMethod} onChange={(e) => setPayPoMethod(e.target.value as PaymentMethod)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2">
                  <option value="ESPECES">Espèces</option>
                  <option value="MOMO">MTN MoMo</option>
                  <option value="OM">Orange Money</option>
                  <option value="VIREMENT_CARTE">Virement</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Note</label>
                <input type="text" value={payPoNote} onChange={(e) => setPayPoNote(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPayingPo(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Annuler</button>
                <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white">Confirmer paiement</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
