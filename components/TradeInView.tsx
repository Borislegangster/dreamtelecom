'use client';

import React, { useState } from 'react';
import {
  Repeat,
  Plus,
  Printer,
  ShieldCheck,
  Smartphone,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { TradeInGrade, TradeInRecord } from '@/lib/types';
import { formatDateTimeFR, formatFCFA } from '@/lib/business-logic';

const GRADES: TradeInGrade[] = [
  'Grade A - Comme neuf',
  'Grade B - Bon état',
  'Grade C - Usure visible',
];

export function TradeInView() {
  const { state, activeBranchForTransaction, createTradeIn } = useStore();

  const [formOpen, setFormOpen] = useState(false);
  const [deviceModel, setDeviceModel] = useState('');
  const [brand, setBrand] = useState('Apple');
  const [storageSpecs, setStorageSpecs] = useState('128 Go · Débloqué');
  const [imeiOrSerial, setImeiOrSerial] = useState('');
  const [conditionGrade, setConditionGrade] = useState<TradeInGrade>('Grade B - Bon état');
  const [batteryHealthPct, setBatteryHealthPct] = useState(85);
  const [screenOk, setScreenOk] = useState(true);
  const [biometricsOk, setBiometricsOk] = useState(true);
  const [cameraOk, setCameraOk] = useState(true);
  const [chargingPortOk, setChargingPortOk] = useState(true);
  const [icloudFrpUnlocked, setIcloudFrpUnlocked] = useState(true);
  const [agreedValueFCFA, setAgreedValueFCFA] = useState(150000);
  const [resalePriceFCFA, setResalePriceFCFA] = useState(195000);
  const [sellerFullName, setSellerFullName] = useState('');
  const [sellerPhone, setSellerPhone] = useState('+237 6');
  const [sellerQuartier, setSellerQuartier] = useState('Douala');
  const [sellerCniNumber, setSellerCniNumber] = useState('');
  const [sellerIdPhotoDataUrl, setSellerIdPhotoDataUrl] = useState<string | undefined>(undefined);
  const [directPurchase, setDirectPurchase] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const [attestationToPrint, setAttestationToPrint] = useState<TradeInRecord | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSellerIdPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!imeiOrSerial.trim() || imeiOrSerial.trim().length < 6) {
      setFormError('Le numéro IMEI / Numéro de Série est obligatoire (min. 6 caractères).');
      return;
    }
    if (!sellerCniNumber.trim()) {
      setFormError('Le numéro de CNI ou Passeport du cédant est obligatoire (conformité Police).');
      return;
    }
    if (!icloudFrpUnlocked) {
      setFormError(
        'Refus sécurité : impossible de reprendre un appareil avec compte iCloud / Google FRP verrouillé.'
      );
      return;
    }
    const created = createTradeIn(
      {
        branchId: activeBranchForTransaction,
        deviceModel: deviceModel.trim(),
        brand: brand.trim(),
        storageSpecs: storageSpecs.trim(),
        imeiOrSerial: imeiOrSerial.trim(),
        conditionGrade,
        batteryHealthPct,
        checklist: {
          screenOk,
          biometricsOk,
          cameraOk,
          chargingPortOk,
          icloudFrpUnlocked,
        },
        agreedValueFCFA,
        resalePriceFCFA,
        sellerFullName: sellerFullName.trim(),
        sellerPhone: sellerPhone.trim(),
        sellerQuartier: sellerQuartier.trim(),
        sellerCniNumber: sellerCniNumber.trim(),
        sellerIdPhotoDataUrl,
        notes: notes.trim() || undefined,
      },
      directPurchase
    );
    setDeviceModel('');
    setImeiOrSerial('');
    setSellerFullName('');
    setSellerCniNumber('');
    setSellerIdPhotoDataUrl(undefined);
    setNotes('');
    setFormOpen(false);
    setAttestationToPrint(created);
  };

  const availableForPos = state.tradeIns.filter((t) => t.status === 'DISPONIBLE_POUR_VENTE');

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reprise / Troc &amp; Appareils d&apos;Occasion
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Évaluation technique IMEI, Fiche de Police (CNI obligatoire), Attestation de Cession et déduction directe au POS.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Nouvelle Reprise / Troc
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Reprises Enregistrées</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
            {state.tradeIns.length}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold text-emerald-800">
            Disponibles à déduire au POS (Troc)
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-900">
            {availableForPos.length}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            Valeur cumulée : {formatFCFA(availableForPos.reduce((s, t) => s + t.agreedValueFCFA, 0))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Stock Occasion / Reprise en Vitrine</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
            {state.products.filter((p) => p.isSecondHand).length} réf.
          </div>
        </div>
      </div>

      {/* Liste des reprises */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Réf. &amp; Date</th>
                <th className="px-4 py-3 font-semibold">Appareil &amp; IMEI / S/N</th>
                <th className="px-4 py-3 font-semibold">État &amp; Contrôle</th>
                <th className="px-4 py-3 font-semibold">Cédant &amp; CNI (Police)</th>
                <th className="px-4 py-3 text-right font-semibold">Reprise / Revente</th>
                <th className="px-4 py-3 font-semibold">Statut</th>
                <th className="px-4 py-3 text-right font-semibold">Document</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.tradeIns.map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-mono font-bold text-slate-900">{tr.reference}</div>
                    <div className="text-[11px] text-slate-500">{formatDateTimeFR(tr.date)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                      {tr.deviceModel}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600">
                      IMEI : {tr.imeiOrSerial} · {tr.storageSpecs}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{tr.conditionGrade}</div>
                    <div className="text-[11px] text-slate-500">
                      Batterie {tr.batteryHealthPct}% · iCloud/FRP :{' '}
                      <span className="text-emerald-700 font-semibold">Débloqué</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{tr.sellerFullName}</div>
                    <div className="font-mono text-[11px] text-slate-600">
                      CNI : {tr.sellerCniNumber} · {tr.sellerPhone}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                    <div className="font-bold text-slate-900">{formatFCFA(tr.agreedValueFCFA)}</div>
                    <div className="text-[11px] text-emerald-700">
                      Revente : {formatFCFA(tr.resalePriceFCFA)}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 text-[11px] font-bold ${
                        tr.status === 'DISPONIBLE_POUR_VENTE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : tr.status === 'APPLIQUE_VENTE'
                          ? 'bg-slate-200 text-slate-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {tr.status === 'DISPONIBLE_POUR_VENTE'
                        ? 'Prêt pour Troc POS'
                        : tr.status === 'APPLIQUE_VENTE'
                        ? `Déduit (${tr.appliedInvoiceNumber})`
                        : 'Rachat direct'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setAttestationToPrint(tr)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Attestation
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODALE NOUVELLE ÉVALUATION REPRISE / TROC */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tradein-modal-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 id="tradein-modal-title" className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Repeat className="h-4 w-4 text-emerald-600" />
                Évaluation Reprise / Troc &amp; Fiche de Police (CNI)
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fermer fenêtre reprise"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="ti-model" className="block font-semibold text-slate-700 mb-1">
                    Modèle de l&apos;appareil *
                  </label>
                  <input
                    id="ti-model"
                    type="text"
                    required
                    value={deviceModel}
                    onChange={(e) => setDeviceModel(e.target.value)}
                    placeholder="Ex : iPhone 13 Pro 256Go Graphite"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="ti-brand" className="block font-semibold text-slate-700 mb-1">
                    Marque *
                  </label>
                  <input
                    id="ti-brand"
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ti-imei" className="block font-semibold text-slate-700 mb-1">
                    IMEI / Numéro de Série *
                  </label>
                  <input
                    id="ti-imei"
                    type="text"
                    required
                    value={imeiOrSerial}
                    onChange={(e) => setImeiOrSerial(e.target.value)}
                    placeholder="35XXXXXXXXXXXXX"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="ti-specs" className="block font-semibold text-slate-700 mb-1">
                    Capacité / Specs
                  </label>
                  <input
                    id="ti-specs"
                    type="text"
                    value={storageSpecs}
                    onChange={(e) => setStorageSpecs(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="ti-bat" className="block font-semibold text-slate-700 mb-1">
                    Santé Batterie (%)
                  </label>
                  <input
                    id="ti-bat"
                    type="number"
                    min={10}
                    max={100}
                    step={1}
                    value={batteryHealthPct}
                    onChange={(e) => setBatteryHealthPct(Math.min(100, Math.max(10, Number(e.target.value) || 80)))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ti-grade" className="block font-semibold text-slate-700 mb-1">
                    Grade Esthétique
                  </label>
                  <select
                    id="ti-grade"
                    value={conditionGrade}
                    onChange={(e) => setConditionGrade(e.target.value as TradeInGrade)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ti-val" className="block font-semibold text-slate-700 mb-1">
                    Valeur de Reprise (FCFA) *
                  </label>
                  <input
                    id="ti-val"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={agreedValueFCFA}
                    onChange={(e) => setAgreedValueFCFA(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="ti-resale" className="block font-semibold text-slate-700 mb-1">
                    Prix Revente Occasion (FCFA) *
                  </label>
                  <input
                    id="ti-resale"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={resalePriceFCFA}
                    onChange={(e) => setResalePriceFCFA(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              {/* Checklist fonctionnelle */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="font-bold text-slate-800">Contrôle Technique Fonctionnel</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    ['Écran / Tactile OK', screenOk, setScreenOk],
                    ['FaceID / TouchID OK', biometricsOk, setBiometricsOk],
                    ['Caméras Avant/Arrière OK', cameraOk, setCameraOk],
                    ['Port de charge OK', chargingPortOk, setChargingPortOk],
                    ['iCloud / FRP Débloqué *', icloudFrpUnlocked, setIcloudFrpUnlocked],
                  ].map(([label, val, setter]) => (
                    <label
                      key={label as string}
                      className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={val as boolean}
                        onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                      />
                      <span>{label as string}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Conformité Anti-Vol / Fiche de Police */}
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
                <div className="font-bold text-amber-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  Conformité Anti-Vol (Fiche de Police — Pièce d&apos;Identité Obligatoire)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ti-seller" className="block font-semibold text-slate-700 mb-1">
                      Nom complet du cédant *
                    </label>
                    <input
                      id="ti-seller"
                      type="text"
                      required
                      value={sellerFullName}
                      onChange={(e) => setSellerFullName(e.target.value)}
                      placeholder="Nom & Prénoms sur la CNI"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="ti-cni" className="block font-semibold text-slate-700 mb-1">
                      N° CNI / Passeport *
                    </label>
                    <input
                      id="ti-cni"
                      type="text"
                      required
                      value={sellerCniNumber}
                      onChange={(e) => setSellerCniNumber(e.target.value)}
                      placeholder="Ex : LT-048291032"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="ti-phone" className="block font-semibold text-slate-700 mb-1">
                      Téléphone *
                    </label>
                    <input
                      id="ti-phone"
                      type="text"
                      required
                      value={sellerPhone}
                      onChange={(e) => setSellerPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="ti-quartier" className="block font-semibold text-slate-700 mb-1">
                      Quartier de résidence *
                    </label>
                    <input
                      id="ti-quartier"
                      type="text"
                      required
                      value={sellerQuartier}
                      onChange={(e) => setSellerQuartier(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="ti-photo" className="block font-semibold text-slate-700 mb-1">
                    Scan / Photo CNI (optionnel)
                  </label>
                  <input
                    id="ti-photo"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="block w-full text-[11px] text-slate-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={directPurchase}
                    onChange={(e) => setDirectPurchase(e.target.checked)}
                  />
                  <span>Rachat cash direct (au lieu d&apos;une déduction Troc au POS)</span>
                </label>
              </div>

              {formError && (
                <p className="font-semibold text-red-600 flex items-center gap-1" role="alert">
                  <AlertTriangle className="h-4 w-4" />
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Valider Reprise &amp; Entrer en Stock Occasion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ATTESTATION DE CESSION / REPRISE IMPRIMABLE */}
      {attestationToPrint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-bold text-slate-900">
                Attestation de Cession / Reprise — {attestationToPrint.reference}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer Attestation
                </button>
                <button
                  type="button"
                  onClick={() => setAttestationToPrint(null)}
                  aria-label="Fermer Attestation"
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="print-area p-8 text-xs space-y-5 leading-relaxed">
              <div className="flex justify-between border-b border-slate-300 pb-4">
                <div>
                  <div className="text-lg font-extrabold">{state.settings.storeName}</div>
                  <div className="text-slate-600">{state.settings.address}</div>
                  <div className="text-slate-500">
                    NIU : {state.settings.niu} · RCCM : {state.settings.rccm}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-900">ATTESTATION DE CESSION / REPRISE</div>
                  <div className="font-mono text-sm font-bold">{attestationToPrint.reference}</div>
                  <div className="text-slate-500">{formatDateTimeFR(attestationToPrint.date)}</div>
                </div>
              </div>

              <p className="text-slate-800">
                Je soussigné(e) <strong>{attestationToPrint.sellerFullName}</strong>, titulaire de la
                CNI / Passeport n° <strong className="font-mono">{attestationToPrint.sellerCniNumber}</strong>,
                domicilié(e) au quartier <strong>{attestationToPrint.sellerQuartier}</strong> (Tél.{' '}
                <strong>{attestationToPrint.sellerPhone}</strong>), déclare sur l&apos;honneur être
                le/la propriétaire légitime de l&apos;appareil désigné ci-dessous et le céder libre
                de tout gage, vol ou blocage iCloud/FRP à l&apos;établissement{' '}
                <strong>{state.settings.storeName}</strong> :
              </p>

              <div className="rounded-lg border border-slate-300 p-4 grid grid-cols-2 gap-2.5 bg-slate-50">
                <div>
                  <span className="text-slate-500">Modèle :</span>{' '}
                  <strong>{attestationToPrint.deviceModel}</strong>
                </div>
                <div>
                  <span className="text-slate-500">IMEI / S/N :</span>{' '}
                  <strong className="font-mono">{attestationToPrint.imeiOrSerial}</strong>
                </div>
                <div>
                  <span className="text-slate-500">État / Batterie :</span>{' '}
                  <strong>
                    {attestationToPrint.conditionGrade} ({attestationToPrint.batteryHealthPct}%)
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Valeur de reprise convenue :</span>{' '}
                  <strong className="font-mono text-emerald-700">
                    {formatFCFA(attestationToPrint.agreedValueFCFA)}
                  </strong>
                </div>
              </div>

              <p className="text-[11px] text-slate-600">
                Le cédant assume l&apos;entière responsabilité légale et pénale quant à l&apos;origine
                licite de cet équipement devant les autorités compétentes de la République du Cameroun.
              </p>

              <div className="grid grid-cols-2 gap-8 pt-10 text-center text-[11px] text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  Signature du Cédant (Lu et approuvé)
                  <div className="font-semibold mt-0.5">{attestationToPrint.sellerFullName}</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  Cachet &amp; Signature {state.settings.storeName}
                  <div className="font-semibold mt-0.5">{attestationToPrint.recordedBy}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
