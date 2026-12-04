'use client';

import React, { useState } from 'react';
import { ShieldAlert, KeyRound, X, CheckCircle2, Delete } from 'lucide-react';
import { useStore } from '@/lib/store';
import { ROLE_LABELS, validateManagerPin } from '@/lib/business-logic';

export function CashierPinSwitchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, currentUser, switchUserByPin } = useStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleDigit = (d: string) => {
    setError('');
    if (pin.length < 4) {
      const next = pin + d;
      setPin(next);
      if (next.length === 4) {
        const res = switchUserByPin(next);
        if (res.ok) {
          setPin('');
          onClose();
        } else {
          setError(res.error || 'Code PIN incorrect.');
          setPin('');
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = switchUserByPin(pin);
    if (res.ok) {
      setPin('');
      setError('');
      onClose();
    } else {
      setError(res.error || 'Code PIN invalide.');
      setPin('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-switch-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-slate-800" />
            <h2 id="pin-switch-title" className="text-base font-semibold text-slate-900">
              Changement rapide d&apos;opérateur (Code PIN)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre PIN"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-sm text-slate-600">
            Session active : <strong className="text-slate-900">{currentUser.name}</strong> ·{' '}
            <span>{ROLE_LABELS[currentUser.role]}</span>
          </div>

          <div>
            <label htmlFor="switch-pin-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Saisissez votre code PIN à 4 chiffres
            </label>
            <input
              id="switch-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => {
                setError('');
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder="••••"
              autoFocus
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-center font-mono text-2xl tracking-[0.6em] text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-sm font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-11 rounded-lg border border-slate-200 bg-slate-50 font-mono text-base font-semibold text-slate-900 hover:bg-slate-100 active:bg-slate-200"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
              }}
              className="h-11 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Effacer
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-11 rounded-lg border border-slate-200 bg-slate-50 font-mono text-base font-semibold text-slate-900 hover:bg-slate-100"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              aria-label="Supprimer dernier chiffre"
              className="flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              <Delete className="h-4 w-4" />
            </button>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Comptes configurés (accès rapide démonstration) :
            </p>
            <div className="space-y-1.5">
              {state.users
                .filter((u) => u.active)
                .map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      switchUserByPin(u.pin);
                      setPin('');
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      u.id === currentUser.id
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      <strong className="font-semibold">{u.name}</strong> · {ROLE_LABELS[u.role]}
                    </span>
                    <span className="font-mono text-slate-500">PIN: {u.pin}</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Valider PIN
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ManagerOverrideModal({
  open,
  title,
  description,
  onCancel,
  onApprove,
}: {
  open: boolean;
  title: string;
  description: string;
  onCancel: () => void;
  onApprove: (approverName: string, reason: string) => void;
}) {
  const { state } = useStore();
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || reason.trim().length < 4) {
      setError('Veuillez saisir un motif explicite (minimum 4 caractères).');
      return;
    }
    const approver = validateManagerPin(pin, state.users);
    if (!approver) {
      setError('Code PIN non autorisé. Seul le Patron (0000) ou le Gérant (1111) peut approuver.');
      return;
    }
    const cleanReason = reason.trim();
    setPin('');
    setReason('');
    setError('');
    onApprove(`${approver.name} (${ROLE_LABELS[approver.role]})`, cleanReason);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="override-title"
    >
      <div className="w-full max-w-md rounded-xl border border-amber-300 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5 text-amber-700">
            <ShieldAlert className="h-5 w-5" />
            <h2 id="override-title" className="text-base font-semibold text-slate-900">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fermer l'autorisation gérant"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600">{description}</p>

          <div>
            <label htmlFor="override-reason" className="block text-xs font-medium text-slate-700 mb-1">
              Motif obligatoire (enregistré au Journal d&apos;Audit)
            </label>
            <textarea
              id="override-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setError('');
                setReason(e.target.value);
              }}
              placeholder="Ex : Client fidèle VIP, achat groupé, erreur de saisie..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="override-pin" className="block text-xs font-medium text-slate-700 mb-1">
              Code PIN Gérant ou Patron
            </label>
            <input
              id="override-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => {
                setError('');
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder="••••"
              className="w-full rounded-lg border border-slate-300 px-4 py-2 text-center font-mono text-xl tracking-[0.5em] text-slate-900 focus:border-slate-900 focus:outline-none"
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              Démo : Patron PIN <span className="font-mono font-semibold">0000</span> · Gérant PIN{' '}
              <span className="font-mono font-semibold">1111</span>
            </p>
          </div>

          {error && (
            <p className="text-sm font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Autoriser l&apos;opération
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
