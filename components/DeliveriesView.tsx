'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Truck,
  Plus,
  Printer,
  PenTool,
  CheckCircle2,
  MapPin,
  Phone,
  X,
  Eraser,
  Banknote,
  MessageCircle,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type {
  DeliveryMode,
  DeliveryOrder,
  DeliveryStatus,
  FeeBillingMode,
} from '@/lib/types';
import { formatDateFR, formatDateTimeFR, formatFCFA } from '@/lib/business-logic';
import { buildCustomWhatsAppLink, renderWhatsAppTemplate } from '@/lib/enterprise-logic';

const STATUS_COLUMNS: { key: DeliveryStatus; label: string; tone: string }[] = [
  { key: 'A_PREPARER', label: 'À préparer', tone: 'border-slate-300 bg-slate-50' },
  { key: 'EN_ROUTE', label: 'En route', tone: 'border-amber-300 bg-amber-50/50' },
  { key: 'LIVRE_INSTALLE', label: 'Livré / Installé', tone: 'border-emerald-300 bg-emerald-50/50' },
  { key: 'ECHEC_REPORTE', label: 'Échec / Reporté', tone: 'border-red-300 bg-red-50/50' },
];

const DOUALA_QUARTIERS = [
  'Bonapriso',
  'Akwa',
  'Makepe',
  'Logpom',
  'Bonabéri',
  'Kotto',
  'Bonamoussadi',
  'Deido',
  'Ndokotti',
  'Bépanda',
  'Ancien 3ème',
];

