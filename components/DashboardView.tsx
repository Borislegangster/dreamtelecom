'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  Download,
  TrendingUp,
  Wallet,
  CreditCard,
  Package,
  Wrench,
  ArrowRight,
  Lock,
  Building2,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { AppModule } from '@/lib/types';
import {
  calculateExecutiveKPIs,
  canSeeNetProfit,
  canSeePurchasePrice,
  downloadCSV,
  formatDateFR,
  formatFCFA,
  getProductStockSummary,
  isSaleOverdue,
} from '@/lib/business-logic';
import {
  calculateBranchComparisons,
  filterSalesByBranch,
  getProductBranchStock,
} from '@/lib/enterprise-logic';

type PeriodKey = 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM';

const PIE_COLORS = ['#0f172a', '#d97706', '#ea580c', '#0284c7', '#dc2626'];

export function DashboardView({ onNavigate }: { onNavigate: (mod: AppModule) => void }) {
  const { state, currentUser, effectiveBranchId } = useStore();
  const [period, setPeriod] = useState<PeriodKey>('MONTH');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const showProfit = canSeeNetProfit(currentUser.role);
  const showPA = canSeePurchasePrice(currentUser.role);

  const { startIso, endIso } = useMemo(() => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    const start = new Date(now);
    if (period === 'TODAY') {
      start.setHours(0, 0, 0, 0);
    } else if (period === 'WEEK') {
      start.setDate(now.getDate() - 7);
      start.setHours(0, 0, 0, 0);
    } else if (period === 'MONTH') {
      start.setDate(now.getDate() - 30);
      start.setHours(0, 0, 0, 0);
    } else {
      const s = new Date(customStart);
      const e = new Date(customEnd);
      s.setHours(0, 0, 0, 0);
      e.setHours(23, 59, 59, 999);
      return { startIso: s.toISOString(), endIso: e.toISOString() };
    }
    return { startIso: start.toISOString(), endIso: end.toISOString() };
  }, [period, customStart, customEnd]);

  const scopedSales = useMemo(
    () => filterSalesByBranch(state.sales, effectiveBranchId),
    [state.sales, effectiveBranchId]
  );

  const scopedState = useMemo(() => {
    if (effectiveBranchId === 'ALL') return state;
    return {
      ...state,
      sales: scopedSales,
      expenses: state.expenses.filter(
        (e) => (e.branchId || 'br-siege') === effectiveBranchId
      ),
    };
  }, [state, scopedSales, effectiveBranchId]);

  const kpis = useMemo(() => {
    const base = calculateExecutiveKPIs(scopedState, startIso, endIso);
    if (effectiveBranchId === 'ALL') return base;
    let retail = 0;
    let purchase = 0;
    for (const p of state.products) {
      const qty = getProductBranchStock(p, state.serialUnits, effectiveBranchId);
      retail += qty * p.standardPrice;
      purchase += qty * p.purchasePrice;
    }
    return {
      ...base,
      stockValueAtRetailFCFA: retail,
      stockValueAtPurchaseFCFA: purchase,
    };
  }, [scopedState, state.products, state.serialUnits, effectiveBranchId, startIso, endIso]);

  const branchComparisons = useMemo(
    () => calculateBranchComparisons(state, startIso, endIso),
    [state, startIso, endIso]
  );

  const activeBranchLabel =
    effectiveBranchId === 'ALL'
      ? 'Vue Consolidée (Toutes les boutiques)'
      : state.branches.find((b) => b.id === effectiveBranchId)?.name || state.settings.address;

  // Données graphiques : évolution CA & Bénéfice par jour
  const trendData = useMemo(() => {
    const map = new Map<string, { label: string; ca: number; benefice: number }>();
    const validSales = scopedSales.filter(
      (s) =>
        s.status !== 'PROFORMA' &&
        s.status !== 'ANNULE' &&
        s.date >= startIso &&
        s.date <= endIso
    );
    for (const sale of validSales) {
      const key = sale.date.slice(0, 10);
      const existing = map.get(key) || {
        label: formatDateFR(sale.date).slice(0, 5),
        ca: 0,
        benefice: 0,
      };
      const cost = sale.items.reduce((sum, it) => sum + it.purchasePrice * it.quantity, 0);
      existing.ca += sale.grandTotal;
      existing.benefice += sale.grandTotal - cost - (sale.brokerCommissionFCFA || 0);
      map.set(key, existing);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);
  }, [scopedSales, startIso, endIso]);

  const paymentData = useMemo(
    () =>
      [
        { name: 'Espèces', value: kpis.paymentBreakdown.ESPECES },
        { name: 'MTN MoMo', value: kpis.paymentBreakdown.MOMO },
        { name: 'Orange Money', value: kpis.paymentBreakdown.OM },
        { name: 'Virement/Carte', value: kpis.paymentBreakdown.VIREMENT_CARTE },
        { name: 'Crédit impayé', value: kpis.paymentBreakdown.CREDIT_IMPAYE },
      ].filter((d) => d.value > 0),
    [kpis.paymentBreakdown]
  );

  // Top 10 produits vendus
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; margin: number }>();
    for (const s of scopedSales) {
      if (s.status === 'PROFORMA' || s.status === 'ANNULE') continue;
      if (s.date < startIso || s.date > endIso) continue;
      for (const it of s.items) {
        const cur = map.get(it.productId) || {
          name: it.productName,
          qty: 0,
          revenue: 0,
          margin: 0,
        };
        cur.qty += it.quantity;
        cur.revenue += it.unitPrice * it.quantity;
        cur.margin += (it.unitPrice - it.purchasePrice) * it.quantity;
        map.set(it.productId, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);
  }, [scopedSales, startIso, endIso]);

  // Performance vendeurs & démarcheurs
  const leaderboard = useMemo(() => {
    const sellers = new Map<string, { name: string; count: number; total: number }>();
    const brokers = new Map<string, { name: string; count: number; commission: number; revenue: number }>();
    for (const s of scopedSales) {
      if (s.status === 'PROFORMA' || s.status === 'ANNULE') continue;
      if (s.date < startIso || s.date > endIso) continue;
      const sel = sellers.get(s.salespersonName) || {
        name: s.salespersonName,
        count: 0,
        total: 0,
      };
      sel.count += 1;
      sel.total += s.grandTotal;
      sellers.set(s.salespersonName, sel);

      if (s.brokerName) {
        const br = brokers.get(s.brokerName) || {
          name: s.brokerName,
          count: 0,
          commission: 0,
          revenue: 0,
        };
        br.count += 1;
        br.commission += s.brokerCommissionFCFA || 0;
        br.revenue += s.grandTotal;
        brokers.set(s.brokerName, br);
      }
    }
    return {
      sellers: Array.from(sellers.values()).sort((a, b) => b.total - a.total),
      brokers: Array.from(brokers.values()).sort((a, b) => b.revenue - a.revenue),
    };
  }, [scopedSales, startIso, endIso]);

  // Alertes actionnables
  const lowStockProducts = useMemo(
    () =>
      state.products
        .map((p) => ({ product: p, summary: getProductStockSummary(p, state.serialUnits) }))
        .filter((x) => x.summary.isLowStock),
    [state.products, state.serialUnits]
  );

  const overdueCredits = useMemo(
    () => scopedSales.filter((s) => isSaleOverdue(s)),
    [scopedSales]
  );

  const openSavTickets = useMemo(
    () => state.savTickets.filter((t) => t.status !== 'Livré au client'),
    [state.savTickets]
  );

  const handleExportSalesCSV = () => {
    downloadCSV(
      `dream-telecom-ventes-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Facture', 'Date', 'Type', 'Client', 'Vendeur', 'Démarcheur', 'Total FCFA', 'Payé FCFA', 'Reste FCFA', 'Statut'],
      state.sales.map((s) => [
        s.invoiceNumber,
        formatDateFR(s.date),
        s.type,
        s.customerName,
        s.salespersonName,
        s.brokerName || '',
        s.grandTotal,
        s.amountPaid,
        s.balanceDue,
        s.status,
      ])
    );
  };

  const handleExportStockCSV = () => {
    downloadCSV(
      `dream-telecom-stock-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Produit', 'Marque', 'Catégorie', 'Boutique', 'Dépôt', 'Total', 'Prix Vente FCFA', ...(showPA ? ['Prix Achat FCFA'] : [])],
      state.products.map((p) => {
        const s = getProductStockSummary(p, state.serialUnits);
        return [
          p.sku,
          p.name,
          p.brand,
          p.category,
          s.showroom,
          s.warehouse,
          s.totalAvailable,
          p.standardPrice,
          ...(showPA ? [p.purchasePrice] : []),
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* En-tête & Filtre période */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tableau de Bord Direction
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pilotage des ventes, encaissements, créances et stock · <strong className="text-slate-700">{activeBranchLabel}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {(
              [
                ['TODAY', "Aujourd'hui"],
                ['WEEK', 'Semaine'],
                ['MONTH', 'Ce Mois'],
                ['CUSTOM', 'Personnalisé'],
              ] as [PeriodKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  period === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {period === 'CUSTOM' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Date de début"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800"
              />
              <span className="text-xs text-slate-400">au</span>
              <input
                type="date"
                aria-label="Date de fin"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleExportSalesCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Ventes CSV
          </button>
          <button
            type="button"
            onClick={handleExportStockCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Stock CSV
          </button>
        </div>
      </div>

      {/* 5 Cartes KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Chiffre d&apos;Affaires Brut</span>
            <TrendingUp className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-900">
            {formatFCFA(kpis.grossSalesFCFA)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {kpis.salesCount} vente{kpis.salesCount > 1 ? 's' : ''} validée{kpis.salesCount > 1 ? 's' : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Encaissements Réels</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-emerald-700">
            {formatFCFA(kpis.actualCollectedFCFA)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Cash + MoMo + OM + Versements
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Bénéfice Net Réel</span>
            {showProfit ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <Lock className="h-4 w-4 text-slate-400" />
            )}
          </div>
          {showProfit ? (
            <>
              <div
                className={`mt-2 font-mono text-xl font-bold tabular-nums ${
                  kpis.netProfitFCFA >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {formatFCFA(kpis.netProfitFCFA)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Marge {formatFCFA(kpis.grossMarginFCFA)} − Dép. {formatFCFA(kpis.totalExpensesFCFA)}
              </div>
            </>
          ) : (
            <>
              <div className="mt-2 font-mono text-lg font-semibold text-slate-400">
                Accès Patron uniquement
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Masqué pour le rôle actuel
              </div>
            </>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Créances Clients</span>
            <CreditCard className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-red-700">
            {formatFCFA(kpis.totalReceivablesFCFA)}
          </div>
          <div className="mt-1 text-xs text-red-600 font-medium">
            {kpis.overdueReceivablesCount} compte{kpis.overdueReceivablesCount > 1 ? 's' : ''} en retard d&apos;échéance
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Valeur Totale Stock</span>
            <Package className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-900">
            {formatFCFA(kpis.stockValueAtRetailFCFA)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {showPA ? (
              <>Coût PA : <span className="font-mono font-medium">{formatFCFA(kpis.stockValueAtPurchaseFCFA)}</span></>
            ) : (
              'Valorisation au prix de vente'
            )}
          </div>
        </div>
      </div>

      {/* Graphiques + Alertes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Évolution du Chiffre d&apos;Affaires {showProfit ? '& Marge Nette' : ''}
              </h2>
              <p className="text-xs text-slate-500">Montants journaliers en FCFA</p>
            </div>
          </div>
          <div className="h-64 w-full">
            {trendData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Aucune vente enregistrée sur la période sélectionnée.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => formatFCFA(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="ca"
                    name="Chiffre d'Affaires"
                    fill="#0f172a"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  {showProfit && (
                    <Bar
                      dataKey="benefice"
                      name="Marge Brute"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Répartition des Paiements</h2>
          <p className="text-xs text-slate-500 mb-3">Espèces, MoMo, OM &amp; Crédit</p>
          <div className="h-44 w-full">
            {paymentData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Aucun encaissement sur la période.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={70}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {paymentData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatFCFA(Number(v ?? 0))} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {paymentData.map((d, idx) => (
              <div key={d.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {d.name}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatFCFA(d.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alertes actionnables */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Alertes Stock Faible ({lowStockProducts.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              Voir stock <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="text-xs text-slate-500">Tous les produits sont au-dessus du seuil.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {lowStockProducts.slice(0, 4).map(({ product, summary }) => (
                <li key={product.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-slate-800">{product.name}</span>
                  <span className="font-mono font-semibold text-amber-700 whitespace-nowrap">
                    {summary.totalAvailable} / seuil {product.lowStockThreshold}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-red-600" />
              Crédits Échus en Retard ({overdueCredits.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('credits')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              Recouvrer <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {overdueCredits.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune créance échue en retard.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {overdueCredits.map((s) => (
                <li key={s.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">{s.customerName}</div>
                    <div className="text-slate-500">
                      {s.invoiceNumber} · Échu le {formatDateFR(s.dueDate)}
                    </div>
                  </div>
                  <span className="font-mono font-bold text-red-700 whitespace-nowrap">
                    {formatFCFA(s.balanceDue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Wrench className="h-4 w-4 text-slate-600" />
              Dossiers SAV en Cours ({openSavTickets.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sav')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              Ouvrir SAV <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {openSavTickets.length === 0 ? (
            <p className="text-xs text-slate-500">Aucun dossier SAV en attente.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {openSavTickets.slice(0, 4).map((t) => (
                <li key={t.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">{t.productName}</div>
                    <div className="text-slate-500">
                      {t.ticketNumber} · {t.customerName}
                    </div>
                  </div>
                  <span className="font-medium text-amber-700 whitespace-nowrap">{t.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Top 10 Produits & Performance Vendeurs / Démarcheurs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Top Produits les Plus Vendus
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-medium">Produit</th>
                  <th className="pb-2 text-right font-medium">Qté</th>
                  <th className="pb-2 text-right font-medium">CA FCFA</th>
                  {showProfit && <th className="pb-2 text-right font-medium">Marge</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Aucune vente sur cette période.
                    </td>
                  </tr>
                ) : (
                  topProducts.map((item) => (
                    <tr key={item.name} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-2 font-medium text-slate-800">{item.name}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{item.qty}</td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatFCFA(item.revenue)}
                      </td>
                      {showProfit && (
                        <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatFCFA(item.margin)}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Performance des Vendeurs
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {leaderboard.sellers.length === 0 ? (
                <p className="py-3 text-slate-400">Aucune vente enregistrée.</p>
              ) : (
                leaderboard.sellers.map((s) => (
                  <div key={s.name} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-900">{s.name}</span>
                      <span className="text-slate-500"> · {s.count} vente(s)</span>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-slate-900">
                      {formatFCFA(s.total)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Apporteurs d&apos;Affaires &amp; Démarcheurs
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {leaderboard.brokers.length === 0 ? (
                <p className="py-2 text-slate-400">Aucun démarcheur enregistré sur la période.</p>
              ) : (
                leaderboard.brokers.map((b) => (
                  <div key={b.name} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-900">{b.name}</span>
                      <span className="text-slate-500">
                        {' '}
                        · {b.count} client(s) · CA {formatFCFA(b.revenue)}
                      </span>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-amber-700">
                      Comm. {formatFCFA(b.commission)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Comparatif Multi-Boutiques (Module 12) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-600" />
              Comparatif Multi-Boutiques &amp; Dépôts ({branchComparisons.length} sites)
            </h2>
            <p className="text-xs text-slate-500">
              Performance comparative sur la période : Chiffre d&apos;affaires, bénéfice net, valeur stock et ratio comptant/crédit
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('branches')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
          >
            Gérer les transferts <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Site / Boutique</th>
                <th className="px-3 py-2.5 text-right font-semibold">Ventes</th>
                <th className="px-3 py-2.5 text-right font-semibold">CA Brut</th>
                <th className="px-3 py-2.5 text-right font-semibold">Encaissé</th>
                {showProfit && (
                  <th className="px-3 py-2.5 text-right font-semibold">Bénéfice Net</th>
                )}
                <th className="px-3 py-2.5 text-right font-semibold">Valeur Stock (PV)</th>
                <th className="px-3 py-2.5 text-right font-semibold">Créances</th>
                <th className="px-3 py-2.5 text-right font-semibold">Ratio Cash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchComparisons.map((row) => (
                <tr
                  key={row.branch.id}
                  className={
                    effectiveBranchId === row.branch.id
                      ? 'bg-emerald-50/50'
                      : 'hover:bg-slate-50'
                  }
                >
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900">{row.branch.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {row.branch.code} · {row.branch.type === 'DEPOT' ? 'Entrepôt' : 'Point de vente'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {row.salesCount}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                    {formatFCFA(row.revenueFCFA)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                    {formatFCFA(row.collectedFCFA)}
                  </td>
                  {showProfit && (
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        row.netProfitFCFA >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatFCFA(row.netProfitFCFA)}
                    </td>
                  )}
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    <div>{formatFCFA(row.stockValueRetailFCFA)}</div>
                    {showPA && (
                      <div className="text-[10px] text-slate-500">
                        PA : {formatFCFA(row.stockValuePurchaseFCFA)}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700 whitespace-nowrap">
                    {formatFCFA(row.receivablesFCFA)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800 whitespace-nowrap">
                    {row.cashRatioPct}% Cash
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
