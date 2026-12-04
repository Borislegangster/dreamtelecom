'use client';

import React, { useMemo, useState } from 'react';
import {
  Gift,
  MessageCircle,
  Save,
  Sparkles,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { WhatsAppTemplate } from '@/lib/types';
import {
  checkWarrantyStatus,
  formatDateFR,
  formatFCFA,
  isSaleOverdue,
} from '@/lib/business-logic';
import { buildCustomWhatsAppLink, renderWhatsAppTemplate } from '@/lib/enterprise-logic';

type AudienceFilter = 'VIP' | 'OVERDUE' | 'EXPIRING_WARRANTY' | 'SAV_READY' | 'ALL';

export function LoyaltyWhatsAppView() {
  const { state, updateLoyaltySettings, updateWhatsAppTemplate } = useStore();
  const loyalty = state.settings.loyalty || {
    enabled: true,
    fcfaPerPoint: 10000,
    fcfaValuePerPoint: 100,
  };

  const [enabled, setEnabled] = useState(loyalty.enabled);
  const [fcfaPerPoint, setFcfaPerPoint] = useState(loyalty.fcfaPerPoint);
  const [fcfaValuePerPoint, setFcfaValuePerPoint] = useState(loyalty.fcfaValuePerPoint);
  const [savedNotice, setSavedNotice] = useState('');

  const [selectedTplId, setSelectedTplId] = useState(state.whatsappTemplates[0]?.id || '');
  const [audience, setAudience] = useState<AudienceFilter>('VIP');

  const activeTemplate: WhatsAppTemplate | undefined = useMemo(
    () => state.whatsappTemplates.find((t) => t.id === selectedTplId) || state.whatsappTemplates[0],
    [state.whatsappTemplates, selectedTplId]
  );

  const [editingBody, setEditingBody] = useState(activeTemplate?.body || '');

  const handleSelectTemplate = (tpl: WhatsAppTemplate) => {
    setSelectedTplId(tpl.id);
    setEditingBody(tpl.body);
  };

  const handleSaveLoyalty = (e: React.FormEvent) => {
    e.preventDefault();
    updateLoyaltySettings({
      enabled,
      fcfaPerPoint: Math.max(100, Math.round(fcfaPerPoint)),
      fcfaValuePerPoint: Math.max(1, Math.round(fcfaValuePerPoint)),
    });
    setSavedNotice('Règles du programme fidélité enregistrées.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleSaveTemplate = () => {
    if (!activeTemplate) return;
    updateWhatsAppTemplate({ ...activeTemplate, body: editingBody });
    setSavedNotice(`Modèle "${activeTemplate.title}" mis à jour.`);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  // Construction des listes d'audiences intelligentes
  const audienceTargets = useMemo(() => {
    if (audience === 'VIP') {
      return state.customers
        .filter((c) => c.tag === 'VIP' || c.tag === 'Entreprise')
        .map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          subtitle: `${c.tag} · ${c.loyaltyPoints || 0} pts`,
          vars: {
            nom_client: c.name,
            produit: 'Nouvel Arrivage TV & Smartphones',
            montant: formatFCFA((c.loyaltyPoints || 0) * loyalty.fcfaValuePerPoint),
            date_expiration: 'Fin du mois',
          },
        }));
    }
    if (audience === 'OVERDUE') {
      return state.sales
        .filter((s) => isSaleOverdue(s))
        .map((s) => ({
          id: s.id,
          name: s.customerName,
          phone: s.customerPhone || '',
          subtitle: `${s.invoiceNumber} · Échu le ${formatDateFR(s.dueDate)} · Reste ${formatFCFA(s.balanceDue)}`,
          vars: {
            nom_client: s.customerName,
            produit: s.items.map((i) => i.productName).join(', '),
            montant: formatFCFA(s.balanceDue),
            date_expiration: formatDateFR(s.dueDate),
          },
        }));
    }
    if (audience === 'EXPIRING_WARRANTY') {
      return state.serialUnits
        .filter((u) => {
          if (u.status !== 'VENDU' || !u.warrantyExpiry) return false;
          const st = checkWarrantyStatus(u.warrantyExpiry);
          return st.valid && st.daysRemaining <= 365; // Affiche les garanties actives avec jours restants
        })
        .slice(0, 10)
        .map((u) => {
          const prod = state.products.find((p) => p.id === u.productId);
          const cus = state.customers.find((c) => c.id === u.customerId);
          const st = checkWarrantyStatus(u.warrantyExpiry);
          return {
            id: u.id,
            name: u.customerName || cus?.name || 'Client',
            phone: cus?.phone || '',
            subtitle: `${prod?.name || ''} · S/N ${u.serialNumber} · ${st.daysRemaining}j restants`,
            vars: {
              nom_client: u.customerName || cus?.name || 'Client',
              produit: prod?.name || 'Appareil',
              montant: '0 FCFA',
              date_expiration: formatDateFR(u.warrantyExpiry),
            },
          };
        });
    }
    if (audience === 'SAV_READY') {
      return state.savTickets
        .filter((t) => t.status !== 'Livré au client')
        .map((t) => ({
          id: t.id,
          name: t.customerName,
          phone: t.customerPhone,
          subtitle: `${t.ticketNumber} · ${t.productName} (${t.status})`,
          vars: {
            nom_client: t.customerName,
            produit: t.productName,
            montant: 'Sous garantie',
            date_expiration: formatDateFR(t.updatedAt),
          },
        }));
    }
    return state.customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      subtitle: `${c.quartier} · ${c.loyaltyPoints || 0} pts (${formatFCFA((c.loyaltyPoints || 0) * loyalty.fcfaValuePerPoint)})`,
      vars: {
        nom_client: c.name,
        produit: 'Offre Spéciale DREAM TELECOM',
        montant: formatFCFA((c.loyaltyPoints || 0) * loyalty.fcfaValuePerPoint),
        date_expiration: 'Fin du mois',
      },
    }));
  }, [audience, state.customers, state.sales, state.serialUnits, state.products, state.savTickets, loyalty.fcfaValuePerPoint]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Fidélité Clients &amp; Campagnes WhatsApp CRM
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Points de fidélité utilisables au POS, modèles WhatsApp dynamiques et envoi rapide par segments clients.
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice}
          </div>
        )}
      </div>

      {/* Section 1 : Règles Programme Fidélité & Solde Clients */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSaveLoyalty}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Gift className="h-4 w-4 text-emerald-600" />
              Paramètres Programme Fidélité
            </h2>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              Actif au POS
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="loy-earn" className="block font-semibold text-slate-700 mb-1">
                1 point gagné par tranche (FCFA)
              </label>
              <input
                id="loy-earn"
                type="number"
                min={100}
                step={1}
                value={fcfaPerPoint}
                onChange={(e) => setFcfaPerPoint(Math.max(100, Number(e.target.value) || 10000))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label htmlFor="loy-val" className="block font-semibold text-slate-700 mb-1">
                Valeur de 1 point (FCFA remise)
              </label>
              <input
                id="loy-val"
                type="number"
                min={1}
                step={1}
                value={fcfaValuePerPoint}
                onChange={(e) => setFcfaValuePerPoint(Math.max(1, Number(e.target.value) || 100))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-slate-600">
            Exemple : un achat de <strong>200 000 FCFA</strong> rapporte{' '}
            <strong className="font-mono text-emerald-700">
              {Math.floor(200000 / Math.max(1, fcfaPerPoint))} points
            </strong>{' '}
            soit{' '}
            <strong className="font-mono text-slate-900">
              {formatFCFA(Math.floor(200000 / Math.max(1, fcfaPerPoint)) * fcfaValuePerPoint)}
            </strong>{' '}
            de remise immédiate sur la prochaine facture.
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" />
            Enregistrer les règles
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Portefeuille Points Fidélité Clients
            </h2>
            <span className="font-mono text-xs text-slate-500">
              Total : {state.customers.reduce((s, c) => s + (c.loyaltyPoints || 0), 0)} pts
            </span>
          </div>
          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto text-xs">
            {[...state.customers]
              .sort((a, b) => (b.loyaltyPoints || 0) - (a.loyaltyPoints || 0))
              .map((c) => (
                <div key={c.id} className="flex items-center justify-between px-5 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.tag} · {c.phone}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="font-bold text-emerald-700">{c.loyaltyPoints || 0} pts</div>
                    <div className="text-[11px] text-slate-500">
                      = {formatFCFA((c.loyaltyPoints || 0) * loyalty.fcfaValuePerPoint)}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Section 2 : Modèles WhatsApp & Campagnes Ciblées */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            Modèles de Messages WhatsApp
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {state.whatsappTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  activeTemplate?.id === tpl.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tpl.title}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="wa-body" className="block font-semibold text-slate-700 mb-1">
              Texte du modèle (variables : {'{nom_client}'}, {'{produit}'}, {'{montant}'}, {'{date_expiration}'})
            </label>
            <textarea
              id="wa-body"
              rows={5}
              value={editingBody}
              onChange={(e) => setEditingBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 leading-relaxed"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" />
            Enregistrer ce modèle
          </button>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-600" />
                Envoi Rapide par Segment ({audienceTargets.length} destinataires)
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['VIP', 'Clients VIP & Entreprises'],
                  ['OVERDUE', 'Crédits en Retard'],
                  ['EXPIRING_WARRANTY', 'Suivi Garanties'],
                  ['SAV_READY', 'Dossiers SAV actifs'],
                  ['ALL', 'Tous les clients'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAudience(key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    audience === key
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto text-xs">
            {audienceTargets.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                Aucun client correspondant à ce filtre.
              </div>
            ) : (
              audienceTargets.map((target) => {
                const msg = renderWhatsAppTemplate(editingBody, target.vars);
                const link = buildCustomWhatsAppLink(target.phone, msg);
                return (
                  <div
                    key={target.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">{target.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {target.phone || 'Sans n°'} · {target.subtitle}
                      </div>
                    </div>
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Envoyer WhatsApp
                    </a>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
