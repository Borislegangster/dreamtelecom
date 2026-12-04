'use client';

import React, { useState } from 'react';
import {
  Boxes,
  Percent,
  Plus,
  Tag,
  ToggleLeft,
  ToggleRight,
  X,
  Trash2,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type {
  BundleComponent,
  ProductCategory,
  PromoDiscountType,
  PromoScope,
} from '@/lib/types';
import { formatFCFA } from '@/lib/business-logic';

const CATEGORIES: ProductCategory[] = [
  'Téléviseurs',
  'Froid & Électroménager',
  'Smartphones',
  'Informatique',
  'Audio',
  'Accessoires',
];

export function BundlesPromosView() {
  const { state, addBundle, toggleBundle, addPromo, togglePromo } = useStore();
  const [tab, setTab] = useState<'BUNDLES' | 'PROMOS'>('BUNDLES');

  // Nouveau Pack Produit
  const [bundleOpen, setBundleOpen] = useState(false);
  const [bCode, setBCode] = useState('');
  const [bName, setBName] = useState('');
  const [bDesc, setBDesc] = useState('');
  const [bPrice, setBPrice] = useState(250000);
  const [bCompProdId, setBCompProdId] = useState(state.products[0]?.id || '');
  const [bCompQty, setBCompQty] = useState(1);
  const [bComponents, setBComponents] = useState<BundleComponent[]>([]);

  // Nouvelle Campagne Promo / Code Promo
  const [promoOpen, setPromoOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pCode, setPCode] = useState('');
  const [pScope, setPScope] = useState<PromoScope>('ALL');
  const [pTarget, setPTarget] = useState<string>('Téléviseurs');
  const [pType, setPType] = useState<PromoDiscountType>('PERCENT');
  const [pValue, setPValue] = useState(10);
  const [pStart, setPStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [pEnd, setPEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [pMaxUses, setPMaxUses] = useState(50);

  const handleAddComponent = () => {
    if (!bCompProdId) return;
    setBComponents((prev) => {
      const existing = prev.find((c) => c.productId === bCompProdId);
      if (existing) {
        return prev.map((c) =>
          c.productId === bCompProdId ? { ...c, quantity: c.quantity + bCompQty } : c
        );
      }
      return [...prev, { productId: bCompProdId, quantity: bCompQty }];
    });
  };

  const handleCreateBundle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim() || bComponents.length === 0) return;
    addBundle({
      code: (bCode.trim() || `PACK-${Date.now().toString().slice(-4)}`).toUpperCase(),
      name: bName.trim(),
      description: bDesc.trim() || 'Pack commercial DREAM TELECOM',
      bundlePrice: Math.max(0, Math.round(bPrice)),
      active: true,
      components: bComponents,
    });
    setBCode('');
    setBName('');
    setBDesc('');
    setBComponents([]);
    setBundleOpen(false);
  };

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    addPromo({
      name: pName.trim(),
      promoCode: pCode.trim() ? pCode.trim().toUpperCase() : undefined,
      scope: pScope,
      targetValue: pScope === 'ALL' ? undefined : pTarget,
      discountType: pType,
      discountValue: Math.max(1, Math.round(pValue)),
      startDate: pStart,
      endDate: pEnd,
      maxUses: pMaxUses > 0 ? pMaxUses : undefined,
      active: true,
    });
    setPName('');
    setPCode('');
    setPromoOpen(false);
  };

  const getBundleStandardTotal = (components: BundleComponent[]) =>
    components.reduce((sum, c) => {
      const p = state.products.find((pr) => pr.id === c.productId);
      return sum + (p ? p.standardPrice * c.quantity : 0);
    }, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Packs Produits, Kits &amp; Promotions
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Créez des packs commerciaux multi-articles (avec déduction automatique des S/N au POS) et des campagnes / codes promo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBundleOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Nouveau Pack / Kit
          </button>
          <button
            type="button"
            onClick={() => setPromoOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Tag className="h-4 w-4" />
            Nouvelle Promo / Code
          </button>
        </div>
      </div>

      {/* Onglets */}
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('BUNDLES')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'BUNDLES' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Boxes className="h-3.5 w-3.5" />
          Packs &amp; Kits ({state.bundles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('PROMOS')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'PROMOS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Percent className="h-3.5 w-3.5" />
          Campagnes &amp; Codes Promo ({state.promos.length})
        </button>
      </div>

      {tab === 'BUNDLES' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.bundles.map((b) => {
            const stdTotal = getBundleStandardTotal(b.components);
            const savings = Math.max(0, stdTotal - b.bundlePrice);
            return (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-emerald-700">
                        {b.code}
                      </span>
                      <h2 className="text-base font-bold text-slate-900 mt-0.5">{b.name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">{b.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleBundle(b.id)}
                      aria-label={`Activer ou désactiver ${b.name}`}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        b.active
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {b.active ? (
                        <>
                          <ToggleRight className="h-4 w-4 text-emerald-600" />
                          Actif POS
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="h-4 w-4" />
                          Inactif
                        </>
                      )}
                    </button>
                  </div>

                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                    <div className="font-semibold text-slate-700">Composition du pack :</div>
                    {b.components.map((c) => {
                      const pr = state.products.find((p) => p.id === c.productId);
                      return (
                        <div key={c.productId} className="flex justify-between text-slate-600">
                          <span>
                            <strong>{c.quantity}x</strong> {pr?.name || c.productId}{' '}
                            <span className="text-[10px] text-slate-400">
                              ({pr?.trackingMode === 'SERIALIZED' ? 'S/N requis' : 'Qté'})
                            </span>
                          </span>
                          <span className="font-mono">
                            {pr ? formatFCFA(pr.standardPrice * c.quantity) : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-end justify-between border-t border-slate-100 pt-3">
                  <div>
                    <div className="text-[11px] text-slate-500">Prix catalogue séparé</div>
                    <div className="font-mono text-xs text-slate-400 line-through">
                      {formatFCFA(stdTotal)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Économie client : {formatFCFA(savings)}
                    </div>
                    <div className="font-mono text-lg font-extrabold text-slate-900">
                      {formatFCFA(b.bundlePrice)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Campagne &amp; Code Promo</th>
                  <th className="px-4 py-3 font-semibold">Périmètre</th>
                  <th className="px-4 py-3 font-semibold">Avantage</th>
                  <th className="px-4 py-3 font-semibold">Période de validité</th>
                  <th className="px-4 py-3 font-semibold">Utilisations</th>
                  <th className="px-4 py-3 text-right font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.promos.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      {p.promoCode && (
                        <span className="mt-0.5 inline-block rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          {p.promoCode}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {p.scope === 'ALL'
                        ? 'Tout le catalogue'
                        : `${p.scope} : ${p.targetValue}`}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-emerald-700">
                      {p.discountType === 'PERCENT'
                        ? `-${p.discountValue}%`
                        : `-${formatFCFA(p.discountValue)}`}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {p.startDate} → {p.endDate}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {p.currentUses} / {p.maxUses || '∞'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => togglePromo(p.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          p.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {p.active ? 'Active' : 'Suspendue'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODALE NOUVEAU PACK */}
      {bundleOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Créer un Pack Produit / Kit</h2>
              <button
                type="button"
                onClick={() => setBundleOpen(false)}
                aria-label="Fermer création pack"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBundle} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="bnd-code" className="block font-semibold text-slate-700 mb-1">
                    Code Pack
                  </label>
                  <input
                    id="bnd-code"
                    type="text"
                    value={bCode}
                    onChange={(e) => setBCode(e.target.value)}
                    placeholder="PACK-PRO"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="bnd-name" className="block font-semibold text-slate-700 mb-1">
                    Nom commercial du Pack *
                  </label>
                  <input
                    id="bnd-name"
                    type="text"
                    required
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    placeholder="Ex : Pack Étudiant HP + Accessoires"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="bnd-desc" className="block font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  id="bnd-desc"
                  type="text"
                  value={bDesc}
                  onChange={(e) => setBDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="font-semibold text-slate-700">Articles inclus dans le pack</div>
                <div className="flex gap-2">
                  <select
                    aria-label="Produit composant"
                    value={bCompProdId}
                    onChange={(e) => setBCompProdId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatFCFA(p.standardPrice)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Quantité composant"
                    min={1}
                    step={1}
                    value={bCompQty}
                    onChange={(e) => setBCompQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleAddComponent}
                    className="rounded-lg bg-slate-900 px-3 py-2 font-bold text-white"
                  >
                    + Ajouter
                  </button>
                </div>
                {bComponents.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {bComponents.map((c) => {
                      const pr = state.products.find((p) => p.id === c.productId);
                      return (
                        <div
                          key={c.productId}
                          className="flex items-center justify-between rounded bg-white px-2.5 py-1.5 border border-slate-200"
                        >
                          <span>
                            {c.quantity}x {pr?.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setBComponents((prev) =>
                                prev.filter((x) => x.productId !== c.productId)
                              )
                            }
                            aria-label="Retirer composant"
                            className="text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="bnd-price" className="block font-semibold text-slate-700 mb-1">
                  Prix forfaitaire du Pack (FCFA) * (Valeur séparée :{' '}
                  {formatFCFA(getBundleStandardTotal(bComponents))})
                </label>
                <input
                  id="bnd-price"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={bPrice}
                  onChange={(e) => setBPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBundleOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Enregistrer le Pack
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE NOUVELLE PROMO */}
      {promoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Créer une Campagne / Code Promo
              </h2>
              <button
                type="button"
                onClick={() => setPromoOpen(false)}
                aria-label="Fermer création promo"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePromo} className="p-5 space-y-3 text-xs">
              <div>
                <label htmlFor="pr-name" className="block font-semibold text-slate-700 mb-1">
                  Nom de la campagne *
                </label>
                <input
                  id="pr-name"
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Ex : Promo Rentrée Scolaire -10%"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-code" className="block font-semibold text-slate-700 mb-1">
                    Code Promo POS (optionnel)
                  </label>
                  <input
                    id="pr-code"
                    type="text"
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value)}
                    placeholder="Ex : RENTREE2026"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="pr-scope" className="block font-semibold text-slate-700 mb-1">
                    Cible
                  </label>
                  <select
                    id="pr-scope"
                    value={pScope}
                    onChange={(e) => setPScope(e.target.value as PromoScope)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="ALL">Tout le panier</option>
                    <option value="CATEGORY">Par Catégorie</option>
                    <option value="BRAND">Par Marque</option>
                  </select>
                </div>
              </div>
              {pScope === 'CATEGORY' && (
                <div>
                  <label htmlFor="pr-cat" className="block font-semibold text-slate-700 mb-1">
                    Catégorie ciblée
                  </label>
                  <select
                    id="pr-cat"
                    value={pTarget}
                    onChange={(e) => setPTarget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {pScope === 'BRAND' && (
                <div>
                  <label htmlFor="pr-brand" className="block font-semibold text-slate-700 mb-1">
                    Marque ciblée
                  </label>
                  <input
                    id="pr-brand"
                    type="text"
                    value={pTarget}
                    onChange={(e) => setPTarget(e.target.value)}
                    placeholder="Samsung, Hisense, Nasco..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="pr-type" className="block font-semibold text-slate-700 mb-1">
                    Type remise
                  </label>
                  <select
                    id="pr-type"
                    value={pType}
                    onChange={(e) => setPType(e.target.value as PromoDiscountType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="PERCENT">Pourcentage (%)</option>
                    <option value="FIXED_FCFA">Montant fixe (FCFA)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pr-val" className="block font-semibold text-slate-700 mb-1">
                    Valeur *
                  </label>
                  <input
                    id="pr-val"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={pValue}
                    onChange={(e) => setPValue(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="pr-max" className="block font-semibold text-slate-700 mb-1">
                    Limite usages
                  </label>
                  <input
                    id="pr-max"
                    type="number"
                    min={1}
                    step={1}
                    value={pMaxUses}
                    onChange={(e) => setPMaxUses(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-start" className="block font-semibold text-slate-700 mb-1">
                    Date début
                  </label>
                  <input
                    id="pr-start"
                    type="date"
                    value={pStart}
                    onChange={(e) => setPStart(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="pr-end" className="block font-semibold text-slate-700 mb-1">
                    Date fin
                  </label>
                  <input
                    id="pr-end"
                    type="date"
                    value={pEnd}
                    onChange={(e) => setPEnd(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPromoOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Activer la Campagne
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
