'use client';

import React, { useMemo, useState } from 'react';
import { Printer, Barcode, QrCode, CheckSquare, Square } from 'lucide-react';
import { useStore } from '@/lib/store';
import { formatFCFA } from '@/lib/business-logic';
import { encodeCode128Bars, generateProductQrMatrix } from '@/lib/enterprise-logic';

function Code128Svg({ value, height = 38 }: { value: string; height?: number }) {
  const widths = useMemo(() => encodeCode128Bars(value), [value]);
  const totalUnits = widths.reduce((sum, w) => sum + w, 0);

  const rects: { x: number; w: number }[] = [];
  let cursor = 0;
  for (let i = 0; i < widths.length; i++) {
    const w = widths[i];
    if (i % 2 === 0) {
      rects.push({ x: cursor, w });
    }
    cursor += w;
  }

  return (
    <svg
      viewBox={`0 0 ${totalUnits} ${height}`}
      className="w-full h-10"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Code-barres Code128 ${value}`}
    >
      <rect x={0} y={0} width={totalUnits} height={height} fill="#ffffff" />
      {rects.map((r, idx) => (
        <rect key={idx} x={r.x} y={0} width={r.w} height={height} fill="#0f172a" />
      ))}
    </svg>
  );
}

function ProductQrSvg({ payload }: { payload: string }) {
  const matrix = useMemo(() => generateProductQrMatrix(payload), [payload]);
  const size = matrix.length;
  return (
    <svg
      viewBox={`0 0 ${size + 2} ${size + 2}`}
      className="h-16 w-16 shrink-0"
      role="img"
      aria-label={`QR Code ${payload}`}
    >
      <rect x={0} y={0} width={size + 2} height={size + 2} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width={1} height={1} fill="#0f172a" /> : null
        )
      )}
    </svg>
  );
}

interface LabelEntry {
  id: string;
  productName: string;
  brand: string;
  code: string;
  price: number;
  warrantyMonths: number;
  specs: string[];
  isSerial: boolean;
}

export function LabelStudioView() {
  const { state } = useStore();
  const [labelType, setLabelType] = useState<'STICKER_A4' | 'THERMAL_50X30' | 'SHELF_TAG'>(
    'STICKER_A4'
  );
  const [sourceMode, setSourceMode] = useState<'PRODUCTS' | 'SERIALS'>('PRODUCTS');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    state.products.slice(0, 6).map((p) => p.id)
  );
  const [copiesPerItem, setCopiesPerItem] = useState(1);

  const availableEntries: LabelEntry[] = useMemo(() => {
    if (sourceMode === 'PRODUCTS') {
      return state.products.map((p) => ({
        id: p.id,
        productName: p.name,
        brand: p.brand,
        code: p.sku,
        price: p.standardPrice,
        warrantyMonths: p.warrantyMonths,
        specs: p.specs || [`Garantie ${p.warrantyMonths} mois`],
        isSerial: false,
      }));
    }
    return state.serialUnits
      .filter((u) => u.status === 'EN_STOCK')
      .map((u) => {
        const p = state.products.find((pr) => pr.id === u.productId);
        return {
          id: u.id,
          productName: p?.name || u.productId,
          brand: p?.brand || 'DREAM TELECOM',
          code: u.serialNumber,
          price: p?.standardPrice || 0,
          warrantyMonths: p?.warrantyMonths || 0,
          specs: p?.specs || [],
          isSerial: true,
        };
      });
  }, [sourceMode, state.products, state.serialUnits]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectFirstSix = () => {
    setSelectedIds(availableEntries.slice(0, 6).map((e) => e.id));
  };

  const printableList = useMemo(() => {
    const chosen = availableEntries.filter((e) => selectedIds.includes(e.id));
    const expanded: (LabelEntry & { copyIdx: number })[] = [];
    for (const item of chosen) {
      for (let i = 0; i < copiesPerItem; i++) {
        expanded.push({ ...item, copyIdx: i });
      }
    }
    return expanded;
  }, [availableEntries, selectedIds, copiesPerItem]);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Studio d&apos;Étiquettes Codes-Barres, IMEI &amp; Rayon
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Générez des planches A4, étiquettes thermiques 50×30mm (Code128) et fiches de rayon showroom avec QR Code.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={printableList.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Printer className="h-4 w-4" />
          Imprimer la Planche ({printableList.length} étiquettes)
        </button>
      </div>

      {/* Contrôles Studio (masqués à l'impression) */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('PRODUCTS');
                  setSelectedIds(state.products.slice(0, 6).map((p) => p.id));
                }}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  sourceMode === 'PRODUCTS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Catalogue Produits
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceMode('SERIALS');
                  setSelectedIds(
                    state.serialUnits
                      .filter((u) => u.status === 'EN_STOCK')
                      .slice(0, 6)
                      .map((u) => u.id)
                  );
                }}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  sourceMode === 'SERIALS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Unités S/N &amp; IMEI
              </button>
            </div>
            <button
              type="button"
              onClick={selectFirstSix}
              className="text-emerald-700 font-semibold hover:underline"
            >
              Sélectionner 6
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['STICKER_A4', 'Planche A4', Barcode],
                ['THERMAL_50X30', 'Thermique 50×30', Barcode],
                ['SHELF_TAG', 'Étiquette Rayon', QrCode],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setLabelType(key)}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border p-2.5 text-[11px] font-bold transition-colors ${
                  labelType === key
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label htmlFor="lbl-copies" className="font-semibold text-slate-700">
              Exemplaires par article :
            </label>
            <input
              id="lbl-copies"
              type="number"
              min={1}
              max={12}
              step={1}
              value={copiesPerItem}
              onChange={(e) => setCopiesPerItem(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
              className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-bold"
            />
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
            {availableEntries.map((entry) => {
              const checked = selectedIds.includes(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => toggleItem(entry.id)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-slate-50 ${
                    checked ? 'bg-emerald-50/50' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {checked ? (
                      <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">
                        {entry.productName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">{entry.code}</div>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-slate-800 whitespace-nowrap">
                    {formatFCFA(entry.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Zone Aperçu & Impression */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <span className="text-xs font-bold text-slate-800">
              Aperçu Prêt à l&apos;Impression ({labelType === 'SHELF_TAG' ? 'Fiches Rayon Showroom' : labelType === 'THERMAL_50X30' ? 'Rouleau Thermique 50×30mm' : 'Grille A4 Stickers'})
            </span>
            <span className="font-mono text-xs text-slate-500">
              {printableList.length} étiquette(s)
            </span>
          </div>

          <div className="print-area">
            {printableList.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-400">
                Cochez au moins un produit ou numéro de série à gauche pour générer les étiquettes.
              </div>
            ) : labelType === 'SHELF_TAG' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {printableList.map((item) => (
                  <div
                    key={`${item.id}-${item.copyIdx}`}
                    className="rounded-xl border-2 border-slate-900 bg-white p-4 flex flex-col justify-between gap-3 break-inside-avoid"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          {state.settings.storeName} · {item.brand}
                        </div>
                        <div className="text-sm font-extrabold text-slate-900 leading-snug mt-0.5">
                          {item.productName}
                        </div>
                      </div>
                      <ProductQrSvg payload={`DT:${item.code}`} />
                    </div>

                    <ul className="space-y-1 text-[11px] text-slate-700">
                      {item.specs.slice(0, 4).map((sp, idx) => (
                        <li key={idx} className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                          <span>{sp}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-end justify-between rounded-lg bg-slate-900 px-3 py-2 text-white">
                      <div>
                        <div className="text-[9px] uppercase text-slate-400">Réf. interne</div>
                        <div className="font-mono text-[11px] font-bold">{item.code}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] uppercase text-emerald-400">Prix Boutique</div>
                        <div className="font-mono text-lg font-extrabold tabular-nums">
                          {formatFCFA(item.price)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                className={
                  labelType === 'THERMAL_50X30'
                    ? 'flex flex-col items-center gap-3'
                    : 'grid grid-cols-2 sm:grid-cols-3 gap-3'
                }
              >
                {printableList.map((item) => (
                  <div
                    key={`${item.id}-${item.copyIdx}`}
                    className={`rounded-lg border border-slate-300 bg-white p-2.5 text-center space-y-1 break-inside-avoid ${
                      labelType === 'THERMAL_50X30' ? 'w-[220px]' : ''
                    }`}
                  >
                    <div className="text-[9px] font-extrabold tracking-wide text-slate-900 uppercase">
                      {state.settings.storeName}
                    </div>
                    <div className="truncate text-[10px] font-semibold text-slate-700">
                      {item.productName}
                    </div>
                    <div className="px-1 pt-0.5">
                      <Code128Svg value={item.code} />
                    </div>
                    <div className="font-mono text-[10px] font-bold text-slate-700">
                      {item.isSerial ? `S/N: ${item.code}` : item.code}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-slate-900">
                      {formatFCFA(item.price)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
