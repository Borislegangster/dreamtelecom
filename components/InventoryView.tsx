'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  ArrowLeftRight,
  ClipboardCheck,
  History,
  Barcode,
  X,
  CheckCircle2,
  AlertTriangle,
  Package,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type {
  PhysicalInventoryItem,
  Product,
  ProductCategory,
  ProductImageKey,
  SerialStatus,
  StockLocation,
  TrackingMode,
} from '@/lib/types';
import {
  canSeePurchasePrice,
  formatDateTimeFR,
  formatFCFA,
  getProductStockSummary,
} from '@/lib/business-logic';
import { ProductThumbnail } from './ProductThumbnail';
import { ManagerOverrideModal } from './PinModals';

type InventoryTab = 'CATALOG' | 'TRANSFERS' | 'MOVEMENTS' | 'AUDIT';

const CATEGORIES: ProductCategory[] = [
  'Téléviseurs',
  'Froid & Électroménager',
  'Smartphones',
  'Informatique',
  'Audio',
  'Accessoires',
];

const SERIAL_STATUS_LABELS: Record<SerialStatus, string> = {
  EN_STOCK: 'En stock',
  RESERVE: 'Réservé',
  EN_TRANSIT: 'En transit',
  VENDU: 'Vendu',
  EN_SAV: 'En SAV',
  DEFECTUEUX: 'Défectueux',
};

