'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  CreditCard,
  FileText,
  Wrench,
  Wallet,
  Truck,
  Users,
  ShieldAlert,
  Settings,
  KeyRound,
  Menu,
  X,
  Store,
  Building2,
  MapPin,
  Repeat,
  Tag,
  Barcode,
  BadgeDollarSign,
  HeartHandshake,
  Landmark,
  ChevronDown,
  ChevronRight,
  Smartphone,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { AppModule, Sale } from '@/lib/types';
import { ROLE_LABELS, formatDateFR, isSaleOverdue } from '@/lib/business-logic';
import { isBackupOverdue24h } from '@/lib/enterprise-logic';
import { DashboardView } from './DashboardView';
import { PosView } from './PosView';
import { InventoryView } from './InventoryView';
import { CreditsView } from './CreditsView';
import { InvoicesView } from './InvoicesView';
import { SavWarrantyView } from './SavWarrantyView';
import { CashRegisterView } from './CashRegisterView';
import { SuppliersView } from './SuppliersView';
import { CustomersView } from './CustomersView';
import { AuditLogView, SettingsView } from './AuditSettingsView';
import { MultiBranchView } from './MultiBranchView';
import { DeliveriesView } from './DeliveriesView';
import { TradeInView } from './TradeInView';
import { BundlesPromosView } from './BundlesPromosView';
import { LabelStudioView } from './LabelStudioView';
import { CommissionsHrView } from './CommissionsHrView';
import { LoyaltyWhatsAppView } from './LoyaltyWhatsAppView';
import { TreasuryPnlView } from './TreasuryPnlView';
import { MobileOwnerView } from './MobileOwnerView';
import { CashierPinSwitchModal } from './PinModals';

