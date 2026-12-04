'use client';

import React, { useMemo, useState } from 'react';
import { Search, UserPlus, X, Phone, MapPin, ShieldCheck, AlertOctagon } from 'lucide-react';
import { useStore } from '@/lib/store';
import type { Customer, CustomerTag } from '@/lib/types';
import { checkWarrantyStatus, formatDateFR, formatFCFA } from '@/lib/business-logic';

const CUSTOMER_TAGS: CustomerTag[] = [
  'Client Standard',
  'VIP',
  'Revendeur',
  'Entreprise',
  'Mauvais Payeur (Liste Noire)',
];

export function CustomersView() {
  const { state, addCustomer, updateCustomer } = useStore();
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState<'ALL' | CustomerTag>('ALL');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+237 6');
  const [quartier, setQuartier] = useState('Douala');
  const [cni, setCni] = useState('');
  const [tag, setTag] = useState<CustomerTag>('Client Standard');
  const [notes, setNotes] = useState('');

  const enrichedCustomers = useMemo(() => {
    return state.customers.map((cus) => {
      const cusSales = state.sales.filter(
        (s) => s.customerId === cus.id && s.status !== 'PROFORMA' && s.status !== 'ANNULE'
      );
      const totalSpent = cusSales.reduce((s, x) => s + x.grandTotal, 0);
      const currentDebt = cusSales.reduce((s, x) => s + x.balanceDue, 0);
      const activeWarranties = state.serialUnits.filter(
        (u) => u.customerId === cus.id && checkWarrantyStatus(u.warrantyExpiry).valid
      ).length;
      const savTickets = state.savTickets.filter((t) => t.customerId === cus.id);
      return {
        customer: cus,
        sales: cusSales,
        totalSpent,
        currentDebt,
        activeWarranties,
        savTickets,
      };
    });
  }, [state.customers, state.sales, state.serialUnits, state.savTickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter(({ customer }) => {
      if (tagFilter !== 'ALL' && customer.tag !== tagFilter) return false;
      if (!q) return true;
      return (
        customer.name.toLowerCase().includes(q) ||
        customer.phone.toLowerCase().includes(q) ||
        customer.quartier.toLowerCase().includes(q)
      );
    });
  }, [enrichedCustomers, search, tagFilter]);

  const activeDetail = useMemo(
    () =>
      selectedCustomer
        ? enrichedCustomers.find((e) => e.customer.id === selectedCustomer.id) || null
        : null,
    [selectedCustomer, enrichedCustomers]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    addCustomer({
      name: name.trim(),
      phone: phone.trim(),
      quartier: quartier.trim() || 'Douala',
      cni: cni.trim() || undefined,
      tag,
      notes: notes.trim() || undefined,
    });
    setCreateOpen(false);
    setName('');
    setPhone('+237 6');
    setCni('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Répertoire Clients (CRM 360°)
          </h1>
          <p className="text-sm text-slate-500">
            Historique d&apos;achats, garanties actives, dettes en cours, avoirs et étiquettes clients
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          <UserPlus className="h-4 w-4" />
          Nouveau Client
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, téléphone WhatsApp ou quartier..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          aria-label="Filtrer par étiquette client"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value as 'ALL' | CustomerTag)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
        >
          <option value="ALL">Toutes catégories clients</option>
          {CUSTOMER_TAGS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Client &amp; Quartier</th>
                <th className="px-4 py-3 font-semibold">Statut / Étiquette</th>
                <th className="px-4 py-3 text-right font-semibold">Achats</th>
                <th className="px-4 py-3 text-right font-semibold">Total Dépensé</th>
                <th className="px-4 py-3 text-right font-semibold">Garanties</th>
                <th className="px-4 py-3 text-right font-semibold">Solde Dette</th>
                <th className="px-4 py-3 text-right font-semibold">Fiche</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(({ customer, sales, totalSpent, currentDebt, activeWarranties }) => (
                <tr key={customer.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{customer.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {customer.phone} · {customer.quartier}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`font-semibold ${
                        customer.tag === 'Mauvais Payeur (Liste Noire)'
                          ? 'text-red-700'
                          : customer.tag === 'VIP'
                          ? 'text-emerald-700'
                          : customer.tag === 'Revendeur' || customer.tag === 'Entreprise'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {customer.tag}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{sales.length}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                    {formatFCFA(totalSpent)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-700 font-semibold">
                    {activeWarranties} active(s)
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                    <span className={currentDebt > 0 ? 'text-red-700' : 'text-slate-400'}>
                      {formatFCFA(currentDebt)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedCustomer(customer)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      Profil 360°
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODALE PROFIL 360° CLIENT */}
      {activeDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {activeDetail.customer.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" /> {activeDetail.customer.phone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {activeDetail.customer.quartier}
                  </span>
                  {activeDetail.customer.cni && (
                    <span className="font-mono">CNI : {activeDetail.customer.cni}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Fermer fiche client"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs max-h-[75vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label htmlFor="edit-cus-tag" className="block text-[11px] text-slate-500 mb-1">
                    Étiquette CRM :
                  </label>
                  <select
                    id="edit-cus-tag"
                    value={activeDetail.customer.tag}
                    onChange={(e) =>
                      updateCustomer({
                        ...activeDetail.customer,
                        tag: e.target.value as CustomerTag,
                      })
                    }
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                  >
                    {CUSTOMER_TAGS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-5 font-mono">
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">Total Achats</div>
                    <div className="text-sm font-bold text-slate-900">
                      {formatFCFA(activeDetail.totalSpent)}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">Dette Actuelle</div>
                    <div className="text-sm font-bold text-red-700">
                      {formatFCFA(activeDetail.currentDebt)}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">Avoir Disponible</div>
                    <div className="text-sm font-bold text-emerald-700">
                      {formatFCFA(activeDetail.customer.creditNoteBalance)}
                    </div>
                  </div>
                </div>
              </div>

              {activeDetail.customer.tag === 'Mauvais Payeur (Liste Noire)' && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-800">
                  <AlertOctagon className="h-4 w-4 shrink-0" />
                  Client signalé en Liste Noire : les nouvelles ventes à crédit sont bloquées au comptoir.
                </div>
              )}

              <div>
                <h3 className="font-bold text-slate-900 mb-2">
                  Factures &amp; Crédits ({activeDetail.sales.length})
                </h3>
                {activeDetail.sales.length === 0 ? (
                  <p className="text-slate-400">Aucune facture enregistrée.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {activeDetail.sales.map((s) => (
                      <div key={s.id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            {s.invoiceNumber} · {formatDateFR(s.date)}
                          </div>
                          <div className="text-slate-500">
                            {s.items.map((i) => i.productName).join(', ')}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-bold">{formatFCFA(s.grandTotal)}</div>
                          {s.balanceDue > 0 ? (
                            <div className="text-red-700 font-semibold">
                              Reste {formatFCFA(s.balanceDue)}
                            </div>
                          ) : (
                            <div className="text-emerald-700">Soldé</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Tickets SAV ({activeDetail.savTickets.length})
                </h3>
                {activeDetail.savTickets.length === 0 ? (
                  <p className="text-slate-400">Aucun retour SAV pour ce client.</p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {activeDetail.savTickets.map((t) => (
                      <div key={t.id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-mono font-bold">{t.ticketNumber} · {t.productName}</div>
                          <div className="text-slate-500">{t.reportedIssue}</div>
                        </div>
                        <span className="font-semibold text-amber-700">{t.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE CRÉATION CLIENT */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Ajouter un Client</h2>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Fermer" className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nom complet / Entreprise *</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Téléphone / WhatsApp *</label>
                  <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quartier</label>
                  <input type="text" value={quartier} onChange={(e) => setQuartier(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">N° CNI (optionnel)</label>
                  <input type="text" value={cni} onChange={(e) => setCni(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Étiquette</label>
                  <select value={tag} onChange={(e) => setTag(e.target.value as CustomerTag)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2">
                    {CUSTOMER_TAGS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Annuler</button>
                <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white">Créer la fiche</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