export function DeliveriesView() {
  const {
    state,
    effectiveBranchId,
    activeBranchForTransaction,
    createDeliveryOrder,
    updateDeliveryStatus,
    completeDeliveryPOD,
    remitDeliveryCOD,
  } = useStore();

  const [viewMode, setViewMode] = useState<'KANBAN' | 'LIST'>('KANBAN');
  const [newModalOpen, setNewModalOpen] = useState(false);

  // Formulaire nouveau Bon de Livraison
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+237 6');
  const [quartier, setQuartier] = useState('Bonapriso');
  const [landmark, setLandmark] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('14h00 - 16h00');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('Tricycle / Cargot');
  const [installationType, setInstallationType] = useState('Mise en service standard');
  const [deliveryFee, setDeliveryFee] = useState(5000);
  const [installationFee, setInstallationFee] = useState(0);
  const [feeBillingMode, setFeeBillingMode] = useState<FeeBillingMode>('PAIEMENT_LIVRAISON');
  const [codAmount, setCodAmount] = useState(5000);
  const [assignedTo, setAssignedTo] = useState('Fotso Rodrigue (Tech/Livreur)');
  const [itemsSummary, setItemsSummary] = useState('');

  // Impression Bon de Livraison (avec ou sans prix)
  const [printingOrder, setPrintingOrder] = useState<DeliveryOrder | null>(null);
  const [hidePricesOnBL, setHidePricesOnBL] = useState(false);

  // Modale POD Signature Canvas
  const [podOrder, setPodOrder] = useState<DeliveryOrder | null>(null);
  const [podNotes, setPodNotes] = useState('');
  const [hasSigned, setHasSigned] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const visibleOrders = useMemo(() => {
    if (effectiveBranchId === 'ALL') return state.deliveryOrders;
    return state.deliveryOrders.filter((d) => d.branchId === effectiveBranchId);
  }, [state.deliveryOrders, effectiveBranchId]);

  const pendingCodTotal = useMemo(
    () =>
      visibleOrders
        .filter((d) => !d.codRemitted && d.codAmountToCollect > 0)
        .reduce((s, d) => s + d.codAmountToCollect, 0),
    [visibleOrders]
  );

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !itemsSummary.trim()) return;
    createDeliveryOrder({
      branchId: activeBranchForTransaction,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      quartier,
      landmark: landmark.trim() || 'À confirmer par téléphone',
      receiverPhone: customerPhone.trim(),
      scheduledDate,
      timeSlot,
      deliveryMode,
      installationType,
      deliveryFee,
      installationFee,
      feeBillingMode,
      codAmountToCollect: codAmount,
      assignedTo,
      itemsSummary: itemsSummary.trim(),
    });
    setCustomerName('');
    setLandmark('');
    setItemsSummary('');
    setNewModalOpen(false);
  };

  // HTML5 Canvas Signature Pad handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getCanvasPoint(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.5, y + 0.5);
    ctx.stroke();
    setHasSigned(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  const handleSavePod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!podOrder || !canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    completeDeliveryPOD(
      podOrder.id,
      dataUrl,
      podNotes.trim() || 'Livraison et mise en service validées par le client.'
    );
    setPodOrder(null);
    setPodNotes('');
    setHasSigned(false);
  };

  const buildDeliveryWhatsApp = (order: DeliveryOrder) => {
    const tpl = state.whatsappTemplates.find((t) => t.key === 'LIVRAISON');
    const body = tpl
      ? renderWhatsAppTemplate(tpl.body, {
          nom_client: order.customerName,
          produit: order.itemsSummary,
          montant: formatFCFA(order.codAmountToCollect),
          date_expiration: formatDateFR(order.scheduledDate),
        })
      : `Bonjour ${order.customerName}, votre livraison DREAM TELECOM (${order.reference}) est en route !`;
    return buildCustomWhatsAppLink(order.receiverPhone || order.customerPhone, body);
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Livraisons, Installations &amp; Techniciens Terrain
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Planification électroménager lourd (Frigos, TV 55&quot;+, Splits), Paiement à la livraison (COD) et Preuve de Livraison signée (POD).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setViewMode('KANBAN')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                viewMode === 'KANBAN' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Tableau Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Liste complète
            </button>
          </div>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Nouveau Bon de Livraison
          </button>
        </div>
      </div>

      {/* KPIs Livraisons */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">À préparer</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900">
            {visibleOrders.filter((d) => d.status === 'A_PREPARER').length}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="text-xs font-semibold text-amber-800">En route (Terrain)</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-900">
            {visibleOrders.filter((d) => d.status === 'EN_ROUTE').length}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold text-emerald-800">Livrés / Installés</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-900">
            {visibleOrders.filter((d) => d.status === 'LIVRE_INSTALLE').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-700">COD à reverser en caisse</div>
          <div className="mt-1 font-mono text-xl font-bold text-red-700">
            {formatFCFA(pendingCodTotal)}
          </div>
        </div>
      </div>

      {/* VUE KANBAN */}
      {viewMode === 'KANBAN' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLUMNS.map((col) => {
            const items = visibleOrders.filter((o) => o.status === col.key);
            return (
              <div
                key={col.key}
                className={`rounded-xl border p-3.5 space-y-3 ${col.tone}`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold text-slate-900">{col.label}</h2>
                  <span className="font-mono text-xs font-bold text-slate-600">{items.length}</span>
                </div>

                {items.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white/60 p-4 text-center text-[11px] text-slate-400">
                    Aucun ordre dans cette colonne
                  </div>
                ) : (
                  items.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-slate-900">{order.reference}</div>
                          <div className="font-semibold text-slate-800">{order.customerName}</div>
                        </div>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {order.deliveryMode}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 space-y-0.5">
                        <div className="flex items-center gap-1 font-medium text-slate-800">
                          <MapPin className="h-3 w-3 text-emerald-600 shrink-0" />
                          {order.quartier} — {order.landmark}
                        </div>
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                          {order.receiverPhone} · {order.scheduledDate} ({order.timeSlot})
                        </div>
                        <div className="text-slate-700 pt-1">{order.itemsSummary}</div>
                        <div className="text-[11px] text-slate-500">
                          Installation : <strong className="text-slate-700">{order.installationType}</strong>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Assigné : <strong className="text-slate-700">{order.assignedTo}</strong>
                        </div>
                      </div>

                      {order.codAmountToCollect > 0 && (
                        <div
                          className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] font-semibold ${
                            order.codRemitted
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          <span>COD : {formatFCFA(order.codAmountToCollect)}</span>
                          {order.codRemitted ? (
                            <span>Reversé</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => remitDeliveryCOD(order.id)}
                              className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-slate-800"
                            >
                              <Banknote className="h-3 w-3" />
                              Reverser Caisse
                            </button>
                          )}
                        </div>
                      )}

                      {order.podSignatureDataUrl && (
                        <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          POD Signé par le client
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                        {order.status === 'A_PREPARER' && (
                          <button
                            type="button"
                            onClick={() => updateDeliveryStatus(order.id, 'EN_ROUTE')}
                            className="rounded bg-amber-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                          >
                            Départ livraison
                          </button>
                        )}
                        {order.status === 'EN_ROUTE' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setPodOrder(order);
                                setPodNotes('');
                                setHasSigned(false);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <PenTool className="h-3 w-3" />
                              Signature POD
                            </button>
                            <button
                              type="button"
                              onClick={() => updateDeliveryStatus(order.id, 'ECHEC_REPORTE')}
                              className="rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                            >
                              Report
                            </button>
                          </>
                        )}
                        {order.status === 'ECHEC_REPORTE' && (
                          <button
                            type="button"
                            onClick={() => updateDeliveryStatus(order.id, 'A_PREPARER')}
                            className="rounded bg-slate-900 px-2 py-1 text-[11px] font-bold text-white"
                          >
                            Reprogrammer
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintingOrder(order)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3 w-3" />
                          BL
                        </button>
                        <a
                          href={buildDeliveryWhatsApp(order)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  ))
                )}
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
                  <th className="px-4 py-3 font-semibold">Réf. &amp; Facture</th>
                  <th className="px-4 py-3 font-semibold">Client &amp; Quartier</th>
                  <th className="px-4 py-3 font-semibold">Transport &amp; Tech</th>
                  <th className="px-4 py-3 text-right font-semibold">Frais / COD</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      <div>{o.reference}</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {o.invoiceNumber || 'Manuel'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{o.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {o.quartier} · {o.landmark}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        {o.deliveryMode} · {o.assignedTo}
                      </div>
                      <div className="text-[11px] text-slate-500">{o.installationType}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      <div>Frais : {formatFCFA(o.deliveryFee + o.installationFee)}</div>
                      {o.codAmountToCollect > 0 && (
                        <div className={o.codRemitted ? 'text-emerald-700' : 'text-red-700 font-bold'}>
                          COD : {formatFCFA(o.codAmountToCollect)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold">{o.status}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setPrintingOrder(o)}
                        className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 mr-1.5"
                      >
                        Bon BL
                      </button>
                      {o.status !== 'LIVRE_INSTALLE' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPodOrder(o);
                            setPodNotes('');
                            setHasSigned(false);
                          }}
                          className="rounded bg-emerald-600 px-2.5 py-1 font-bold text-white"
                        >
                          POD
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODALE PREUVE DE LIVRAISON (POD) + SIGNATURE CANVAS */}
      {podOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pod-modal-title"
        >
          <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="pod-modal-title" className="text-base font-bold text-slate-900">
                  Preuve de Livraison (POD) — {podOrder.reference}
                </h2>
                <p className="text-xs text-slate-500">
                  {podOrder.customerName} · {podOrder.quartier}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPodOrder(null)}
                aria-label="Fermer fenêtre POD"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePod} className="p-5 space-y-4 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="font-semibold text-slate-800">{podOrder.itemsSummary}</div>
                <div className="text-slate-500 mt-0.5">
                  Installation : {podOrder.installationType}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-800">
                    Signature du client (doigt ou souris) *
                  </label>
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Effacer
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={440}
                  height={160}
                  data-testid="pod-signature-canvas"
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  className="w-full h-40 rounded-lg border-2 border-dashed border-slate-300 bg-white touch-none cursor-crosshair"
                />
                {!hasSigned && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Faites signer le client dans le cadre ci-dessus pour confirmer la réception en bon état.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="pod-notes" className="block font-semibold text-slate-700 mb-1">
                  Observations livraison / mise en service
                </label>
                <textarea
                  id="pod-notes"
                  rows={2}
                  value={podNotes}
                  onChange={(e) => setPodNotes(e.target.value)}
                  placeholder="Ex : TV fixée au mur du salon, test HDMI & Wi-Fi validé par le client."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPodOrder(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!hasSigned}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Valider Livraison &amp; POD
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BON DE LIVRAISON IMPRIMABLE */}
      {printingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-900">
                  Bon de Livraison — {printingOrder.reference}
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hidePricesOnBL}
                    onChange={(e) => setHidePricesOnBL(e.target.checked)}
                  />
                  Masquer les montants
                </label>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimer BL
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingOrder(null)}
                  aria-label="Fermer Bon de Livraison"
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="print-area p-7 text-xs space-y-5">
              <div className="flex justify-between border-b border-slate-300 pb-4">
                <div>
                  <div className="text-lg font-extrabold">{state.settings.storeName}</div>
                  <div className="text-slate-600">{state.settings.address}</div>
                  <div className="text-slate-500">Tél : {state.settings.phone}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold">BON DE LIVRAISON &amp; INSTALLATION</div>
                  <div className="font-mono text-sm font-bold">{printingOrder.reference}</div>
                  {printingOrder.invoiceNumber && (
                    <div className="text-slate-600">Facture : {printingOrder.invoiceNumber}</div>
                  )}
                  <div className="text-slate-500">
                    Prévu le {printingOrder.scheduledDate} ({printingOrder.timeSlot})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 p-3.5">
                <div>
                  <div className="text-slate-500">Destinataire</div>
                  <div className="font-bold text-slate-900">{printingOrder.customerName}</div>
                  <div>Tél : {printingOrder.receiverPhone}</div>
                  <div className="mt-1 font-semibold">Quartier : {printingOrder.quartier}</div>
                  <div className="text-slate-600">Repère : {printingOrder.landmark}</div>
                </div>
                <div>
                  <div className="text-slate-500">Logistique &amp; Installation</div>
                  <div className="font-bold text-slate-900">Mode : {printingOrder.deliveryMode}</div>
                  <div>Livreur / Tech : {printingOrder.assignedTo}</div>
                  <div>Prestation : {printingOrder.installationType}</div>
                  {!hidePricesOnBL && (
                    <div className="mt-1 font-mono font-bold text-slate-900">
                      À encaisser à la livraison (COD) : {formatFCFA(printingOrder.codAmountToCollect)}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="font-bold text-slate-700 mb-1">Marchandises à livrer :</div>
                <div className="text-sm font-semibold text-slate-900">
                  {printingOrder.itemsSummary}
                </div>
              </div>

              {printingOrder.podSignatureDataUrl ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-emerald-800">
                      Livraison &amp; Installation réceptionnées conformes
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      Date POD : {formatDateTimeFR(printingOrder.deliveredAt)}
                    </div>
                    {printingOrder.podNotes && (
                      <div className="text-slate-700 mt-1">Note : {printingOrder.podNotes}</div>
                    )}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={printingOrder.podSignatureDataUrl}
                    alt="Signature client POD"
                    className="h-20 w-44 rounded border border-slate-300 bg-white object-contain"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-6 pt-10 text-center text-[11px] text-slate-600">
                  <div className="border-t border-slate-400 pt-2">
                    Signature Livreur / Technicien
                  </div>
                  <div className="border-t border-slate-400 pt-2">
                    Signature Client (Bon pour réception conforme)
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALE CRÉATION MANUELLE BL */}
      {newModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Truck className="h-4 w-4 text-emerald-600" />
                Planifier une Livraison / Installation
              </h2>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                aria-label="Fermer nouveau BL"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dl-cus" className="block font-semibold text-slate-700 mb-1">
                    Client *
                  </label>
                  <input
                    id="dl-cus"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nom du client"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="dl-phone" className="block font-semibold text-slate-700 mb-1">
                    Tél. Réceptionnaire *
                  </label>
                  <input
                    id="dl-phone"
                    type="text"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dl-quartier" className="block font-semibold text-slate-700 mb-1">
                    Quartier (Douala)
                  </label>
                  <select
                    id="dl-quartier"
                    value={quartier}
                    onChange={(e) => setQuartier(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    {DOUALA_QUARTIERS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dl-mode" className="block font-semibold text-slate-700 mb-1">
                    Mode de transport
                  </label>
                  <select
                    id="dl-mode"
                    value={deliveryMode}
                    onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="Moto">Moto</option>
                    <option value="Tricycle / Cargot">Tricycle / Cargot</option>
                    <option value="Camionnette">Camionnette</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="dl-landmark" className="block font-semibold text-slate-700 mb-1">
                  Repère exact *
                </label>
                <input
                  id="dl-landmark"
                  type="text"
                  required
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Ex : Derrière Boulangerie Saker, portail gris"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dl-date" className="block font-semibold text-slate-700 mb-1">
                    Date prévue
                  </label>
                  <input
                    id="dl-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="dl-slot" className="block font-semibold text-slate-700 mb-1">
                    Créneau
                  </label>
                  <input
                    id="dl-slot"
                    type="text"
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="dl-tech" className="block font-semibold text-slate-700 mb-1">
                    Livreur / Tech
                  </label>
                  <input
                    id="dl-tech"
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dl-items" className="block font-semibold text-slate-700 mb-1">
                  Articles à livrer *
                </label>
                <input
                  id="dl-items"
                  type="text"
                  required
                  value={itemsSummary}
                  onChange={(e) => setItemsSummary(e.target.value)}
                  placeholder="Ex : 1x Congélateur Hisense 200L + 1x Stabilisateur 2000VA"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dl-inst" className="block font-semibold text-slate-700 mb-1">
                    Type d&apos;installation
                  </label>
                  <input
                    id="dl-inst"
                    type="text"
                    value={installationType}
                    onChange={(e) => setInstallationType(e.target.value)}
                    placeholder="Pose Split, Fixation Murale TV, Mise en service Frigo..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="dl-billing" className="block font-semibold text-slate-700 mb-1">
                    Imputation frais
                  </label>
                  <select
                    id="dl-billing"
                    value={feeBillingMode}
                    onChange={(e) => setFeeBillingMode(e.target.value as FeeBillingMode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="PAIEMENT_LIVRAISON">Payé à la livraison (COD)</option>
                    <option value="FACTURE_CLIENT">Facturé au client</option>
                    <option value="OFFERT_BOUTIQUE">Offert (Charge boutique)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dl-dfee" className="block font-semibold text-slate-700 mb-1">
                    Frais Livraison
                  </label>
                  <input
                    id="dl-dfee"
                    type="number"
                    min={0}
                    step={1}
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="dl-ifee" className="block font-semibold text-slate-700 mb-1">
                    Frais Install.
                  </label>
                  <input
                    id="dl-ifee"
                    type="number"
                    min={0}
                    step={1}
                    value={installationFee}
                    onChange={(e) => setInstallationFee(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="dl-cod" className="block font-semibold text-slate-700 mb-1">
                    Total COD à encaisser
                  </label>
                  <input
                    id="dl-cod"
                    type="number"
                    min={0}
                    step={1}
                    value={codAmount}
                    onChange={(e) => setCodAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Créer le Bon de Livraison
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