export function InventoryView() {
  const {
    state,
    currentUser,
    addProduct,
    addSerialUnits,
    adjustStock,
    createStockTransfer,
    confirmStockTransfer,
    recordPhysicalInventory,
  } = useStore();

  const showPA = canSeePurchasePrice(currentUser.role);
  const [tab, setTab] = useState<InventoryTab>('CATALOG');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | ProductCategory>('ALL');

  // Modale nouveau produit
  const [newProdOpen, setNewProdOpen] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodCat, setProdCat] = useState<ProductCategory>('Smartphones');
  const [prodSku, setProdSku] = useState('');
  const [prodImg, setProdImg] = useState<ProductImageKey>('phone');
  const [prodMode, setProdMode] = useState<TrackingMode>('SERIALIZED');
  const [prodPA, setProdPA] = useState(0);
  const [prodPV, setProdPV] = useState(0);
  const [prodFloor, setProdFloor] = useState(0);
  const [prodWholesale, setProdWholesale] = useState(0);
  const [prodWarranty, setProdWarranty] = useState(12);
  const [prodThreshold, setProdThreshold] = useState(2);
  const [prodInitShowroom, setProdInitShowroom] = useState(0);
  const [prodInitWarehouse, setProdInitWarehouse] = useState(0);
  const [prodInitSerials, setProdInitSerials] = useState('');

  // Modale inspecteur S/N / IMEI
  const [inspectProduct, setInspectProduct] = useState<Product | null>(null);
  const [batchSerialInput, setBatchSerialInput] = useState('');
  const [batchLocation, setBatchLocation] = useState<StockLocation>('BOUTIQUE');

  // Override pour réduction manuelle / casse
  const [pendingAdjustment, setPendingAdjustment] = useState<{
    productId: string;
    productName: string;
    location: StockLocation;
    deltaQty?: number;
    serialId?: string;
    serialNumber?: string;
    newSerialStatus?: SerialStatus;
  } | null>(null);

  // Formulaire transfert Boutique <-> Dépôt
  const [trProductId, setTrProductId] = useState(state.products[0]?.id || '');
  const [trFrom, setTrFrom] = useState<StockLocation>('DEPOT');
  const [trTo, setTrTo] = useState<StockLocation>('BOUTIQUE');
  const [trQty, setTrQty] = useState(1);
  const [trSelectedSerials, setTrSelectedSerials] = useState<string[]>([]);
  const [trNote, setTrNote] = useState('');
  const [trError, setTrError] = useState('');

  // Inventaire Physique
  const [auditLocation, setAuditLocation] = useState<StockLocation>('BOUTIQUE');
  const [countedMap, setCountedMap] = useState<Record<string, string>>({});
  const [auditNote, setAuditNote] = useState('');
  const [auditBanner, setAuditBanner] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [state.products, search, catFilter]);

  const trProduct = useMemo(
    () => state.products.find((p) => p.id === trProductId),
    [state.products, trProductId]
  );

  const availableTransferSerials = useMemo(() => {
    if (!trProduct || trProduct.trackingMode !== 'SERIALIZED') return [];
    return state.serialUnits.filter(
      (u) =>
        u.productId === trProduct.id &&
        u.status === 'EN_STOCK' &&
        u.location === trFrom
    );
  }, [trProduct, state.serialUnits, trFrom]);

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodSku.trim()) return;
    const serialList = prodInitSerials
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    addProduct(
      {
        name: prodName.trim(),
        brand: prodBrand.trim() || 'Générique',
        category: prodCat,
        sku: prodSku.trim().toUpperCase(),
        imageKey: prodImg,
        trackingMode: prodMode,
        purchasePrice: Math.max(0, prodPA),
        standardPrice: Math.max(0, prodPV),
        floorPrice: Math.max(0, prodFloor),
        wholesalePrice: Math.max(0, prodWholesale),
        warrantyMonths: Math.max(0, prodWarranty),
        lowStockThreshold: Math.max(0, prodThreshold),
        qtyShowroom: prodMode === 'QUANTITY' ? Math.max(0, prodInitShowroom) : 0,
        qtyWarehouse: prodMode === 'QUANTITY' ? Math.max(0, prodInitWarehouse) : 0,
      },
      serialList,
      'BOUTIQUE'
    );

    setNewProdOpen(false);
    setProdName('');
    setProdBrand('');
    setProdSku('');
    setProdInitSerials('');
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setTrError('');
    if (!trProduct) return;
    if (trFrom === trTo) {
      setTrError("L'emplacement source et l'emplacement destination doivent être différents.");
      return;
    }
    if (trProduct.trackingMode === 'SERIALIZED') {
      if (trSelectedSerials.length === 0) {
        setTrError('Sélectionnez au moins un numéro de série à transférer.');
        return;
      }
      createStockTransfer({
        productId: trProduct.id,
        fromLocation: trFrom,
        toLocation: trTo,
        quantity: trSelectedSerials.length,
        serialNumbers: trSelectedSerials,
        note: trNote,
      });
      setTrSelectedSerials([]);
      setTrNote('');
    } else {
      const avail = trFrom === 'BOUTIQUE' ? trProduct.qtyShowroom : trProduct.qtyWarehouse;
      if (trQty <= 0 || trQty > avail) {
        setTrError(`Quantité invalide (disponible sur ${trFrom} : ${avail}).`);
        return;
      }
      createStockTransfer({
        productId: trProduct.id,
        fromLocation: trFrom,
        toLocation: trTo,
        quantity: trQty,
        note: trNote,
      });
      setTrQty(1);
      setTrNote('');
    }
  };

  const auditRows: PhysicalInventoryItem[] = useMemo(() => {
    return state.products.map((p) => {
      const summary = getProductStockSummary(p, state.serialUnits);
      const expectedQty = auditLocation === 'BOUTIQUE' ? summary.showroom : summary.warehouse;
      const raw = countedMap[p.id];
      const countedQty =
        raw === undefined || raw === '' ? expectedQty : Math.max(0, Math.floor(Number(raw) || 0));
      const varianceQty = countedQty - expectedQty;
      return {
        productId: p.id,
        productName: p.name,
        expectedQty,
        countedQty,
        varianceQty,
        unitPurchasePrice: p.purchasePrice,
        varianceValueFCFA: varianceQty * p.purchasePrice,
      };
    });
  }, [state.products, state.serialUnits, auditLocation, countedMap]);

  const totalAuditVarianceUnits = auditRows.reduce((s, r) => s + r.varianceQty, 0);
  const totalAuditVarianceFCFA = auditRows.reduce((s, r) => s + r.varianceValueFCFA, 0);

  const handleSaveAudit = (applyAdjustments: boolean) => {
    recordPhysicalInventory(
      {
        location: auditLocation,
        items: auditRows,
        totalVarianceUnits: totalAuditVarianceUnits,
        totalVarianceValueFCFA: totalAuditVarianceFCFA,
        note: auditNote.trim() || `Inventaire physique ${auditLocation}`,
      },
      applyAdjustments
    );
    setCountedMap({});
    setAuditNote('');
    setAuditBanner(
      applyAdjustments
        ? "Rapport d'inventaire enregistré et écarts appliqués sur les quantités."
        : "Rapport d'écart d'inventaire généré pour le Patron."
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Catalogue &amp; Gestion de Stock (Boutique / Dépôt)
          </h1>
          <p className="text-sm text-slate-500">
            Double suivi (Numéros de série/IMEI &amp; Quantité), 4 niveaux de prix, transferts internes et inventaire physique
          </p>
        </div>

        <button
          type="button"
          onClick={() => setNewProdOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nouveau Produit
        </button>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        {(
          [
            ['CATALOG', 'Catalogue & S/N', Package],
            ['TRANSFERS', `Transferts Boutique/Dépôt (${state.stockTransfers.filter((t) => t.status === 'EN_ATTENTE').length})`, ArrowLeftRight],
            ['MOVEMENTS', 'Journal Mouvements', History],
            ['AUDIT', 'Inventaire Physique', ClipboardCheck],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* ONGLET 1 : CATALOGUE */}
      {tab === 'CATALOG' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer par nom, marque ou SKU..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filtrer par catégorie"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'ALL' | ProductCategory)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Toutes catégories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Article / SKU</th>
                    <th className="px-4 py-3 font-semibold">Mode / Garantie</th>
                    {showPA && <th className="px-4 py-3 text-right font-semibold">Prix Achat (PA)</th>}
                    <th className="px-4 py-3 text-right font-semibold">Prix Vente (PV)</th>
                    <th className="px-4 py-3 text-right font-semibold">Plancher / Gros</th>
                    <th className="px-4 py-3 text-right font-semibold">Boutique / Dépôt</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((product) => {
                    const st = getProductStockSummary(product, state.serialUnits);
                    return (
                      <tr key={product.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <ProductThumbnail imageKey={product.imageKey} alt={product.name} size="sm" />
                            <div>
                              <div className="font-semibold text-slate-900">{product.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {product.brand} · {product.category} ·{' '}
                                <span className="font-mono">{product.sku}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium text-slate-800">
                            {product.trackingMode === 'SERIALIZED' ? 'Numéro de Série / IMEI' : 'Quantité simple'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Garantie : {product.warrantyMonths > 0 ? `${product.warrantyMonths} mois` : 'Aucune'}
                          </div>
                        </td>
                        {showPA && (
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {formatFCFA(product.purchasePrice)}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatFCFA(product.standardPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="text-amber-700 font-semibold">
                            {formatFCFA(product.floorPrice)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Gros : {formatFCFA(product.wholesalePrice)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div
                            className={`font-bold ${
                              st.isLowStock ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {st.totalAvailable} dispo{' '}
                            {st.isLowStock && <AlertTriangle className="inline h-3.5 w-3.5 ml-0.5" />}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Bout: {st.showroom} · Dép: {st.warehouse}
                            {st.reserved > 0 ? ` · Rés: ${st.reserved}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {product.trackingMode === 'SERIALIZED' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setInspectProduct(product);
                                setBatchSerialInput('');
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                            >
                              <Barcode className="h-3.5 w-3.5" />
                              Gérer S/N ({st.totalAvailable})
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAdjustment({
                                  productId: product.id,
                                  productName: product.name,
                                  location: 'BOUTIQUE',
                                  deltaQty: -1,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              Déclarer casse (-1)
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ONGLET 2 : TRANSFERTS BOUTIQUE <-> DÉPÔT */}
      {tab === 'TRANSFERS' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateTransfer}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              Nouveau Bon de Transfert Interne
            </h2>
            <div>
              <label htmlFor="tr-prod" className="block text-xs font-semibold text-slate-700 mb-1">
                Produit à transférer
              </label>
              <select
                id="tr-prod"
                value={trProductId}
                onChange={(e) => {
                  setTrProductId(e.target.value);
                  setTrSelectedSerials([]);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.trackingMode === 'SERIALIZED' ? 'S/N' : 'Qté'})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tr-from" className="block text-xs font-semibold text-slate-700 mb-1">
                  Origine
                </label>
                <select
                  id="tr-from"
                  value={trFrom}
                  onChange={(e) => {
                    const val = e.target.value as StockLocation;
                    setTrFrom(val);
                    setTrTo(val === 'DEPOT' ? 'BOUTIQUE' : 'DEPOT');
                    setTrSelectedSerials([]);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="DEPOT">Dépôt / Magasin</option>
                  <option value="BOUTIQUE">Boutique Ancien 3ème</option>
                </select>
              </div>
              <div>
                <label htmlFor="tr-to" className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination
                </label>
                <select
                  id="tr-to"
                  value={trTo}
                  onChange={(e) => setTrTo(e.target.value as StockLocation)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="BOUTIQUE">Boutique Ancien 3ème</option>
                  <option value="DEPOT">Dépôt / Magasin</option>
                </select>
              </div>
            </div>

            {trProduct?.trackingMode === 'SERIALIZED' ? (
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sélectionner les S/N disponibles sur {trFrom} ({availableTransferSerials.length})
                </span>
                {availableTransferSerials.length === 0 ? (
                  <p className="text-xs text-amber-700">
                    Aucune unité disponible sur cet emplacement.
                  </p>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1 rounded-lg border border-slate-200 p-2">
                    {availableTransferSerials.map((u) => {
                      const checked = trSelectedSerials.includes(u.serialNumber);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTrSelectedSerials((prev) =>
                                checked
                                  ? prev.filter((s) => s !== u.serialNumber)
                                  : [...prev, u.serialNumber]
                              )
                            }
                          />
                          <span className="font-mono font-semibold text-slate-800">
                            {u.serialNumber}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="tr-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantité à transférer (dispo :{' '}
                  {trFrom === 'BOUTIQUE' ? trProduct?.qtyShowroom : trProduct?.qtyWarehouse})
                </label>
                <input
                  id="tr-qty"
                  type="number"
                  min={1}
                  value={trQty}
                  onChange={(e) => setTrQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
            )}

            <div>
              <label htmlFor="tr-note" className="block text-xs font-semibold text-slate-700 mb-1">
                Motif / Note
              </label>
              <input
                id="tr-note"
                type="text"
                value={trNote}
                onChange={(e) => setTrNote(e.target.value)}
                placeholder="Ex : Réassortiment vitrine du matin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            {trError && (
              <p className="text-xs font-semibold text-red-600" role="alert">
                {trError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Créer Bon de Transfert
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-bold text-slate-900">
                Historique des Bons de Transfert
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {state.stockTransfers.map((tr) => (
                <div key={tr.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {tr.reference}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          tr.status === 'CONFIRME' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {tr.status === 'CONFIRME' ? 'Confirmé' : 'En attente de réception'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 mt-1">
                      {tr.quantity}x {tr.productName} ({tr.fromLocation} → {tr.toLocation})
                    </div>
                    {tr.serialNumbers && tr.serialNumbers.length > 0 && (
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        S/N : {tr.serialNumbers.join(', ')}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Créé par {tr.createdBy} le {formatDateTimeFR(tr.date)}
                      {tr.confirmedBy ? ` · Validé par ${tr.confirmedBy}` : ''}
                    </div>
                  </div>
                  {tr.status === 'EN_ATTENTE' && (
                    <button
                      type="button"
                      onClick={() => confirmStockTransfer(tr.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmer réception
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ONGLET 3 : JOURNAL DES MOUVEMENTS */}
      {tab === 'MOVEMENTS' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date &amp; Heure</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Article / S/N</th>
                  <th className="px-4 py-3 text-right font-semibold">Qté</th>
                  <th className="px-4 py-3 font-semibold">Opérateur &amp; Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.stockMovements.map((mv) => (
                  <tr key={mv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {formatDateTimeFR(mv.date)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {mv.type}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{mv.productName}</div>
                      {mv.serialNumbers && mv.serialNumbers.length > 0 && (
                        <div className="font-mono text-[11px] text-slate-500">
                          S/N : {mv.serialNumbers.join(', ')}
                        </div>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        mv.quantity > 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{mv.userName}</div>
                      <div className="text-[11px] text-slate-500">{mv.note}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ONGLET 4 : INVENTAIRE PHYSIQUE */}
      {tab === 'AUDIT' && (
        <div className="space-y-4">
          {auditBanner && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
              {auditBanner}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <label htmlFor="audit-loc" className="text-xs font-semibold text-slate-700">
                Zone inventoriée :
              </label>
              <select
                id="audit-loc"
                value={auditLocation}
                onChange={(e) => {
                  setAuditLocation(e.target.value as StockLocation);
                  setCountedMap({});
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <option value="BOUTIQUE">Boutique Ancien Troisième</option>
                <option value="DEPOT">Dépôt / Magasin</option>
              </select>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div>
                Écart unités :{' '}
                <strong
                  className={`font-mono ${
                    totalAuditVarianceUnits < 0
                      ? 'text-red-700'
                      : totalAuditVarianceUnits > 0
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {totalAuditVarianceUnits > 0
                    ? `+${totalAuditVarianceUnits}`
                    : totalAuditVarianceUnits}
                </strong>
              </div>
              {showPA && (
                <div>
                  Écart valorisé (PA) :{' '}
                  <strong
                    className={`font-mono ${
                      totalAuditVarianceFCFA < 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatFCFA(totalAuditVarianceFCFA)}
                  </strong>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Produit</th>
                    <th className="px-4 py-3 text-right font-semibold">Stock Théorique</th>
                    <th className="px-4 py-3 text-right font-semibold">Quantité Comptée</th>
                    <th className="px-4 py-3 text-right font-semibold">Écart Unités</th>
                    {showPA && (
                      <th className="px-4 py-3 text-right font-semibold">Écart Valeur (PA)</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditRows.map((row) => (
                    <tr key={row.productId} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {row.productName}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.expectedQty}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Quantité comptée pour ${row.productName}`}
                          value={countedMap[row.productId] ?? String(row.expectedQty)}
                          onChange={(e) =>
                            setCountedMap((prev) => ({
                              ...prev,
                              [row.productId]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-md border border-slate-300 px-2.5 py-1 text-right font-mono text-xs font-bold text-slate-900"
                        />
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                          row.varianceQty < 0
                            ? 'text-red-700'
                            : row.varianceQty > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {row.varianceQty > 0 ? `+${row.varianceQty}` : row.varianceQty}
                      </td>
                      {showPA && (
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                            row.varianceValueFCFA < 0 ? 'text-red-700' : 'text-slate-700'
                          }`}
                        >
                          {formatFCFA(row.varianceValueFCFA)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={auditNote}
                onChange={(e) => setAuditNote(e.target.value)}
                placeholder="Note d'inventaire (ex: Comptage fin de semaine avec Magasinier)..."
                className="flex-1 min-w-[240px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveAudit(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Générer Rapport Patron seul
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAudit(true)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Enregistrer &amp; Ajuster Stock
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE NOUVEAU PRODUIT */}
      {newProdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Ajouter un Produit au Catalogue</h2>
              <button
                type="button"
                onClick={() => setNewProdOpen(false)}
                aria-label="Fermer nouveau produit"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProduct} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Nom du produit *</label>
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="Ex : Climatiseur Split Midea 1.5 CV Inverter"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Marque *</label>
                  <input
                    type="text"
                    required
                    value={prodBrand}
                    onChange={(e) => setProdBrand(e.target.value)}
                    placeholder="Samsung, Hisense, Midea..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code SKU / Barre *</label>
                  <input
                    type="text"
                    required
                    value={prodSku}
                    onChange={(e) => setProdSku(e.target.value)}
                    placeholder="DT-AC-MID15"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Catégorie</label>
                  <select
                    value={prodCat}
                    onChange={(e) => setProdCat(e.target.value as ProductCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mode de suivi</label>
                  <select
                    value={prodMode}
                    onChange={(e) => setProdMode(e.target.value as TrackingMode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="SERIALIZED">Numéro de Série / IMEI</option>
                    <option value="QUANTITY">Quantité simple</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visuel catalogue</label>
                  <select
                    value={prodImg}
                    onChange={(e) => setProdImg(e.target.value as ProductImageKey)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="tv">Téléviseur</option>
                    <option value="freezer">Froid / Congélateur</option>
                    <option value="phone">Smartphone</option>
                    <option value="laptop">Ordinateur Portable</option>
                    <option value="speaker">Audio / Enceinte</option>
                    <option value="stabilizer">Stabilisateur / Énergie</option>
                    <option value="accessory">Accessoire</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Garantie (mois)</label>
                  <input
                    type="number"
                    min={0}
                    value={prodWarranty}
                    onChange={(e) => setProdWarranty(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-200 pt-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prix Achat (PA)</label>
                  <input
                    type="number"
                    min={0}
                    value={prodPA}
                    onChange={(e) => setProdPA(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prix Vente (PV) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodPV}
                    onChange={(e) => setProdPV(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prix Plancher *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodFloor}
                    onChange={(e) => setProdFloor(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prix de Gros</label>
                  <input
                    type="number"
                    min={0}
                    value={prodWholesale}
                    onChange={(e) => setProdWholesale(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </div>
              </div>

              {prodMode === 'SERIALIZED' ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Numéros de Série / IMEI initiaux (un par ligne ou séparés par virgule)
                  </label>
                  <textarea
                    rows={3}
                    value={prodInitSerials}
                    onChange={(e) => setProdInitSerials(e.target.value)}
                    placeholder="Ex: SN-2026-001, SN-2026-002"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Stock Boutique</label>
                    <input
                      type="number"
                      min={0}
                      value={prodInitShowroom}
                      onChange={(e) => setProdInitShowroom(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Stock Dépôt</label>
                    <input
                      type="number"
                      min={0}
                      value={prodInitWarehouse}
                      onChange={(e) => setProdInitWarehouse(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Seuil alerte</label>
                    <input
                      type="number"
                      min={0}
                      value={prodThreshold}
                      onChange={(e) => setProdThreshold(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewProdOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-5 py-2 font-bold text-white hover:bg-slate-800"
                >
                  Enregistrer le Produit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE GESTION DES NUMÉROS DE SÉRIE / IMEI */}
      {inspectProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Suivi des Numéros de Série / IMEI
                </h2>
                <p className="text-xs text-slate-500">{inspectProduct.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectProduct(null)}
                aria-label="Fermer gestion S/N"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Ajout rapide de S/N */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Scanner / ajouter de nouveaux S/N ou IMEI
                  </span>
                  <select
                    value={batchLocation}
                    onChange={(e) => setBatchLocation(e.target.value as StockLocation)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="BOUTIQUE">Boutique Ancien 3ème</option>
                    <option value="DEPOT">Dépôt / Magasin</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={batchSerialInput}
                    onChange={(e) => setBatchSerialInput(e.target.value)}
                    placeholder="Saisir un ou plusieurs S/N séparés par des virgules..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const list = batchSerialInput
                        .split(/[\n,;]+/)
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (list.length > 0) {
                        addSerialUnits(inspectProduct.id, list, batchLocation);
                        setBatchSerialInput('');
                      }
                    }}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    Ajouter S/N
                  </button>
                </div>
              </div>

              {/* Liste des unités */}
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                {state.serialUnits
                  .filter((u) => u.productId === inspectProduct.id)
                  .map((u) => (
                    <div
                      key={u.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-mono font-bold text-slate-900">{u.serialNumber}</div>
                        <div className="text-[11px] text-slate-500">
                          {u.location === 'BOUTIQUE' ? 'Boutique' : 'Dépôt'}
                          {u.invoiceNumber ? ` · Facture ${u.invoiceNumber} (${u.customerName})` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold ${
                            u.status === 'EN_STOCK'
                              ? 'text-emerald-700'
                              : u.status === 'RESERVE'
                              ? 'text-amber-700'
                              : u.status === 'DEFECTUEUX' || u.status === 'EN_SAV'
                              ? 'text-red-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {SERIAL_STATUS_LABELS[u.status]}
                        </span>
                        {u.status === 'EN_STOCK' && (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAdjustment({
                                productId: inspectProduct.id,
                                productName: inspectProduct.name,
                                location: u.location,
                                serialId: u.id,
                                serialNumber: u.serialNumber,
                                newSerialStatus: 'DEFECTUEUX',
                              })
                            }
                            className="rounded border border-red-200 px-2 py-0.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
                          >
                            Déclarer défectueux
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE PIN GÉRANT POUR RÉDUCTION / CASSE STOCK */}
      <ManagerOverrideModal
        open={pendingAdjustment !== null}
        title="Validation Gérant — Réduction manuelle / Casse stock"
        description={
          pendingAdjustment?.serialNumber
            ? `Déclarer le numéro de série ${pendingAdjustment.serialNumber} (${pendingAdjustment.productName}) comme DÉFECTUEUX ?`
            : `Réduire manuellement le stock de ${pendingAdjustment?.productName} (Casse / Perte) ?`
        }
        onCancel={() => setPendingAdjustment(null)}
        onApprove={(approver, reason) => {
          if (pendingAdjustment) {
            adjustStock({
              productId: pendingAdjustment.productId,
              location: pendingAdjustment.location,
              deltaQty: pendingAdjustment.deltaQty,
              serialId: pendingAdjustment.serialId,
              newSerialStatus: pendingAdjustment.newSerialStatus,
              type: 'CASSE_PERTE',
              reason,
              approvedBy: approver,
            });
          }
          setPendingAdjustment(null);
        }}
      />
    </div>
  );
}