interface NavItem {
  id: AppModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'ventes',
    label: 'Ventes & Caisse',
    items: [
      { id: 'dashboard', label: 'Tableau de Bord', icon: LayoutDashboard },
      { id: 'pos', label: 'Point de Vente (POS)', icon: ShoppingCart },
      { id: 'invoices', label: 'Factures & Proformas', icon: FileText },
      { id: 'credits', label: 'Crédits & Acomptes', icon: CreditCard },
      { id: 'promos', label: 'Packs & Promotions', icon: Tag },
      { id: 'tradeins', label: 'Reprise / Troc', icon: Repeat },
    ],
  },
  {
    id: 'stock',
    label: 'Stock & Logistique',
    items: [
      { id: 'inventory', label: 'Stock & Catalogue', icon: Package },
      { id: 'branches', label: 'Multi-Boutiques', icon: Building2 },
      { id: 'deliveries', label: 'Livraisons & Pose', icon: MapPin },
      { id: 'labels', label: 'Étiquettes & Codes', icon: Barcode },
      { id: 'suppliers', label: 'Fournisseurs', icon: Truck },
    ],
  },
  {
    id: 'clients',
    label: 'Clients & SAV',
    items: [
      { id: 'customers', label: 'Clients (CRM)', icon: Users },
      { id: 'loyalty', label: 'Fidélité & WhatsApp', icon: HeartHandshake },
      { id: 'sav', label: 'Garantie & SAV', icon: Wrench },
    ],
  },
  {
    id: 'finances',
    label: 'Finances & RH',
    items: [
      { id: 'cash', label: 'Caisse & Dépenses', icon: Wallet },
      { id: 'treasury', label: 'Coffre-Fort & P&L', icon: Landmark },
      { id: 'commissions', label: 'Commissions & Paie', icon: BadgeDollarSign },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    items: [
      { id: 'audit', label: "Journal d'Audit", icon: ShieldAlert },
      { id: 'settings', label: 'Paramètres & Backup', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function AppShell() {
  const {
    state,
    currentUser,
    activeShift,
    effectiveBranchId,
    setActiveBranchFilter,
  } = useStore();
  const [activeModule, setActiveModule] = useState<AppModule>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [mobileOwnerMode, setMobileOwnerMode] = useState(false);
  const [proformaToConvert, setProformaToConvert] = useState<Sale | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    ventes: true,
    stock: true,
    clients: true,
    finances: true,
    admin: true,
  });

  const overdueCount = state.sales.filter((s) => isSaleOverdue(s)).length;
  const openSavCount = state.savTickets.filter((t) => t.status !== 'Livré au client').length;
  const inTransitCount = state.interBranchTransfers.filter(
    (t) => t.status === 'EXPEDIE_EN_TRANSIT'
  ).length;
  const pendingDeliveryCount = state.deliveryOrders.filter(
    (d) => d.status === 'A_PREPARER' || d.status === 'EN_ROUTE'
  ).length;
  const backupOverdue = isBackupOverdue24h(state.settings.lastBackupAt);

  const currentBranchName =
    effectiveBranchId === 'ALL'
      ? 'Toutes les boutiques'
      : state.branches.find((b) => b.id === effectiveBranchId)?.name ||
        'Boutique Ancien 3ème (Siège)';

  const handleNavigate = (mod: AppModule) => {
    setActiveModule(mod);
    setMobileMenuOpen(false);
  };

  const handleConvertProforma = (proforma: Sale) => {
    setProformaToConvert(proforma);
    setActiveModule('pos');
  };

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  if (mobileOwnerMode) {
    return <MobileOwnerView onExit={() => setMobileOwnerMode(false)} />;
  }

  const getAlertCount = (id: AppModule): number => {
    if (id === 'credits') return overdueCount;
    if (id === 'sav') return openSavCount;
    if (id === 'branches') return inTransitCount;
    if (id === 'deliveries') return pendingDeliveryCount;
    return 0;
  };

  const renderSidebarNav = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Marque DREAM TELECOM */}
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold tracking-tight text-white">
              {state.settings.storeName}
            </div>
            <div className="truncate text-[11px] text-slate-400">
              Enterprise Retail · Douala
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fermer le menu latéral"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation principale en 5 groupes repliables */}
      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {NAV_GROUPS.map((group) => {
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="flex w-full items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
              >
                <span>{group.label}</span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>

              {isOpen && (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;
                    const alertCount = getAlertCount(item.id);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavigate(item.id)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {alertCount > 0 && (
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              isActive ? 'text-white' : 'text-amber-400'
                            }`}
                          >
                            {alertCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Utilisateur actif + Changement rapide Code PIN */}
      <div className="border-t border-slate-800 p-3.5 space-y-2.5">
        <div className="text-xs">
          <div className="truncate font-semibold text-white">{currentUser.name}</div>
          <div className="truncate text-[11px] text-slate-400">
            {ROLE_LABELS[currentUser.role]}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPinModalOpen(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Changer d&apos;opérateur (PIN)
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Desktop fixe */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {renderSidebarNav()}
      </aside>

      {/* Sidebar Mobile tiroir */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[82vw]">{renderSidebarNav()}</aside>
        </div>
      )}

      {/* Colonne Contenu Principal */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Barre supérieure compacte */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 bg-white px-3 lg:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu de navigation"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
              {ALL_NAV_ITEMS.find((n) => n.id === activeModule)?.label}
            </span>

            {/* Sélecteur Multi-Boutiques (Admin) ou Boutique assignée (Staff) */}
            {currentUser.role === 'ADMIN' ? (
              <div className="hidden md:flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <select
                  aria-label="Sélecteur de boutique active"
                  value={effectiveBranchId}
                  onChange={(e) => setActiveBranchFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-white focus:border-slate-900 focus:outline-none max-w-[230px]"
                >
                  <option value="ALL">Toutes les boutiques (Vue Consolidée)</option>
                  {state.branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-slate-600 whitespace-nowrap">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {currentBranchName}
              </span>
            )}

            {/* Statut Hors-Ligne & Alerte Sauvegarde > 24h */}
            <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-500">
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <WifiOff className="h-3 w-3 text-emerald-600" />
                Mode Local Actif
              </span>
              {backupOverdue ? (
                <button
                  type="button"
                  onClick={() => handleNavigate('settings')}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                >
                  <AlertTriangle className="h-3 w-3" />
                  Sauvegarde &gt; 24h
                </button>
              ) : (
                <span className="whitespace-nowrap">
                  Backup : {formatDateFR(state.settings.lastBackupAt)}
                </span>
              )}
              <span className="hidden 2xl:inline text-slate-300" aria-hidden="true">·</span>
              <span className="hidden 2xl:inline whitespace-nowrap">
                {activeShift ? `Caisse ${activeShift.reference}` : 'Caisse fermée'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {(currentUser.role === 'ADMIN' || currentUser.role === 'GERANT') && (
              <button
                type="button"
                onClick={() => setMobileOwnerMode(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
                <span className="hidden sm:inline">Mode Patron Mobile</span>
                <span className="sm:hidden">Patron</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              {currentUser.name}
            </button>

            {activeModule !== 'pos' && (
              <button
                type="button"
                onClick={() => handleNavigate('pos')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <ShoppingCart className="h-4 w-4" />
                <span className="hidden sm:inline">Ouvrir Caisse POS</span>
                <span className="sm:hidden">POS</span>
              </button>
            )}
          </div>
        </header>

        {/* Zone Principale */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeModule === 'dashboard' && <DashboardView onNavigate={handleNavigate} />}
              {activeModule === 'pos' && (
                <PosView
                  key={proformaToConvert?.id || 'pos-default'}
                  proformaToConvert={proformaToConvert}
                  onClearProforma={() => setProformaToConvert(null)}
                />
              )}
              {activeModule === 'inventory' && <InventoryView />}
              {activeModule === 'credits' && <CreditsView />}
              {activeModule === 'invoices' && (
                <InvoicesView onConvertProforma={handleConvertProforma} />
              )}
              {activeModule === 'sav' && <SavWarrantyView />}
              {activeModule === 'cash' && <CashRegisterView />}
              {activeModule === 'suppliers' && <SuppliersView />}
              {activeModule === 'customers' && <CustomersView />}
              {activeModule === 'audit' && <AuditLogView />}
              {activeModule === 'settings' && <SettingsView />}
              {activeModule === 'branches' && <MultiBranchView />}
              {activeModule === 'deliveries' && <DeliveriesView />}
              {activeModule === 'tradeins' && <TradeInView />}
              {activeModule === 'promos' && <BundlesPromosView />}
              {activeModule === 'labels' && <LabelStudioView />}
              {activeModule === 'commissions' && <CommissionsHrView />}
              {activeModule === 'loyalty' && <LoyaltyWhatsAppView />}
              {activeModule === 'treasury' && <TreasuryPnlView />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Modale Changement Rapide PIN */}
      <CashierPinSwitchModal open={pinModalOpen} onClose={() => setPinModalOpen(false)} />
    </div>
  );
}

