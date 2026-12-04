'use client';

import React, { useMemo } from 'react';
import {
  Smartphone,
  ArrowLeft,
  TrendingUp,
  Wallet,
  AlertTriangle,
  ShieldAlert,
  CreditCard,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import {
  calculateExecutiveKPIs,
  canSeeNetProfit,
  formatDateFR,
  formatDateTimeFR,
  formatFCFA,
  isSaleOverdue,
} from '@/lib/business-logic';
import { calculateBranchComparisons, isBackupOverdue24h } from '@/lib/enterprise-logic';

export function MobileOwnerView({ onExit }: { onExit: () => void }) {
  const { state, currentUser, markBackupExported } = useStore();

  const { todayStart, todayEnd } = useMemo(() => {
    const s = new Date();
    s.setHours(0, 0, 0, 0);
    const e = new Date();
    e.setHours(23, 59, 59, 999);
    return { todayStart: s.toISOString(), todayEnd: e.toISOString() };
  }, []);

  const todayKpis = useMemo(
    () => calculateExecutiveKPIs(state, todayStart, todayEnd),
    [state, todayStart, todayEnd]
  );

  const branchRows = useMemo(
    () => calculateBranchComparisons(state, todayStart, todayEnd),
    [state, todayStart, todayEnd]
  );

  const latestSales = useMemo(
    () =>
      state.sales
        .filter((s) => s.status !== 'PROFORMA' && s.status !== 'ANNULE')
        .slice(0, 10),
    [state.sales]
  );

  const criticalAlerts = useMemo(
    () =>
      state.auditLogs
        .filter((a) =>
          [
            'DEROGATION_PRIX',
            'ANNULATION_FACTURE',
            'ECART_CAISSE',
            'LITIGE_TRANSFERT',
            'OUVERTURE_TIROIR',
          ].includes(a.actionType)
        )
        .slice(0, 6),
    [state.auditLogs]
  );

  const overdueCredits = useMemo(
    () => state.sales.filter((s) => isSaleOverdue(s)),
    [state.sales]
  );

  const backupOverdue = isBackupOverdue24h(state.settings.lastBackupAt);
  const showProfit = canSeeNetProfit(currentUser.role);

  const handleQuickBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dream-telecom-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    markBackupExported();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-10">
      {/* Barre supérieure mobile-first */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold text-white">
              Mode Patron Mobile
            </div>
            <div className="truncate text-[11px] text-slate-400">
              {state.settings.storeName} · Toutes Boutiques
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700 whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Vue Complète
        </button>
      </header>

      <div className="mx-auto max-w-xl px-4 pt-5 space-y-4">
        {/* Rappel Sauvegarde 24h */}
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
            backupOverdue
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {backupOverdue ? (
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="font-bold">Mode Local Actif (100% Hors-Ligne)</div>
              <div className="text-[11px] opacity-80 truncate">
                Dernier backup :{' '}
                {state.settings.lastBackupAt
                  ? formatDateTimeFR(state.settings.lastBackupAt)
                  : 'Jamais'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleQuickBackup}
            className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-900 shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Backup
          </button>
        </div>

        {/* Cartes Encaissements du Jour */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              Encaissements du Jour (Toutes Boutiques)
            </span>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="font-mono text-3xl font-extrabold tabular-nums text-white">
            {formatFCFA(todayKpis.actualCollectedFCFA)}
          </div>
          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800 text-xs">
            <div className="rounded-xl bg-slate-800/80 p-3">
              <div className="text-[11px] text-slate-400">Espèces</div>
              <div className="mt-1 font-mono font-bold text-white">
                {formatFCFA(todayKpis.paymentBreakdown.ESPECES)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-800/80 p-3">
              <div className="text-[11px] text-amber-400">MTN MoMo</div>
              <div className="mt-1 font-mono font-bold text-white">
                {formatFCFA(todayKpis.paymentBreakdown.MOMO)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-800/80 p-3">
              <div className="text-[11px] text-orange-400">Orange M.</div>
              <div className="mt-1 font-mono font-bold text-white">
                {formatFCFA(todayKpis.paymentBreakdown.OM)}
              </div>
            </div>
          </div>
        </div>

        {/* Bénéfice Net & Créances en 2 grandes cartes tactiles */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/40 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <TrendingUp className="h-4 w-4" />
              Bénéfice Net Jour
            </div>
            <div className="mt-2 font-mono text-xl font-extrabold tabular-nums text-white">
              {showProfit ? formatFCFA(todayKpis.netProfitFCFA) : 'Confidentiel'}
            </div>
            <div className="mt-1 text-[11px] text-emerald-300/80">
              {todayKpis.salesCount} vente(s) aujourd&apos;hui
            </div>
          </div>

          <div className="rounded-2xl border border-red-500/30 bg-red-950/40 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-300">
              <CreditCard className="h-4 w-4" />
              Créances Clients
            </div>
            <div className="mt-2 font-mono text-xl font-extrabold tabular-nums text-white">
              {formatFCFA(todayKpis.totalReceivablesFCFA)}
            </div>
            <div className="mt-1 text-[11px] text-red-300/90">
              {overdueCredits.length} échéance(s) en retard
            </div>
          </div>
        </div>

        {/* Performance par Boutique aujourd'hui */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Activité par Boutique (Aujourd&apos;hui)
          </h2>
          {branchRows.map((row) => (
            <div
              key={row.branch.id}
              className="flex items-center justify-between rounded-xl bg-slate-800/70 px-3.5 py-2.5 text-xs"
            >
              <div>
                <div className="font-bold text-white">{row.branch.name}</div>
                <div className="text-[11px] text-slate-400">
                  {row.salesCount} vente(s) · Ratio Cash {row.cashRatioPct}%
                </div>
              </div>
              <div className="text-right font-mono font-bold text-emerald-400">
                {formatFCFA(row.collectedFCFA)}
              </div>
            </div>
          ))}
        </div>

        {/* Alertes Contrôle & Dérogations */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" />
            Alertes Audit &amp; Dérogations ({criticalAlerts.length})
          </h2>
          {criticalAlerts.length === 0 ? (
            <p className="text-xs text-slate-400">Aucune alerte sensible récente.</p>
          ) : (
            criticalAlerts.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-0.5"
              >
                <div className="flex justify-between font-bold text-amber-300">
                  <span>{a.actionType}</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateTimeFR(a.timestamp)}
                  </span>
                </div>
                <div className="text-slate-200">{a.afterValue}</div>
                <div className="text-[11px] text-slate-400">
                  {a.userName}
                  {a.approvedBy ? ` · Validé par ${a.approvedBy}` : ''}
                </div>
              </div>
            ))
          )}
        </div>

        {/* 10 Dernières Ventes */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            10 Dernières Ventes Validées
          </h2>
          <div className="space-y-2">
            {latestSales.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/60 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-white">{s.customerName}</div>
                  <div className="text-[11px] text-slate-400">
                    {s.invoiceNumber} · {formatDateFR(s.date)} · {s.salespersonName}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono font-bold text-white">{formatFCFA(s.grandTotal)}</div>
                  <div
                    className={`text-[10px] font-bold ${
                      s.balanceDue > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {s.balanceDue > 0 ? `Reste ${formatFCFA(s.balanceDue)}` : 'Soldé'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Crédits Échus */}
        {overdueCredits.length > 0 && (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-red-300">
              Crédits en Retard d&apos;Échéance ({overdueCredits.length})
            </h2>
            {overdueCredits.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-white">{c.customerName}</div>
                  <div className="text-[11px] text-red-300">
                    {c.invoiceNumber} · Échu le {formatDateFR(c.dueDate)}
                  </div>
                </div>
                <div className="font-mono font-extrabold text-red-400">
                  {formatFCFA(c.balanceDue)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
