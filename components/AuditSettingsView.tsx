'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  Download,
  Upload,
  RotateCcw,
  UserPlus,
  Save,
  Lock,
  AlertTriangle,
  WifiOff,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { AuditActionType, UserRole } from '@/lib/types';
import {
  ROLE_LABELS,
  formatDateTimeFR,
  hasPermission,
} from '@/lib/business-logic';
import { isBackupOverdue24h } from '@/lib/enterprise-logic';

export function AuditLogView() {
  const { state, currentUser } = useStore();
  const [actionFilter, setActionFilter] = useState<'ALL' | AuditActionType>('ALL');

  const canView = hasPermission(currentUser.role, 'VIEW_AUDIT_LOGS');

  const filteredLogs = useMemo(() => {
    if (actionFilter === 'ALL') return state.auditLogs;
    return state.auditLogs.filter((l) => l.actionType === actionFilter);
  }, [state.auditLogs, actionFilter]);

  if (!canView) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
        <Lock className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="text-lg font-bold text-slate-900">Accès restreint — Journal d&apos;Audit</h1>
        <p className="text-sm text-slate-500">
          Seuls l&apos;Administrateur (Patron) et le Gérant peuvent consulter le journal d&apos;audit anti-fraude.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Journal d&apos;Audit Immuable (Anti-Fraude)
          </h1>
          <p className="text-sm text-slate-500">
            Traçabilité horodatée des dérogations prix plancher, annulations, écarts de caisse, ajustements stock et connexions PIN
          </p>
        </div>

        <select
          aria-label="Filtrer par type d'opération"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value as 'ALL' | AuditActionType)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
        >
          <option value="ALL">Toutes les actions ({state.auditLogs.length})</option>
          <option value="DEROGATION_PRIX">Dérogations Prix Plancher</option>
          <option value="ANNULATION_FACTURE">Annulations de Facture</option>
          <option value="ECART_CAISSE">Clôtures &amp; Écarts de Caisse</option>
          <option value="AJUSTEMENT_STOCK">Ajustements / Casse Stock</option>
          <option value="OUVERTURE_TIROIR">Ouvertures Tiroir sans Vente</option>
          <option value="RETOUR_SAV">Retours &amp; Échanges SAV</option>
          <option value="TRANSFERT_STOCK">Transferts Boutique/Dépôt</option>
          <option value="LITIGE_TRANSFERT">Litiges Transfert Inter-Boutiques</option>
          <option value="VERSEMENT_COFFRE">Versements Coffre-Fort / Trésorerie</option>
          <option value="REPRISE_TROC">Reprises / Troc Occasion</option>
          <option value="PAIEMENT_COMMISSION">Paiements Commissions</option>
          <option value="AVANCE_SALAIRE">Avances sur Salaire</option>
          <option value="CONNEXION_PIN">Connexions PIN</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Date &amp; Heure</th>
                <th className="px-4 py-3 font-semibold">Opérateur</th>
                <th className="px-4 py-3 font-semibold">Action &amp; Réf.</th>
                <th className="px-4 py-3 font-semibold">Avant → Après</th>
                <th className="px-4 py-3 font-semibold">Motif &amp; Approbation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                    {formatDateTimeFR(log.timestamp)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{log.userName}</div>
                    <div className="text-[11px] text-slate-500">{ROLE_LABELS[log.userRole]}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div
                      className={`font-bold ${
                        log.actionType === 'ANNULATION_FACTURE' ||
                        log.actionType === 'ECART_CAISSE'
                          ? 'text-red-700'
                          : log.actionType === 'DEROGATION_PRIX' ||
                            log.actionType === 'OUVERTURE_TIROIR'
                          ? 'text-amber-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {log.actionType}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">{log.entityRef}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-500">{log.beforeValue}</div>
                    <div className="font-semibold text-slate-900">→ {log.afterValue}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{log.reason}</div>
                    {log.approvedBy && (
                      <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                        Validé PIN : {log.approvedBy}
                      </div>
                    )}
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

export function SettingsView() {
  const {
    state,
    currentUser,
    updateSettings,
    addUser,
    updateUser,
    restoreBackup,
    markBackupExported,
    resetDemoData,
  } = useStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canManageUsers = hasPermission(currentUser.role, 'MANAGE_USERS');

  const [form, setForm] = useState(state.settings);
  const [savedMsg, setSavedMsg] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    rawJson: string;
    productsCount: number;
    salesCount: number;
    customersCount: number;
    branchesCount: number;
  } | null>(null);

  const backupOverdue = isBackupOverdue24h(state.settings.lastBackupAt);

  // Nouveau membre personnel
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('CAISSIER');
  const [newUserPin, setNewUserPin] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('+237 6');
  const [userErr, setUserErr] = useState('');

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    setSavedMsg('Paramètres boutique enregistrés.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleExportJSON = () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const exportPayload = {
      ...state,
      settings: {
        ...state.settings,
        lastBackupAt: new Date().toISOString(),
      },
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dream-telecom-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    markBackupExported();
    setBackupMsg('Sauvegarde JSON complète téléchargée et horodatée avec succès.');
    setBackupErr('');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupErr('');
    setBackupMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      try {
        const parsed = JSON.parse(raw);
        if (
          !parsed ||
          !Array.isArray(parsed.products) ||
          !Array.isArray(parsed.sales) ||
          !Array.isArray(parsed.users) ||
          !parsed.settings
        ) {
          setBackupErr(
            'Fichier JSON invalide : structure DREAM TELECOM (products, sales, users, settings) introuvable.'
          );
          setPendingRestore(null);
          return;
        }
        setPendingRestore({
          fileName: file.name,
          rawJson: raw,
          productsCount: parsed.products.length,
          salesCount: parsed.sales.length,
          customersCount: Array.isArray(parsed.customers) ? parsed.customers.length : 0,
          branchesCount: Array.isArray(parsed.branches) ? parsed.branches.length : 1,
        });
      } catch {
        setBackupErr('Impossible de lire le fichier : JSON corrompu ou mal formé.');
        setPendingRestore(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    const res = restoreBackup(pendingRestore.rawJson);
    if (res.ok) {
      setBackupMsg(
        `Base de données restaurée avec succès depuis "${pendingRestore.fileName}" (${pendingRestore.salesCount} ventes, ${pendingRestore.productsCount} articles).`
      );
      setBackupErr('');
    } else {
      setBackupErr(res.error || 'Échec de la restauration.');
      setBackupMsg('');
    }
    setPendingRestore(null);
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserErr('');
    if (!newUserName.trim()) return;
    if (!/^\d{4}$/.test(newUserPin)) {
      setUserErr('Le code PIN doit contenir exactement 4 chiffres.');
      return;
    }
    if (state.users.some((u) => u.pin === newUserPin)) {
      setUserErr('Ce code PIN est déjà attribué à un autre utilisateur.');
      return;
    }
    addUser({
      name: newUserName.trim(),
      role: newUserRole,
      pin: newUserPin,
      phone: newUserPhone.trim(),
      active: true,
    });
    setNewUserName('');
    setNewUserPin('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Paramètres Boutique, Utilisateurs &amp; Sauvegarde Hors-Ligne
        </h1>
        <p className="text-sm text-slate-500">
          Profil légal DREAM TELECOM, gestion des codes PIN RBAC et sauvegarde/restauration JSON locale (résilience coupures ENEO/Internet)
        </p>
      </div>

      {/* Sauvegarde & Restauration JSON */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Sauvegarde Locale &amp; Restauration JSON (Anti-Coupure ENEO)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Toutes vos données sont automatiquement persistées dans le navigateur. Exportez une copie JSON en fin de journée vers une clé USB ou WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              Exporter Sauvegarde (.json)
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Restaurer (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJSON}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setBackupMsg('Données de démonstration DREAM TELECOM réinitialisées.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <RotateCcw className="h-4 w-4" />
              Réinitialiser Démo
            </button>
          </div>
        </div>
        {/* Statut Hors-Ligne + Alerte 24h */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
            backupOverdue
              ? 'border-amber-300 bg-amber-50 text-amber-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {backupOverdue ? (
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
            ) : (
              <WifiOff className="h-4 w-4 text-emerald-700 shrink-0" />
            )}
            <span>
              <strong>Mode Local Actif (100% Hors-Ligne)</strong> · Dernière sauvegarde exportée :{' '}
              <span className="font-mono font-bold">
                {state.settings.lastBackupAt
                  ? formatDateTimeFR(state.settings.lastBackupAt)
                  : 'Jamais'}
              </span>
              {backupOverdue && ' — Export quotidien recommandé (> 24h écoulées)'}
            </span>
          </div>
          <span className="font-mono text-[11px] font-semibold">
            {state.products.length} articles · {state.sales.length} factures · {state.branches.length} boutiques
          </span>
        </div>

        {/* Confirmation stricte avant restauration */}
        {pendingRestore && (
          <div className="rounded-lg border border-slate-300 bg-slate-50 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-slate-900">
              Validation de la sauvegarde avant écrasement : {pendingRestore.fileName}
            </div>
            <div className="text-slate-600">
              Contenu vérifié : <strong>{pendingRestore.productsCount}</strong> produits ·{' '}
              <strong>{pendingRestore.salesCount}</strong> ventes ·{' '}
              <strong>{pendingRestore.customersCount}</strong> clients ·{' '}
              <strong>{pendingRestore.branchesCount}</strong> site(s). Cette action remplacera les données locales actuelles.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700"
              >
                Confirmer la restauration
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        {backupMsg && <p className="text-xs font-semibold text-emerald-700">{backupMsg}</p>}
        {backupErr && <p className="text-xs font-semibold text-red-600">{backupErr}</p>}
      </div>

      {/* Profil Boutique */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 text-xs"
      >
        <h2 className="text-base font-bold text-slate-900">
          Identité Commerciale &amp; Mentions de Facture
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="st-name" className="block font-semibold text-slate-700 mb-1">
              Nom de la boutique
            </label>
            <input
              id="st-name"
              type="text"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
            />
          </div>
          <div>
            <label htmlFor="st-tagline" className="block font-semibold text-slate-700 mb-1">
              Activité / Sous-titre facture
            </label>
            <input
              id="st-tagline"
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="st-addr" className="block font-semibold text-slate-700 mb-1">
              Adresse physique
            </label>
            <input
              id="st-addr"
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-phone" className="block font-semibold text-slate-700 mb-1">
                Téléphone
              </label>
              <input
                id="st-phone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="st-wa" className="block font-semibold text-slate-700 mb-1">
                WhatsApp Boutique
              </label>
              <input
                id="st-wa"
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label htmlFor="st-niu" className="block font-semibold text-slate-700 mb-1">
              NIU (Numéro Identifiant Unique)
            </label>
            <input
              id="st-niu"
              type="text"
              value={form.niu}
              onChange={(e) => setForm({ ...form, niu: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label htmlFor="st-rccm" className="block font-semibold text-slate-700 mb-1">
              RCCM
            </label>
            <input
              id="st-rccm"
              type="text"
              value={form.rccm}
              onChange={(e) => setForm({ ...form, rccm: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="st-footer" className="block font-semibold text-slate-700 mb-1">
              Mention légale en pied de facture
            </label>
            <textarea
              id="st-footer"
              rows={2}
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="font-semibold text-emerald-700">{savedMsg}</span>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700"
          >
            <Save className="h-4 w-4" />
            Enregistrer les Paramètres
          </button>
        </div>
      </form>

      {/* Gestion des Utilisateurs & PINs */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
        <h2 className="text-base font-bold text-slate-900">
          Équipe, Rôles RBAC &amp; Codes PIN ({state.users.length})
        </h2>

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {state.users.map((u) => (
            <div key={u.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900">{u.name}</div>
                <div className="text-slate-500">
                  {ROLE_LABELS[u.role]} · {u.phone}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-slate-600">
                  PIN : {canManageUsers ? u.pin : '••••'}
                </span>
                {canManageUsers && u.id !== currentUser.id && (
                  <button
                    type="button"
                    onClick={() => updateUser({ ...u, active: !u.active })}
                    className={`rounded-md border px-2.5 py-1 font-semibold ${
                      u.active
                        ? 'border-red-200 text-red-700 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {u.active ? 'Désactiver' : 'Réactiver'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {canManageUsers && (
          <form onSubmit={handleAddUser} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 items-end">
            <div className="sm:col-span-4">
              <label className="block font-semibold text-slate-700 mb-1">Nom opérateur</label>
              <input
                type="text"
                required
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Ex : Kamdem Eric"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Rôle RBAC</label>
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                <option value="CAISSIER">Caissier / Vendeur</option>
                <option value="MAGASINIER">Magasinier</option>
                <option value="TECHNICIEN_SAV">Technicien SAV</option>
                <option value="GERANT">Gérant</option>
                <option value="ADMIN">Administrateur / Patron</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Code PIN (4 chiffres)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={newUserPin}
                onChange={(e) => setNewUserPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="5555"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800"
              >
                <UserPlus className="h-4 w-4" />
                Ajouter utilisateur
              </button>
            </div>
            {userErr && (
              <p className="sm:col-span-12 font-semibold text-red-600" role="alert">
                {userErr}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
