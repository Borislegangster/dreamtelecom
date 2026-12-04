'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type {
  AppState,
  AuditActionType,
  AuditLogEntry,
  Branch,
  CashShift,
  CommissionPayout,
  Customer,
  DeliveryMode,
  DeliveryOrder,
  DeliveryStatus,
  Expense,
  FeeBillingMode,
  InstallmentPayment,
  InterBranchTransfer,
  InterBranchTransferItem,
  LoyaltySettings,
  ParkedCart,
  PaymentMethod,
  PaymentSplit,
  PhysicalInventoryReport,
  Product,
  ProductBundle,
  PromoCampaign,
  PurchaseOrder,
  PurchaseOrderItem,
  SalaryAdvance,
  Sale,
  SaleItem,
  SaleType,
  SavStatus,
  SavTicket,
  SerialStatus,
  SerialUnit,
  StockLocation,
  StockMovement,
  StockTransfer,
  StoreSettings,
  Supplier,
  TradeInRecord,
  TreasuryAccountType,
  TreasuryTransaction,
  UserAccount,
  WhatsAppTemplate,
} from './types';
import { createSeedState } from './seed-data';
import { upgradeStateToEnterprise } from './seed-enterprise';
import {
  addMonthsToDate,
  calculateShiftExpectedTotals,
  calculateZClosingDiscrepancies,
  formatFCFA,
} from './business-logic';
import {
  CAMEROON_VAT_RATE,
  calculateCameroonVAT,
  calculateLoyaltyEarned,
} from './enterprise-logic';

const STORAGE_KEY = 'dream_telecom_pos_state_v1';

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface DeliveryCheckoutInput {
  quartier: string;
  landmark: string;
  receiverPhone: string;
  scheduledDate: string;
  timeSlot: string;
  deliveryMode: DeliveryMode;
  installationType: string;
  deliveryFee: number;
  installationFee: number;
  feeBillingMode: FeeBillingMode;
  codAmountToCollect: number;
  assignedTo: string;
}

export interface CreateSaleInput {
  type: SaleType;
  items: SaleItem[];
  globalDiscount: number;
  payments: PaymentSplit[];
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerNiu?: string;
  customerRccm?: string;
  salespersonName: string;
  brokerName?: string;
  brokerCommissionFCFA?: number;
  dueDate?: string;
  notes?: string;
  convertedFromProformaId?: string;
  // Enterprise extensions
  branchId?: string;
  vatEnabled?: boolean;
  promoId?: string;
  promoCodeUsed?: string;
  promoDiscountFCFA?: number;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscountFCFA?: number;
  tradeInId?: string;
  tradeInLabel?: string;
  tradeInDeductionFCFA?: number;
  deliveryDetails?: DeliveryCheckoutInput;
}

export interface StoreContextValue {
  state: AppState;
  hydrated: boolean;
  currentUser: UserAccount;
  activeShift: CashShift | undefined;
  effectiveBranchId: string; // 'ALL' pour Patron vue consolidée, ou branchId actif
  activeBranchForTransaction: string; // Toujours un branchId concret (jamais 'ALL')
  // Auth & Audit
  switchUserByPin: (pin: string) => { ok: boolean; user?: UserAccount; error?: string };
  logAudit: (params: {
    actionType: AuditActionType;
    entityRef: string;
    beforeValue: string;
    afterValue: string;
    reason: string;
    approvedBy?: string;
  }) => void;
  // Products & Inventory
  addProduct: (product: Omit<Product, 'id'>, initialSerials?: string[], initialLocation?: StockLocation) => void;
  updateProduct: (product: Product) => void;
  addSerialUnits: (productId: string, serialNumbers: string[], location: StockLocation, supplierId?: string, batchRef?: string) => void;
  adjustStock: (params: {
    productId: string;
    location: StockLocation;
    deltaQty?: number;
    serialId?: string;
    newSerialStatus?: SerialStatus;
    type: 'CASSE_PERTE' | 'INVENTAIRE' | 'ENTREE';
    reason: string;
    approvedBy?: string;
  }) => void;
  createStockTransfer: (params: {
    productId: string;
    fromLocation: StockLocation;
    toLocation: StockLocation;
    quantity: number;
    serialNumbers?: string[];
    note?: string;
  }) => void;
  confirmStockTransfer: (transferId: string) => void;
  recordPhysicalInventory: (report: Omit<PhysicalInventoryReport, 'id' | 'reference' | 'date' | 'userId' | 'userName'>, applyAdjustments: boolean) => void;
  // Sales & POS
  completeSale: (input: CreateSaleInput) => Sale;
  voidSale: (saleId: string, reason: string, approvedBy: string) => void;
  parkCart: (cart: Omit<ParkedCart, 'id' | 'createdAt'>) => void;
  removeParkedCart: (parkedId: string) => void;
  // Credits & Installments
  recordInstallment: (params: {
    saleId: string;
    amount: number;
    method: PaymentMethod;
    txRef?: string;
    senderPhone?: string;
    note?: string;
  }) => InstallmentPayment | null;
  // SAV & Warranty
  createSavTicket: (params: Omit<SavTicket, 'id' | 'ticketNumber' | 'date' | 'updatedAt' | 'status'>) => SavTicket;
  updateSavTicket: (
    ticketId: string,
    updates: {
      status?: SavStatus;
      technicianNotes?: string;
      resolution?: 'REPARATION' | 'ECHANGE' | 'AVOIR';
      replacementSerialNumber?: string;
      creditNoteAmount?: number;
    }
  ) => void;
  // Cash & Expenses
  openCashShift: (openingFloat: number) => CashShift;
  addExpense: (expense: Omit<Expense, 'id' | 'date' | 'userId' | 'userName' | 'shiftId'>) => void;
  closeCashShift: (params: {
    shiftId: string;
    declaredCash: number;
    declaredMomo: number;
    declaredOm: number;
    denominations?: Record<number, number>;
    closingNote: string;
  }) => CashShift | null;
  // Suppliers & Purchasing
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Supplier;
  createPurchaseOrder: (params: {
    supplierId: string;
    items: PurchaseOrderItem[];
    amountPaid: number;
    paymentMethod: PaymentMethod;
    note?: string;
  }) => PurchaseOrder;
  paySupplierBalance: (purchaseOrderId: string, amount: number, method: PaymentMethod, note?: string) => void;
  // Customers
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt' | 'creditNoteBalance'>) => Customer;
  updateCustomer: (customer: Customer) => void;
  // Settings & Users & Backup
  updateSettings: (settings: StoreSettings) => void;
  addUser: (user: Omit<UserAccount, 'id'>) => void;
  updateUser: (user: UserAccount) => void;
  restoreBackup: (jsonString: string) => { ok: boolean; error?: string };
  markBackupExported: () => void;
  resetDemoData: () => void;
  // Module 12 : Multi-Boutiques & Transferts Inter-Boutiques
  setActiveBranchFilter: (branchId: string) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => Branch;
  createInterBranchTransfer: (params: {
    fromBranchId: string;
    toBranchId: string;
    items: InterBranchTransferItem[];
    note?: string;
  }) => InterBranchTransfer;
  receiveInterBranchTransfer: (params: {
    transferId: string;
    receivedItems: {
      productId: string;
      quantityReceived: number;
      serialsReceived: string[];
      discrepancyNote?: string;
    }[];
    disputeSummary?: string;
  }) => void;
  // Module 13 : Livraison & Installation
  createDeliveryOrder: (
    order: Omit<DeliveryOrder, 'id' | 'reference' | 'createdAt' | 'status' | 'codRemitted'>
  ) => DeliveryOrder;
  updateDeliveryStatus: (orderId: string, status: DeliveryStatus, assignedTo?: string) => void;
  completeDeliveryPOD: (orderId: string, signatureDataUrl: string, podNotes: string) => void;
  remitDeliveryCOD: (orderId: string) => void;
  // Module 14 : Reprise / Troc & Occasion
  createTradeIn: (
    record: Omit<
      TradeInRecord,
      'id' | 'reference' | 'date' | 'status' | 'createdProductId' | 'createdSerialUnitId' | 'recordedBy'
    >,
    directPurchase?: boolean
  ) => TradeInRecord;
  // Module 15 : Packs & Promotions
  addBundle: (bundle: Omit<ProductBundle, 'id'>) => void;
  toggleBundle: (bundleId: string) => void;
  addPromo: (promo: Omit<PromoCampaign, 'id' | 'currentUses'>) => void;
  togglePromo: (promoId: string) => void;
  // Module 17 : Commissions & Avances sur Salaire
  payCommission: (params: {
    recipientType: 'VENDEUR' | 'DEMARCHEUR';
    recipientId?: string;
    recipientName: string;
    amount: number;
    method: PaymentMethod;
    sourceAccount: TreasuryAccountType;
    note?: string;
  }) => CommissionPayout;
  recordSalaryAdvance: (params: {
    userId: string;
    amount: number;
    method: PaymentMethod;
    reason: string;
  }) => SalaryAdvance | null;
  // Module 18 : Fidélité & Templates WhatsApp
  updateLoyaltySettings: (loyalty: LoyaltySettings) => void;
  updateWhatsAppTemplate: (template: WhatsAppTemplate) => void;
  // Module 19 : Trésorerie & Coffre-Fort
  recordTreasuryTransfer: (params: {
    type: TreasuryTransaction['type'];
    fromAccount?: TreasuryAccountType;
    toAccount?: TreasuryAccountType;
    amount: number;
    reason: string;
    approvedBy?: string;
  }) => TreasuryTransaction;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createSeedState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as AppState;
          if (parsed && Array.isArray(parsed.products)) {
            setState(parsed.schemaVersion >= 2 ? parsed : upgradeStateToEnterprise(parsed));
          }
        }
      } catch {
        // Fallback silencieux vers les données initiales si le stockage est corrompu
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota localStorage dépassé — ignoré proprement
    }
  }, [state, hydrated]);

  const currentUser = useMemo(() => {
    return (
      state.users.find((u) => u.id === state.currentUserId) ||
      state.users[0]
    );
  }, [state.users, state.currentUserId]);

  const effectiveBranchId = useMemo(() => {
    if (currentUser.role === 'ADMIN') {
      return state.activeBranchFilter || 'ALL';
    }
    return currentUser.branchId || 'br-siege';
  }, [currentUser, state.activeBranchFilter]);

  const activeBranchForTransaction = useMemo(() => {
    if (effectiveBranchId !== 'ALL') return effectiveBranchId;
    return currentUser.branchId || 'br-siege';
  }, [effectiveBranchId, currentUser.branchId]);

  const activeShift = useMemo(() => {
    return (
      state.shifts.find(
        (s) =>
          s.status === 'OUVERTE' &&
          (effectiveBranchId === 'ALL' || (s.branchId || 'br-siege') === effectiveBranchId)
      ) || state.shifts.find((s) => s.status === 'OUVERTE')
    );
  }, [state.shifts, effectiveBranchId]);

  const makeAudit = useCallback(
    (
      user: UserAccount,
      params: {
        actionType: AuditActionType;
        entityRef: string;
        beforeValue: string;
        afterValue: string;
        reason: string;
        approvedBy?: string;
        branchId?: string;
      }
    ): AuditLogEntry => ({
      id: uid('aud'),
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      ...params,
    }),
    []
  );

  const logAudit = useCallback(
    (params: {
      actionType: AuditActionType;
      entityRef: string;
      beforeValue: string;
      afterValue: string;
      reason: string;
      approvedBy?: string;
      branchId?: string;
    }) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          auditLogs: [makeAudit(user, params), ...prev.auditLogs],
        };
      });
    },
    [makeAudit]
  );

  const switchUserByPin = useCallback(
    (pin: string): { ok: boolean; user?: UserAccount; error?: string } => {
      const cleaned = pin.trim();
      const target = state.users.find((u) => u.active && u.pin === cleaned);
      if (!target) {
        return { ok: false, error: 'Code PIN invalide ou compte désactivé.' };
      }
      setState((prev) => {
        const previousUser =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          currentUserId: target.id,
          auditLogs: [
            makeAudit(target, {
              actionType: 'CONNEXION_PIN',
              entityRef: target.id,
              beforeValue: previousUser.name,
              afterValue: target.name,
              reason: 'Changement rapide de session par code PIN',
            }),
            ...prev.auditLogs,
          ],
        };
      });
      return { ok: true, user: target };
    },
    [state.users, makeAudit]
  );

  const addProduct = useCallback(
    (
      productData: Omit<Product, 'id'>,
      initialSerials: string[] = [],
      initialLocation: StockLocation = 'BOUTIQUE'
    ) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const productId = uid('prd');
        const newProduct: Product = { ...productData, id: productId };
        const now = new Date().toISOString();

        const newUnits: SerialUnit[] =
          newProduct.trackingMode === 'SERIALIZED'
            ? initialSerials
                .map((s) => s.trim())
                .filter(Boolean)
                .map((sn) => ({
                  id: uid('su'),
                  productId,
                  serialNumber: sn,
                  status: 'EN_STOCK',
                  location: initialLocation,
                  receivedAt: now,
                }))
            : [];

        const qtyAdded =
          newProduct.trackingMode === 'SERIALIZED'
            ? newUnits.length
            : newProduct.qtyShowroom + newProduct.qtyWarehouse;

        const movements: StockMovement[] =
          qtyAdded > 0
            ? [
                {
                  id: uid('mv'),
                  date: now,
                  type: 'ENTREE',
                  productId,
                  productName: newProduct.name,
                  quantity: qtyAdded,
                  serialNumbers: newUnits.map((u) => u.serialNumber),
                  toLocation: initialLocation,
                  userId: user.id,
                  userName: user.name,
                  note: 'Stock initial création article',
                },
                ...prev.stockMovements,
              ]
            : prev.stockMovements;

        return {
          ...prev,
          products: [newProduct, ...prev.products],
          serialUnits: [...newUnits, ...prev.serialUnits],
          stockMovements: movements,
        };
      });
    },
    []
  );

  const updateProduct = useCallback((product: Product) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === product.id ? product : p)),
    }));
  }, []);

  const addSerialUnits = useCallback(
    (
      productId: string,
      serialNumbers: string[],
      location: StockLocation,
      supplierId?: string,
      batchRef?: string
    ) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const prod = prev.products.find((p) => p.id === productId);
        if (!prod) return prev;
        const existingSet = new Set(
          prev.serialUnits.map((u) => u.serialNumber.toUpperCase())
        );
        const now = new Date().toISOString();
        const uniqueClean = serialNumbers
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && !existingSet.has(s.toUpperCase()));
        if (uniqueClean.length === 0) return prev;

        const newUnits: SerialUnit[] = uniqueClean.map((sn) => ({
          id: uid('su'),
          productId,
          serialNumber: sn,
          status: 'EN_STOCK',
          location,
          receivedAt: now,
          supplierId,
          batchRef,
        }));

        const mv: StockMovement = {
          id: uid('mv'),
          date: now,
          type: 'ENTREE',
          productId,
          productName: prod.name,
          quantity: newUnits.length,
          serialNumbers: uniqueClean,
          toLocation: location,
          userId: user.id,
          userName: user.name,
          note: batchRef ? `Entrée lot ${batchRef}` : 'Ajout manuel numéros de série',
        };

        return {
          ...prev,
          serialUnits: [...newUnits, ...prev.serialUnits],
          stockMovements: [mv, ...prev.stockMovements],
        };
      });
    },
    []
  );

  const adjustStock = useCallback(
    (params: {
      productId: string;
      location: StockLocation;
      deltaQty?: number;
      serialId?: string;
      newSerialStatus?: SerialStatus;
      type: 'CASSE_PERTE' | 'INVENTAIRE' | 'ENTREE';
      reason: string;
      approvedBy?: string;
    }) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const prod = prev.products.find((p) => p.id === params.productId);
        if (!prod) return prev;
        const now = new Date().toISOString();

        let products = prev.products;
        let serialUnits = prev.serialUnits;
        let beforeVal = '';
        let afterVal = '';
        let qtyDelta = params.deltaQty ?? 0;
        let serialNumbers: string[] | undefined;

        if (prod.trackingMode === 'QUANTITY') {
          const prevQty =
            params.location === 'BOUTIQUE' ? prod.qtyShowroom : prod.qtyWarehouse;
          const nextQty = Math.max(0, prevQty + qtyDelta);
          beforeVal = `${prod.name} (${params.location}): ${prevQty}`;
          afterVal = `${prod.name} (${params.location}): ${nextQty}`;
          products = prev.products.map((p) =>
            p.id === prod.id
              ? params.location === 'BOUTIQUE'
                ? { ...p, qtyShowroom: nextQty }
                : { ...p, qtyWarehouse: nextQty }
              : p
          );
        } else if (params.serialId && params.newSerialStatus) {
          const unit = prev.serialUnits.find((u) => u.id === params.serialId);
          if (!unit) return prev;
          beforeVal = `${unit.serialNumber}: ${unit.status}`;
          afterVal = `${unit.serialNumber}: ${params.newSerialStatus}`;
          serialNumbers = [unit.serialNumber];
          qtyDelta = params.newSerialStatus === 'EN_STOCK' ? 1 : -1;
          serialUnits = prev.serialUnits.map((u) =>
            u.id === unit.id ? { ...u, status: params.newSerialStatus! } : u
          );
        }

        const mv: StockMovement = {
          id: uid('mv'),
          date: now,
          type: params.type,
          productId: prod.id,
          productName: prod.name,
          quantity: qtyDelta,
          serialNumbers,
          fromLocation: qtyDelta < 0 ? params.location : undefined,
          toLocation: qtyDelta > 0 ? params.location : undefined,
          userId: user.id,
          userName: user.name,
          note: params.reason,
        };

        return {
          ...prev,
          products,
          serialUnits,
          stockMovements: [mv, ...prev.stockMovements],
          auditLogs: [
            makeAudit(user, {
              actionType: 'AJUSTEMENT_STOCK',
              entityRef: prod.sku,
              beforeValue: beforeVal,
              afterValue: afterVal,
              reason: params.reason,
              approvedBy: params.approvedBy,
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  const createStockTransfer = useCallback(
    (params: {
      productId: string;
      fromLocation: StockLocation;
      toLocation: StockLocation;
      quantity: number;
      serialNumbers?: string[];
      note?: string;
    }) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const prod = prev.products.find((p) => p.id === params.productId);
        if (!prod) return prev;
        const ref = `TRF-2026-${String(prev.stockTransfers.length + 15).padStart(4, '0')}`;
        const transfer: StockTransfer = {
          id: uid('tr'),
          reference: ref,
          date: new Date().toISOString(),
          productId: prod.id,
          productName: prod.name,
          quantity: params.quantity,
          serialNumbers: params.serialNumbers,
          fromLocation: params.fromLocation,
          toLocation: params.toLocation,
          status: 'EN_ATTENTE',
          createdBy: user.name,
          note: params.note,
        };
        return {
          ...prev,
          stockTransfers: [transfer, ...prev.stockTransfers],
        };
      });
    },
    []
  );

  const confirmStockTransfer = useCallback(
    (transferId: string) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const tr = prev.stockTransfers.find((t) => t.id === transferId);
        if (!tr || tr.status === 'CONFIRME') return prev;
        const prod = prev.products.find((p) => p.id === tr.productId);
        if (!prod) return prev;
        const now = new Date().toISOString();

        let products = prev.products;
        let serialUnits = prev.serialUnits;

        if (prod.trackingMode === 'QUANTITY') {
          products = prev.products.map((p) => {
            if (p.id !== prod.id) return p;
            if (tr.fromLocation === 'DEPOT' && tr.toLocation === 'BOUTIQUE') {
              const moved = Math.min(p.qtyWarehouse, tr.quantity);
              return {
                ...p,
                qtyWarehouse: p.qtyWarehouse - moved,
                qtyShowroom: p.qtyShowroom + moved,
              };
            }
            const moved = Math.min(p.qtyShowroom, tr.quantity);
            return {
              ...p,
              qtyShowroom: p.qtyShowroom - moved,
              qtyWarehouse: p.qtyWarehouse + moved,
            };
          });
        } else if (tr.serialNumbers && tr.serialNumbers.length > 0) {
          const snSet = new Set(tr.serialNumbers);
          serialUnits = prev.serialUnits.map((u) =>
            u.productId === prod.id && snSet.has(u.serialNumber)
              ? { ...u, location: tr.toLocation }
              : u
          );
        }

        const mv: StockMovement = {
          id: uid('mv'),
          date: now,
          type: 'TRANSFERT',
          productId: prod.id,
          productName: prod.name,
          quantity: tr.quantity,
          serialNumbers: tr.serialNumbers,
          fromLocation: tr.fromLocation,
          toLocation: tr.toLocation,
          userId: user.id,
          userName: user.name,
          note: `Bon ${tr.reference} confirmé`,
        };

        return {
          ...prev,
          products,
          serialUnits,
          stockTransfers: prev.stockTransfers.map((t) =>
            t.id === transferId
              ? { ...t, status: 'CONFIRME', confirmedBy: user.name, confirmedAt: now }
              : t
          ),
          stockMovements: [mv, ...prev.stockMovements],
          auditLogs: [
            makeAudit(user, {
              actionType: 'TRANSFERT_STOCK',
              entityRef: tr.reference,
              beforeValue: `${tr.fromLocation} (${tr.quantity}x ${prod.name})`,
              afterValue: `${tr.toLocation} (${tr.quantity}x ${prod.name})`,
              reason: tr.note || 'Confirmation bon de transfert',
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  const recordPhysicalInventory = useCallback(
    (
      reportData: Omit<
        PhysicalInventoryReport,
        'id' | 'reference' | 'date' | 'userId' | 'userName'
      >,
      applyAdjustments: boolean
    ) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const now = new Date().toISOString();
        const ref = `INV-2026-${String(prev.inventoryReports.length + 1).padStart(4, '0')}`;
        const report: PhysicalInventoryReport = {
          ...reportData,
          id: uid('inv'),
          reference: ref,
          date: now,
          userId: user.id,
          userName: user.name,
        };

        let products = prev.products;
        const newMovements: StockMovement[] = [];

        if (applyAdjustments) {
          const varianceMap = new Map(
            report.items.filter((i) => i.varianceQty !== 0).map((i) => [i.productId, i])
          );
          products = prev.products.map((p) => {
            const item = varianceMap.get(p.id);
            if (!item || p.trackingMode !== 'QUANTITY') return p;
            newMovements.push({
              id: uid('mv'),
              date: now,
              type: 'INVENTAIRE',
              productId: p.id,
              productName: p.name,
              quantity: item.varianceQty,
              toLocation: item.varianceQty > 0 ? report.location : undefined,
              fromLocation: item.varianceQty < 0 ? report.location : undefined,
              userId: user.id,
              userName: user.name,
              note: `Ajustement inventaire ${ref}`,
            });
            return report.location === 'BOUTIQUE'
              ? { ...p, qtyShowroom: Math.max(0, item.countedQty) }
              : { ...p, qtyWarehouse: Math.max(0, item.countedQty) };
          });
        }

        return {
          ...prev,
          products,
          inventoryReports: [report, ...prev.inventoryReports],
          stockMovements: [...newMovements, ...prev.stockMovements],
          auditLogs: [
            makeAudit(user, {
              actionType: 'AJUSTEMENT_STOCK',
              entityRef: ref,
              beforeValue: `Inventaire physique (${report.location})`,
              afterValue: `Écart total : ${report.totalVarianceUnits} unités (${formatFCFA(report.totalVarianceValueFCFA)})`,
              reason: report.note || 'Inventaire physique périodique',
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  const completeSale = useCallback(
    (input: CreateSaleInput): Sale => {
      const now = new Date().toISOString();
      const saleBranchId = input.branchId || activeBranchForTransaction;
      const subtotal = input.items.reduce(
        (sum, it) => sum + Math.round(it.unitPrice * it.quantity),
        0
      );
      const deliveryFeeBilled =
        input.deliveryDetails && input.deliveryDetails.feeBillingMode === 'FACTURE_CLIENT'
          ? Math.round(input.deliveryDetails.deliveryFee || 0)
          : 0;
      const installationFeeBilled =
        input.deliveryDetails && input.deliveryDetails.feeBillingMode === 'FACTURE_CLIENT'
          ? Math.round(input.deliveryDetails.installationFee || 0)
          : 0;

      const totalDiscounts =
        Math.round(input.globalDiscount || 0) +
        Math.round(input.promoDiscountFCFA || 0) +
        Math.round(input.loyaltyDiscountFCFA || 0);

      const netHTBeforeTradeIn = Math.max(
        0,
        subtotal + deliveryFeeBilled + installationFeeBilled - totalDiscounts
      );

      const vatCalc = calculateCameroonVAT(
        netHTBeforeTradeIn,
        Boolean(input.vatEnabled),
        CAMEROON_VAT_RATE
      );

      const tradeInDeduction = Math.min(
        vatCalc.totalTTC,
        Math.max(0, Math.round(input.tradeInDeductionFCFA || 0))
      );
      const grandTotal = Math.max(0, vatCalc.totalTTC - tradeInDeduction);

      const amountPaid =
        input.type === 'PROFORMA'
          ? 0
          : input.payments.reduce((sum, p) => sum + Math.round(p.amount), 0);
      const effectivePaid = Math.min(amountPaid, grandTotal);
      const balanceDue =
        input.type === 'PROFORMA'
          ? grandTotal
          : Math.max(0, grandTotal - effectivePaid);

      const status: Sale['status'] =
        input.type === 'PROFORMA'
          ? 'PROFORMA'
          : balanceDue === 0
          ? 'PAYE'
          : 'PARTIEL';

      const nextNum = state.invoiceCounter + 1;
      const prefix = input.type === 'PROFORMA' ? 'PRO-2026-' : 'DT-2026-';
      const invoiceNumber = `${prefix}${String(nextNum).padStart(6, '0')}`;

      const enrichedItems: SaleItem[] = input.items.map((it) => ({
        ...it,
        warrantyExpiry:
          input.type !== 'PROFORMA' && it.warrantyMonths > 0
            ? addMonthsToDate(now, it.warrantyMonths)
            : undefined,
      }));

      const loyaltyCfg = state.settings.loyalty || {
        enabled: true,
        fcfaPerPoint: 10000,
        fcfaValuePerPoint: 100,
      };
      const loyaltyPointsEarned =
        input.type !== 'PROFORMA' && input.customerId && loyaltyCfg.enabled
          ? calculateLoyaltyEarned(effectivePaid, loyaltyCfg.fcfaPerPoint)
          : 0;

      const deliveryOrderId =
        input.type !== 'PROFORMA' && input.deliveryDetails ? uid('del') : undefined;

      const newSale: Sale = {
        id: uid('sale'),
        invoiceNumber,
        date: now,
        branchId: saleBranchId,
        type: input.type,
        status,
        cashierId: currentUser.id,
        cashierName: currentUser.name,
        salespersonName: input.salespersonName || currentUser.name,
        brokerName: input.brokerName?.trim() || undefined,
        brokerCommissionFCFA: input.brokerCommissionFCFA || 0,
        customerId: input.customerId,
        customerName: input.customerName.trim() || 'Client Comptoir',
        customerPhone: input.customerPhone?.trim() || undefined,
        customerNiu: input.customerNiu?.trim() || undefined,
        customerRccm: input.customerRccm?.trim() || undefined,
        items: enrichedItems,
        subtotal,
        globalDiscount: Math.round(input.globalDiscount || 0),
        promoCodeUsed: input.promoCodeUsed,
        promoDiscountFCFA: input.promoDiscountFCFA || 0,
        loyaltyPointsRedeemed: input.loyaltyPointsRedeemed || 0,
        loyaltyDiscountFCFA: input.loyaltyDiscountFCFA || 0,
        loyaltyPointsEarned,
        tradeInId: input.tradeInId,
        tradeInLabel: input.tradeInLabel,
        tradeInDeductionFCFA: tradeInDeduction,
        deliveryFeeBilledFCFA: deliveryFeeBilled,
        installationFeeBilledFCFA: installationFeeBilled,
        vatEnabled: Boolean(input.vatEnabled),
        vatRate: input.vatEnabled ? CAMEROON_VAT_RATE : 0,
        totalHT: vatCalc.totalHT,
        vatAmount: vatCalc.vatAmount,
        grandTotal,
        payments: input.type === 'PROFORMA' ? [] : input.payments,
        amountPaid: effectivePaid,
        balanceDue,
        dueDate: input.dueDate,
        delivered:
          input.type === 'ACOMPTE'
            ? balanceDue === 0
            : input.deliveryDetails
            ? false
            : input.type !== 'PROFORMA',
        deliveryOrderId,
        installments: [],
        shiftId: input.type === 'PROFORMA' ? undefined : activeShift?.id,
        notes: input.notes,
      };

      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        let products = prev.products;
        let serialUnits = prev.serialUnits;
        const newMovements: StockMovement[] = [];
        const newAudits: AuditLogEntry[] = [];

        if (input.type !== 'PROFORMA') {
          const targetSerialStatus: SerialStatus =
            input.type === 'ACOMPTE' && balanceDue > 0 ? 'RESERVE' : 'VENDU';

          for (const item of enrichedItems) {
            if (item.overrideApprovedBy) {
              newAudits.push(
                makeAudit(user, {
                  actionType: 'DEROGATION_PRIX',
                  entityRef: invoiceNumber,
                  beforeValue: `${item.productName} : Plancher ${formatFCFA(item.floorPrice)}`,
                  afterValue: `Vendu à ${formatFCFA(item.unitPrice)}`,
                  reason: item.overrideReason || 'Dérogation prix plancher',
                  approvedBy: item.overrideApprovedBy,
                })
              );
            }

            if (item.trackingMode === 'SERIALIZED') {
              const snSet = new Set(item.serialNumbers);
              serialUnits = serialUnits.map((u) =>
                u.productId === item.productId && snSet.has(u.serialNumber)
                  ? {
                      ...u,
                      status: targetSerialStatus,
                      saleId: newSale.id,
                      invoiceNumber: newSale.invoiceNumber,
                      customerId: newSale.customerId,
                      customerName: newSale.customerName,
                      soldAt: now,
                      warrantyExpiry: item.warrantyExpiry,
                    }
                  : u
              );
              newMovements.push({
                id: uid('mv'),
                date: now,
                type: 'VENTE',
                productId: item.productId,
                productName: item.productName,
                quantity: -item.quantity,
                serialNumbers: item.serialNumbers,
                fromLocation: 'BOUTIQUE',
                userId: user.id,
                userName: user.name,
                note: `${input.type === 'ACOMPTE' ? 'Réservation' : 'Vente'} ${invoiceNumber}`,
              });
            } else {
              products = products.map((p) => {
                if (p.id !== item.productId) return p;
                const fromShowroom = Math.min(p.qtyShowroom, item.quantity);
                const remaining = item.quantity - fromShowroom;
                return {
                  ...p,
                  qtyShowroom: Math.max(0, p.qtyShowroom - fromShowroom),
                  qtyWarehouse: Math.max(0, p.qtyWarehouse - remaining),
                };
              });
              newMovements.push({
                id: uid('mv'),
                date: now,
                type: 'VENTE',
                productId: item.productId,
                productName: item.productName,
                quantity: -item.quantity,
                fromLocation: 'BOUTIQUE',
                userId: user.id,
                userName: user.name,
                note: `Vente ${invoiceNumber}`,
              });
            }
          }
        }

        const updatedSales = input.convertedFromProformaId
          ? prev.sales.map((s) =>
              s.id === input.convertedFromProformaId
                ? { ...s, status: 'CONVERTI' as const }
                : s
            )
          : prev.sales;

        // Mise à jour points fidélité client
        const updatedCustomers =
          input.type !== 'PROFORMA' && input.customerId
            ? prev.customers.map((c) => {
                if (c.id !== input.customerId) return c;
                const currentPts = c.loyaltyPoints || 0;
                const nextPts = Math.max(
                  0,
                  currentPts - (input.loyaltyPointsRedeemed || 0) + loyaltyPointsEarned
                );
                return { ...c, loyaltyPoints: nextPts };
              })
            : prev.customers;

        // Mise à jour compteur code promo
        const updatedPromos =
          input.type !== 'PROFORMA' && input.promoId
            ? prev.promos.map((p) =>
                p.id === input.promoId ? { ...p, currentUses: p.currentUses + 1 } : p
              )
            : prev.promos;

        // Marquer la reprise comme appliquée à cette vente
        const updatedTradeIns =
          input.type !== 'PROFORMA' && input.tradeInId
            ? prev.tradeIns.map((t) =>
                t.id === input.tradeInId
                  ? {
                      ...t,
                      status: 'APPLIQUE_VENTE' as const,
                      appliedSaleId: newSale.id,
                      appliedInvoiceNumber: newSale.invoiceNumber,
                    }
                  : t
              )
            : prev.tradeIns;

        // Créer le Bon de Livraison & Installation si activé
        let nextDeliveryOrders = prev.deliveryOrders;
        let nextDeliveryCounter = prev.deliveryCounter;
        let nextExpenses = prev.expenses;

        if (input.type !== 'PROFORMA' && input.deliveryDetails && deliveryOrderId) {
          nextDeliveryCounter += 1;
          const delRef = `BL-2026-${String(nextDeliveryCounter).padStart(4, '0')}`;
          const d = input.deliveryDetails;
          const newDelivery: DeliveryOrder = {
            id: deliveryOrderId,
            reference: delRef,
            createdAt: now,
            branchId: saleBranchId,
            saleId: newSale.id,
            invoiceNumber: newSale.invoiceNumber,
            customerName: newSale.customerName,
            customerPhone: newSale.customerPhone || d.receiverPhone,
            quartier: d.quartier,
            landmark: d.landmark,
            receiverPhone: d.receiverPhone,
            scheduledDate: d.scheduledDate,
            timeSlot: d.timeSlot,
            deliveryMode: d.deliveryMode,
            installationType: d.installationType,
            deliveryFee: Math.round(d.deliveryFee || 0),
            installationFee: Math.round(d.installationFee || 0),
            feeBillingMode: d.feeBillingMode,
            codAmountToCollect: Math.round(d.codAmountToCollect || 0),
            codRemitted: Math.round(d.codAmountToCollect || 0) === 0,
            status: 'A_PREPARER',
            assignedTo: d.assignedTo || 'À assigner',
            itemsSummary: enrichedItems.map((i) => `${i.quantity}x ${i.productName}`).join(', '),
          };
          nextDeliveryOrders = [newDelivery, ...prev.deliveryOrders];

          // Si les frais sont absorbés par la boutique, enregistrer en charge livraison
          const totalShopFee = Math.round(d.deliveryFee || 0) + Math.round(d.installationFee || 0);
          if (d.feeBillingMode === 'OFFERT_BOUTIQUE' && totalShopFee > 0) {
            nextExpenses = [
              {
                id: uid('exp'),
                date: now,
                branchId: saleBranchId,
                shiftId: activeShift?.id,
                category: 'Livraison client',
                amount: totalShopFee,
                paymentSource: 'ESPECES',
                beneficiary: d.assignedTo || 'Livreur',
                description: `Livraison/Installation offerte — ${delRef} (${newSale.customerName})`,
                userId: user.id,
                userName: user.name,
              },
              ...prev.expenses,
            ];
          }
        }

        return {
          ...prev,
          products,
          serialUnits,
          customers: updatedCustomers,
          promos: updatedPromos,
          tradeIns: updatedTradeIns,
          deliveryOrders: nextDeliveryOrders,
          deliveryCounter: nextDeliveryCounter,
          expenses: nextExpenses,
          sales: [newSale, ...updatedSales],
          stockMovements: [...newMovements, ...prev.stockMovements],
          auditLogs: [...newAudits, ...prev.auditLogs],
          invoiceCounter: nextNum,
        };
      });

      return newSale;
    },
    [
      state.invoiceCounter,
      state.settings.loyalty,
      currentUser,
      activeShift,
      activeBranchForTransaction,
      makeAudit,
    ]
  );

  const voidSale = useCallback(
    (saleId: string, reason: string, approvedBy: string) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const sale = prev.sales.find((s) => s.id === saleId);
        if (!sale || sale.status === 'ANNULE') return prev;
        const now = new Date().toISOString();

        let products = prev.products;
        let serialUnits = prev.serialUnits;
        const newMovements: StockMovement[] = [];

        if (sale.type !== 'PROFORMA') {
          for (const item of sale.items) {
            if (item.trackingMode === 'SERIALIZED') {
              const snSet = new Set(item.serialNumbers);
              serialUnits = serialUnits.map((u) =>
                u.productId === item.productId && snSet.has(u.serialNumber)
                  ? {
                      ...u,
                      status: 'EN_STOCK',
                      saleId: undefined,
                      invoiceNumber: undefined,
                      customerId: undefined,
                      customerName: undefined,
                      soldAt: undefined,
                      warrantyExpiry: undefined,
                    }
                  : u
              );
            } else {
              products = products.map((p) =>
                p.id === item.productId
                  ? { ...p, qtyShowroom: p.qtyShowroom + item.quantity }
                  : p
              );
            }
            newMovements.push({
              id: uid('mv'),
              date: now,
              type: 'RETOUR',
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              serialNumbers: item.serialNumbers.length > 0 ? item.serialNumbers : undefined,
              toLocation: 'BOUTIQUE',
              userId: user.id,
              userName: user.name,
              note: `Annulation facture ${sale.invoiceNumber} — ${reason}`,
            });
          }
        }

        return {
          ...prev,
          products,
          serialUnits,
          sales: prev.sales.map((s) =>
            s.id === saleId
              ? { ...s, status: 'ANNULE', voidReason: reason, voidApprovedBy: approvedBy, balanceDue: 0 }
              : s
          ),
          stockMovements: [...newMovements, ...prev.stockMovements],
          auditLogs: [
            makeAudit(user, {
              actionType: 'ANNULATION_FACTURE',
              entityRef: sale.invoiceNumber,
              beforeValue: `Facture ${sale.status} (${formatFCFA(sale.grandTotal)})`,
              afterValue: 'ANNULÉE — stock réintégré',
              reason,
              approvedBy,
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  const parkCart = useCallback((cart: Omit<ParkedCart, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      parkedCarts: [
        { ...cart, id: uid('park'), createdAt: new Date().toISOString() },
        ...prev.parkedCarts,
      ],
    }));
  }, []);

  const removeParkedCart = useCallback((parkedId: string) => {
    setState((prev) => ({
      ...prev,
      parkedCarts: prev.parkedCarts.filter((c) => c.id !== parkedId),
    }));
  }, []);

  const recordInstallment = useCallback(
    (params: {
      saleId: string;
      amount: number;
      method: PaymentMethod;
      txRef?: string;
      senderPhone?: string;
      note?: string;
    }): InstallmentPayment | null => {
      const targetSale = state.sales.find((s) => s.id === params.saleId);
      if (!targetSale || targetSale.balanceDue <= 0) return null;

      const payAmount = Math.min(targetSale.balanceDue, Math.max(1, Math.round(params.amount)));
      const newBalance = Math.max(0, targetSale.balanceDue - payAmount);
      const nextRec = state.receiptCounter + 1;
      const receipt: InstallmentPayment = {
        id: uid('inst'),
        receiptNumber: `VER-2026-${String(nextRec).padStart(5, '0')}`,
        date: new Date().toISOString(),
        amount: payAmount,
        method: params.method,
        txRef: params.txRef?.trim() || undefined,
        senderPhone: params.senderPhone?.trim() || undefined,
        previousBalance: targetSale.balanceDue,
        newBalance,
        recordedBy: currentUser.name,
        shiftId: activeShift?.id,
        note: params.note?.trim() || undefined,
      };

      setState((prev) => {
        let serialUnits = prev.serialUnits;
        if (targetSale.type === 'ACOMPTE' && newBalance === 0) {
          // Débloquer les articles réservés -> VENDU (remis au client)
          serialUnits = prev.serialUnits.map((u) =>
            u.saleId === targetSale.id && u.status === 'RESERVE'
              ? { ...u, status: 'VENDU' }
              : u
          );
        }

        return {
          ...prev,
          serialUnits,
          receiptCounter: nextRec,
          sales: prev.sales.map((s) =>
            s.id === targetSale.id
              ? {
                  ...s,
                  amountPaid: s.amountPaid + payAmount,
                  balanceDue: newBalance,
                  status: newBalance === 0 ? 'PAYE' : 'PARTIEL',
                  delivered: newBalance === 0 ? true : s.delivered,
                  installments: [...s.installments, receipt],
                }
              : s
          ),
        };
      });

      return receipt;
    },
    [state.sales, state.receiptCounter, currentUser, activeShift]
  );

  const createSavTicket = useCallback(
    (
      params: Omit<SavTicket, 'id' | 'ticketNumber' | 'date' | 'updatedAt' | 'status'>
    ): SavTicket => {
      const now = new Date().toISOString();
      const nextSav = state.savCounter + 1;
      const ticket: SavTicket = {
        ...params,
        id: uid('sav'),
        ticketNumber: `SAV-2026-${String(nextSav).padStart(4, '0')}`,
        date: now,
        updatedAt: now,
        status: 'Reçu',
      };

      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          savCounter: nextSav,
          savTickets: [ticket, ...prev.savTickets],
          serialUnits: prev.serialUnits.map((u) =>
            u.serialNumber.toUpperCase() === params.serialNumber.toUpperCase()
              ? { ...u, status: 'EN_SAV' }
              : u
          ),
          auditLogs: [
            makeAudit(user, {
              actionType: 'RETOUR_SAV',
              entityRef: ticket.ticketNumber,
              beforeValue: `S/N ${params.serialNumber} (VENDU)`,
              afterValue: `S/N ${params.serialNumber} (EN_SAV)`,
              reason: params.reportedIssue,
            }),
            ...prev.auditLogs,
          ],
        };
      });

      return ticket;
    },
    [state.savCounter, makeAudit]
  );

  const updateSavTicket = useCallback(
    (
      ticketId: string,
      updates: {
        status?: SavStatus;
        technicianNotes?: string;
        resolution?: 'REPARATION' | 'ECHANGE' | 'AVOIR';
        replacementSerialNumber?: string;
        creditNoteAmount?: number;
      }
    ) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const ticket = prev.savTickets.find((t) => t.id === ticketId);
        if (!ticket) return prev;
        const now = new Date().toISOString();

        let serialUnits = prev.serialUnits;
        let customers = prev.customers;
        const newAudits: AuditLogEntry[] = [];

        // Si échange standard : l'unité défectueuse passe TOUJOURS en DEFECTUEUX (jamais EN_STOCK)
        // et le nouveau S/N passe en VENDU pour le même client
        if (updates.resolution === 'ECHANGE' && updates.replacementSerialNumber) {
          serialUnits = serialUnits.map((u) => {
            if (u.serialNumber.toUpperCase() === ticket.serialNumber.toUpperCase()) {
              return { ...u, status: 'DEFECTUEUX' };
            }
            if (
              u.serialNumber.toUpperCase() ===
              updates.replacementSerialNumber!.toUpperCase()
            ) {
              return {
                ...u,
                status: 'VENDU',
                saleId: ticket.saleId,
                invoiceNumber: ticket.invoiceNumber,
                customerId: ticket.customerId,
                customerName: ticket.customerName,
                soldAt: now,
              };
            }
            return u;
          });
          newAudits.push(
            makeAudit(user, {
              actionType: 'RETOUR_SAV',
              entityRef: ticket.ticketNumber,
              beforeValue: `S/N défectueux ${ticket.serialNumber}`,
              afterValue: `Échangé contre S/N ${updates.replacementSerialNumber} (ancien -> DÉFECTUEUX)`,
              reason: updates.technicianNotes || 'Échange standard sous garantie',
            })
          );
        } else if (updates.resolution === 'AVOIR' && updates.creditNoteAmount) {
          serialUnits = serialUnits.map((u) =>
            u.serialNumber.toUpperCase() === ticket.serialNumber.toUpperCase()
              ? { ...u, status: 'DEFECTUEUX' }
              : u
          );
          if (ticket.customerId) {
            customers = customers.map((c) =>
              c.id === ticket.customerId
                ? {
                    ...c,
                    creditNoteBalance:
                      c.creditNoteBalance + Math.round(updates.creditNoteAmount!),
                  }
                : c
            );
          }
          newAudits.push(
            makeAudit(user, {
              actionType: 'RETOUR_SAV',
              entityRef: ticket.ticketNumber,
              beforeValue: `S/N ${ticket.serialNumber}`,
              afterValue: `Avoir émis : ${formatFCFA(updates.creditNoteAmount)} (article -> DÉFECTUEUX)`,
              reason: updates.technicianNotes || 'Émission d’avoir client',
            })
          );
        } else if (updates.status === 'Livré au client' && !updates.resolution) {
          serialUnits = serialUnits.map((u) =>
            u.serialNumber.toUpperCase() === ticket.serialNumber.toUpperCase()
              ? { ...u, status: 'VENDU' }
              : u
          );
        }

        return {
          ...prev,
          serialUnits,
          customers,
          savTickets: prev.savTickets.map((t) =>
            t.id === ticketId
              ? {
                  ...t,
                  ...updates,
                  status:
                    updates.resolution === 'ECHANGE' || updates.resolution === 'AVOIR'
                      ? 'Livré au client'
                      : updates.status ?? t.status,
                  updatedAt: now,
                }
              : t
          ),
          auditLogs: [...newAudits, ...prev.auditLogs],
        };
      });
    },
    [makeAudit]
  );

  const openCashShift = useCallback(
    (openingFloat: number): CashShift => {
      const now = new Date().toISOString();
      const shift: CashShift = {
        id: uid('shift'),
        reference: `CS-2026-${String(state.shifts.length + 142).padStart(4, '0')}`,
        openedAt: now,
        openedById: currentUser.id,
        openedByName: currentUser.name,
        openingFloat: Math.max(0, Math.round(openingFloat)),
        status: 'OUVERTE',
      };
      setState((prev) => ({
        ...prev,
        shifts: [shift, ...prev.shifts],
        auditLogs: [
          makeAudit(currentUser, {
            actionType: 'CONNEXION_PIN',
            entityRef: shift.reference,
            beforeValue: 'Caisse fermée',
            afterValue: `Ouverte avec fond : ${formatFCFA(shift.openingFloat)}`,
            reason: 'Ouverture session de caisse',
          }),
          ...prev.auditLogs,
        ],
      }));
      return shift;
    },
    [state.shifts.length, currentUser, makeAudit]
  );

  const addExpense = useCallback(
    (expenseData: Omit<Expense, 'id' | 'date' | 'userId' | 'userName' | 'shiftId'>) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const openShift = prev.shifts.find((s) => s.status === 'OUVERTE');
        const newExp: Expense = {
          ...expenseData,
          id: uid('exp'),
          date: new Date().toISOString(),
          amount: Math.max(0, Math.round(expenseData.amount)),
          userId: user.id,
          userName: user.name,
          shiftId: openShift?.id,
        };
        return {
          ...prev,
          expenses: [newExp, ...prev.expenses],
        };
      });
    },
    []
  );

  const closeCashShift = useCallback(
    (params: {
      shiftId: string;
      declaredCash: number;
      declaredMomo: number;
      declaredOm: number;
      denominations?: Record<number, number>;
      closingNote: string;
    }): CashShift | null => {
      const target = state.shifts.find((s) => s.id === params.shiftId);
      if (!target || target.status === 'CLOTUREE') return null;

      const expected = calculateShiftExpectedTotals(target, state.sales, state.expenses);
      const disc = calculateZClosingDiscrepancies(expected, {
        declaredCash: params.declaredCash,
        declaredMomo: params.declaredMomo,
        declaredOm: params.declaredOm,
      });

      const closedShift: CashShift = {
        ...target,
        status: 'CLOTUREE',
        closedAt: new Date().toISOString(),
        closedByName: currentUser.name,
        declaredCash: Math.round(params.declaredCash),
        declaredMomo: Math.round(params.declaredMomo),
        declaredOm: Math.round(params.declaredOm),
        expectedCash: expected.expectedCash,
        expectedMomo: expected.expectedMomo,
        expectedOm: expected.expectedOm,
        cashDiscrepancy: disc.cashDiff,
        momoDiscrepancy: disc.momoDiff,
        omDiscrepancy: disc.omDiff,
        denominations: params.denominations,
        closingNote: params.closingNote,
      };

      setState((prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) => (s.id === target.id ? closedShift : s)),
        auditLogs: [
          makeAudit(currentUser, {
            actionType: 'ECART_CAISSE',
            entityRef: target.reference,
            beforeValue: `Attendu Total : ${formatFCFA(expected.totalExpected)}`,
            afterValue: `Déclaré Total : ${formatFCFA(
              params.declaredCash + params.declaredMomo + params.declaredOm
            )} (Écart: ${formatFCFA(disc.totalDiff)} - ${disc.status})`,
            reason: params.closingNote || 'Clôture de caisse aveugle (Rapport Z)',
          }),
          ...prev.auditLogs,
        ],
      }));

      return closedShift;
    },
    [state.shifts, state.sales, state.expenses, currentUser, makeAudit]
  );

  const addSupplier = useCallback((supplierData: Omit<Supplier, 'id'>): Supplier => {
    const newSup: Supplier = { ...supplierData, id: uid('sup') };
    setState((prev) => ({
      ...prev,
      suppliers: [newSup, ...prev.suppliers],
    }));
    return newSup;
  }, []);

  const createPurchaseOrder = useCallback(
    (params: {
      supplierId: string;
      items: PurchaseOrderItem[];
      amountPaid: number;
      paymentMethod: PaymentMethod;
      note?: string;
    }): PurchaseOrder => {
      const now = new Date().toISOString();
      const sup = state.suppliers.find((s) => s.id === params.supplierId);
      const totalAmount = params.items.reduce(
        (sum, it) => sum + Math.round(it.quantity * it.unitPurchasePrice),
        0
      );
      const paid = Math.min(totalAmount, Math.max(0, Math.round(params.amountPaid)));
      const po: PurchaseOrder = {
        id: uid('po'),
        reference: `APP-2026-${String(state.purchaseOrders.length + 25).padStart(4, '0')}`,
        date: now,
        supplierId: params.supplierId,
        supplierName: sup?.name || 'Fournisseur',
        items: params.items,
        totalAmount,
        amountPaid: paid,
        balanceDue: Math.max(0, totalAmount - paid),
        payments:
          paid > 0
            ? [
                {
                  id: uid('sp'),
                  date: now,
                  amount: paid,
                  method: params.paymentMethod,
                  note: 'Paiement initial réception',
                  recordedBy: currentUser.name,
                },
              ]
            : [],
        userId: currentUser.id,
        userName: currentUser.name,
        note: params.note,
      };

      setState((prev) => {
        let products = prev.products;
        const addedSerials: SerialUnit[] = [];
        const addedMovements: StockMovement[] = [];
        const existingSet = new Set(
          prev.serialUnits.map((u) => u.serialNumber.toUpperCase())
        );

        for (const item of params.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (!prod) continue;
          // Mettre à jour le Prix d'Achat (PA) et le stock
          if (prod.trackingMode === 'QUANTITY') {
            products = products.map((p) =>
              p.id === prod.id
                ? {
                    ...p,
                    purchasePrice: item.unitPurchasePrice,
                    qtyShowroom:
                      item.location === 'BOUTIQUE'
                        ? p.qtyShowroom + item.quantity
                        : p.qtyShowroom,
                    qtyWarehouse:
                      item.location === 'DEPOT'
                        ? p.qtyWarehouse + item.quantity
                        : p.qtyWarehouse,
                  }
                : p
            );
          } else {
            products = products.map((p) =>
              p.id === prod.id ? { ...p, purchasePrice: item.unitPurchasePrice } : p
            );
            const cleanSerials = (item.serialNumbers || [])
              .map((s) => s.trim())
              .filter((s) => s.length > 0 && !existingSet.has(s.toUpperCase()));
            for (const sn of cleanSerials) {
              existingSet.add(sn.toUpperCase());
              addedSerials.push({
                id: uid('su'),
                productId: prod.id,
                serialNumber: sn,
                status: 'EN_STOCK',
                location: item.location,
                receivedAt: now,
                supplierId: params.supplierId,
                batchRef: po.reference,
              });
            }
          }

          addedMovements.push({
            id: uid('mv'),
            date: now,
            type: 'ENTREE',
            productId: prod.id,
            productName: prod.name,
            quantity: item.quantity,
            serialNumbers: item.serialNumbers,
            toLocation: item.location,
            userId: currentUser.id,
            userName: currentUser.name,
            note: `Approvisionnement ${po.reference} (${po.supplierName})`,
          });
        }

        return {
          ...prev,
          products,
          serialUnits: [...addedSerials, ...prev.serialUnits],
          stockMovements: [...addedMovements, ...prev.stockMovements],
          purchaseOrders: [po, ...prev.purchaseOrders],
          auditLogs: [
            makeAudit(currentUser, {
              actionType: 'APPROVISIONNEMENT',
              entityRef: po.reference,
              beforeValue: `Fournisseur ${po.supplierName}`,
              afterValue: `Entrée ${formatFCFA(po.totalAmount)} (Payé: ${formatFCFA(po.amountPaid)})`,
              reason: params.note || 'Réception marchandise fournisseur',
            }),
            ...prev.auditLogs,
          ],
        };
      });

      return po;
    },
    [state.suppliers, state.purchaseOrders.length, currentUser, makeAudit]
  );

  const paySupplierBalance = useCallback(
    (
      purchaseOrderId: string,
      amount: number,
      method: PaymentMethod,
      note?: string
    ) => {
      setState((prev) => {
        const user =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((po) => {
            if (po.id !== purchaseOrderId || po.balanceDue <= 0) return po;
            const pay = Math.min(po.balanceDue, Math.max(1, Math.round(amount)));
            return {
              ...po,
              amountPaid: po.amountPaid + pay,
              balanceDue: Math.max(0, po.balanceDue - pay),
              payments: [
                ...po.payments,
                {
                  id: uid('sp'),
                  date: new Date().toISOString(),
                  amount: pay,
                  method,
                  note,
                  recordedBy: user.name,
                },
              ],
            };
          }),
        };
      });
    },
    []
  );

  const addCustomer = useCallback(
    (data: Omit<Customer, 'id' | 'createdAt' | 'creditNoteBalance'>): Customer => {
      const cus: Customer = {
        ...data,
        id: uid('cus'),
        creditNoteBalance: 0,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        customers: [cus, ...prev.customers],
      }));
      return cus;
    },
    []
  );

  const updateCustomer = useCallback((customer: Customer) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === customer.id ? customer : c)),
    }));
  }, []);

  const updateSettings = useCallback((settings: StoreSettings) => {
    setState((prev) => ({ ...prev, settings }));
  }, []);

  const addUser = useCallback(
    (userData: Omit<UserAccount, 'id'>) => {
      setState((prev) => {
        const actor =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const created: UserAccount = { ...userData, id: uid('usr') };
        return {
          ...prev,
          users: [...prev.users, created],
          auditLogs: [
            makeAudit(actor, {
              actionType: 'UTILISATEUR_MODIFIE',
              entityRef: created.name,
              beforeValue: 'Nouvel utilisateur',
              afterValue: `${created.name} (${created.role})`,
              reason: 'Création compte personnel',
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  const updateUser = useCallback(
    (updated: UserAccount) => {
      setState((prev) => {
        const actor =
          prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
          auditLogs: [
            makeAudit(actor, {
              actionType: 'UTILISATEUR_MODIFIE',
              entityRef: updated.name,
              beforeValue: updated.id,
              afterValue: `${updated.name} (${updated.role}) — ${updated.active ? 'Actif' : 'Désactivé'}`,
              reason: 'Mise à jour compte / PIN',
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  const restoreBackup = useCallback(
    (jsonString: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonString) as AppState;
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !Array.isArray(parsed.products) ||
          !Array.isArray(parsed.sales) ||
          !Array.isArray(parsed.users)
        ) {
          return {
            ok: false,
            error: 'Le fichier JSON ne correspond pas à une sauvegarde DREAM TELECOM valide.',
          };
        }
        const actor = currentUser;
        const upgraded = upgradeStateToEnterprise(parsed);
        const restored: AppState = {
          ...upgraded,
          auditLogs: [
            makeAudit(actor, {
              actionType: 'SAUVEGARDE_RESTAURATION',
              entityRef: 'BACKUP_JSON',
              beforeValue: 'Base locale précédente',
              afterValue: `Restaurée (${upgraded.products.length} produits, ${upgraded.sales.length} ventes)`,
              reason: 'Restauration complète depuis fichier JSON',
            }),
            ...(upgraded.auditLogs || []),
          ],
        };
        setState(restored);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Impossible de lire le fichier JSON (format corrompu).',
        };
      }
    },
    [currentUser, makeAudit]
  );

  const markBackupExported = useCallback(() => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupAt: now,
      },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  // =========================================================================
  // MODULE 12 : MULTI-BOUTIQUES & TRANSFERTS INTER-BOUTIQUES
  // =========================================================================
  const setActiveBranchFilter = useCallback((branchId: string) => {
    setState((prev) => ({ ...prev, activeBranchFilter: branchId }));
  }, []);

  const addBranch = useCallback((branchData: Omit<Branch, 'id'>): Branch => {
    const created: Branch = { ...branchData, id: uid('br') };
    setState((prev) => ({
      ...prev,
      branches: [...prev.branches, created],
    }));
    return created;
  }, []);

  const createInterBranchTransfer = useCallback(
    (params: {
      fromBranchId: string;
      toBranchId: string;
      items: InterBranchTransferItem[];
      note?: string;
    }): InterBranchTransfer => {
      const now = new Date().toISOString();
      const fromBr = state.branches.find((b) => b.id === params.fromBranchId);
      const toBr = state.branches.find((b) => b.id === params.toBranchId);
      const nextCounter = state.transferCounter + 1;
      const ref = `TRB-2026-${String(nextCounter).padStart(4, '0')}`;

      const transfer: InterBranchTransfer = {
        id: uid('ibtr'),
        reference: ref,
        date: now,
        fromBranchId: params.fromBranchId,
        fromBranchName: fromBr?.name || params.fromBranchId,
        toBranchId: params.toBranchId,
        toBranchName: toBr?.name || params.toBranchId,
        items: params.items,
        status: 'EXPEDIE_EN_TRANSIT',
        dispatchedBy: currentUser.name,
        note: params.note,
      };

      setState((prev) => {
        const user = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        let serialUnits = prev.serialUnits;
        let products = prev.products;
        const movements: StockMovement[] = [];

        for (const item of params.items) {
          if (item.trackingMode === 'SERIALIZED') {
            const snSet = new Set(item.serialsSent);
            serialUnits = serialUnits.map((u) =>
              u.productId === item.productId && snSet.has(u.serialNumber)
                ? { ...u, status: 'EN_TRANSIT', batchRef: ref }
                : u
            );
          } else {
            products = products.map((p) => {
              if (p.id !== item.productId) return p;
              const currentBranchStock = { ...(p.branchStock || {}) };
              const srcAvail =
                currentBranchStock[params.fromBranchId] ??
                (params.fromBranchId === 'br-mboppi' ? p.qtyWarehouse : p.qtyShowroom);
              const moved = Math.min(srcAvail, item.quantitySent);
              currentBranchStock[params.fromBranchId] = Math.max(0, srcAvail - moved);
              return {
                ...p,
                branchStock: currentBranchStock,
                qtyShowroom:
                  params.fromBranchId === 'br-siege'
                    ? Math.max(0, p.qtyShowroom - moved)
                    : p.qtyShowroom,
                qtyWarehouse:
                  params.fromBranchId === 'br-mboppi'
                    ? Math.max(0, p.qtyWarehouse - moved)
                    : p.qtyWarehouse,
              };
            });
          }

          movements.push({
            id: uid('mv'),
            date: now,
            type: 'TRANSFERT',
            productId: item.productId,
            productName: item.productName,
            quantity: -item.quantitySent,
            serialNumbers: item.serialsSent.length ? item.serialsSent : undefined,
            branchId: params.fromBranchId,
            userId: user.id,
            userName: user.name,
            note: `Expédition inter-boutiques ${ref} vers ${transfer.toBranchName}`,
          });
        }

        return {
          ...prev,
          products,
          serialUnits,
          transferCounter: nextCounter,
          interBranchTransfers: [transfer, ...prev.interBranchTransfers],
          stockMovements: [...movements, ...prev.stockMovements],
          auditLogs: [
            makeAudit(user, {
              actionType: 'TRANSFERT_STOCK',
              entityRef: ref,
              beforeValue: `Source: ${transfer.fromBranchName}`,
              afterValue: `En transit vers ${transfer.toBranchName} (${params.items.length} réf.)`,
              reason: params.note || 'Expédition bon de transfert inter-boutiques',
              branchId: params.fromBranchId,
            }),
            ...prev.auditLogs,
          ],
        };
      });

      return transfer;
    },
    [state.branches, state.transferCounter, currentUser.name, makeAudit]
  );

  const receiveInterBranchTransfer = useCallback(
    (params: {
      transferId: string;
      receivedItems: {
        productId: string;
        quantityReceived: number;
        serialsReceived: string[];
        discrepancyNote?: string;
      }[];
      disputeSummary?: string;
    }) => {
      setState((prev) => {
        const user = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const tr = prev.interBranchTransfers.find((t) => t.id === params.transferId);
        if (!tr || tr.status !== 'EXPEDIE_EN_TRANSIT') return prev;
        const now = new Date().toISOString();
        const destBranch = prev.branches.find((b) => b.id === tr.toBranchId);
        const destLocation: StockLocation = destBranch?.type === 'DEPOT' ? 'DEPOT' : 'BOUTIQUE';

        let products = prev.products;
        let serialUnits = prev.serialUnits;
        const movements: StockMovement[] = [];
        let hasDispute = false;
        const disputeNotes: string[] = [];

        const updatedItems: InterBranchTransferItem[] = tr.items.map((sentItem) => {
          const rec = params.receivedItems.find((r) => r.productId === sentItem.productId);
          const qtyRec = rec ? rec.quantityReceived : sentItem.quantitySent;
          const serialsRec = rec ? rec.serialsReceived : sentItem.serialsSent;
          const recSet = new Set(serialsRec);

          if (sentItem.trackingMode === 'SERIALIZED') {
            const missingSerials = sentItem.serialsSent.filter((sn) => !recSet.has(sn));
            if (missingSerials.length > 0) {
              hasDispute = true;
              disputeNotes.push(
                `${sentItem.productName}: S/N manquant(s) ou endommagé(s) [${missingSerials.join(', ')}]`
              );
            }
            serialUnits = serialUnits.map((u) => {
              if (u.productId !== sentItem.productId) return u;
              if (recSet.has(u.serialNumber)) {
                return {
                  ...u,
                  status: 'EN_STOCK',
                  branchId: tr.toBranchId,
                  location: destLocation,
                };
              }
              if (sentItem.serialsSent.includes(u.serialNumber)) {
                return {
                  ...u,
                  status: 'DEFECTUEUX',
                  branchId: tr.toBranchId,
                };
              }
              return u;
            });
          } else {
            if (qtyRec < sentItem.quantitySent) {
              hasDispute = true;
              disputeNotes.push(
                `${sentItem.productName}: envoyé ${sentItem.quantitySent}, reçu ${qtyRec}`
              );
            }
            products = products.map((p) => {
              if (p.id !== sentItem.productId) return p;
              const branchStock = { ...(p.branchStock || {}) };
              branchStock[tr.toBranchId] = (branchStock[tr.toBranchId] || 0) + qtyRec;
              return {
                ...p,
                branchStock,
                qtyShowroom:
                  tr.toBranchId === 'br-siege' ? p.qtyShowroom + qtyRec : p.qtyShowroom,
                qtyWarehouse:
                  tr.toBranchId === 'br-mboppi' ? p.qtyWarehouse + qtyRec : p.qtyWarehouse,
              };
            });
          }

          movements.push({
            id: uid('mv'),
            date: now,
            type: 'TRANSFERT',
            productId: sentItem.productId,
            productName: sentItem.productName,
            quantity: qtyRec,
            serialNumbers: serialsRec.length ? serialsRec : undefined,
            toLocation: destLocation,
            branchId: tr.toBranchId,
            userId: user.id,
            userName: user.name,
            note: `Réception transfert ${tr.reference} depuis ${tr.fromBranchName}`,
          });

          return {
            ...sentItem,
            quantityReceived: qtyRec,
            serialsReceived: serialsRec,
            discrepancyNote: rec?.discrepancyNote,
          };
        });

        const finalStatus = hasDispute ? 'LITIGE' : 'RECU_CONFORME';
        const fullDispute =
          [params.disputeSummary, ...disputeNotes].filter(Boolean).join(' · ') || undefined;

        return {
          ...prev,
          products,
          serialUnits,
          interBranchTransfers: prev.interBranchTransfers.map((t) =>
            t.id === tr.id
              ? {
                  ...t,
                  items: updatedItems,
                  status: finalStatus,
                  receivedBy: user.name,
                  receivedAt: now,
                  disputeSummary: fullDispute,
                }
              : t
          ),
          stockMovements: [...movements, ...prev.stockMovements],
          auditLogs: [
            makeAudit(user, {
              actionType: hasDispute ? 'LITIGE_TRANSFERT' : 'TRANSFERT_STOCK',
              entityRef: tr.reference,
              beforeValue: `En transit (${tr.fromBranchName} -> ${tr.toBranchName})`,
              afterValue: hasDispute
                ? `LITIGE TRANSFERT : ${fullDispute}`
                : `Reçu conforme à ${tr.toBranchName}`,
              reason: fullDispute || 'Confirmation réception transfert inter-boutiques',
              branchId: tr.toBranchId,
            }),
            ...prev.auditLogs,
          ],
        };
      });
    },
    [makeAudit]
  );

  // =========================================================================
  // MODULE 13 : LIVRAISON & INSTALLATION
  // =========================================================================
  const createDeliveryOrder = useCallback(
    (
      orderData: Omit<DeliveryOrder, 'id' | 'reference' | 'createdAt' | 'status' | 'codRemitted'>
    ): DeliveryOrder => {
      const nextCounter = state.deliveryCounter + 1;
      const created: DeliveryOrder = {
        ...orderData,
        id: uid('del'),
        reference: `BL-2026-${String(nextCounter).padStart(4, '0')}`,
        createdAt: new Date().toISOString(),
        status: 'A_PREPARER',
        codRemitted: orderData.codAmountToCollect <= 0,
      };
      setState((prev) => ({
        ...prev,
        deliveryCounter: nextCounter,
        deliveryOrders: [created, ...prev.deliveryOrders],
      }));
      return created;
    },
    [state.deliveryCounter]
  );

  const updateDeliveryStatus = useCallback(
    (orderId: string, status: DeliveryStatus, assignedTo?: string) => {
      setState((prev) => ({
        ...prev,
        deliveryOrders: prev.deliveryOrders.map((d) =>
          d.id === orderId
            ? {
                ...d,
                status,
                assignedTo: assignedTo ?? d.assignedTo,
                deliveredAt: status === 'LIVRE_INSTALLE' ? new Date().toISOString() : d.deliveredAt,
              }
            : d
        ),
      }));
    },
    []
  );

  const completeDeliveryPOD = useCallback(
    (orderId: string, signatureDataUrl: string, podNotes: string) => {
      setState((prev) => ({
        ...prev,
        deliveryOrders: prev.deliveryOrders.map((d) =>
          d.id === orderId
            ? {
                ...d,
                status: 'LIVRE_INSTALLE',
                podSignatureDataUrl: signatureDataUrl,
                podNotes,
                deliveredAt: new Date().toISOString(),
              }
            : d
        ),
      }));
    },
    []
  );

  const remitDeliveryCOD = useCallback(
    (orderId: string) => {
      setState((prev) => {
        const order = prev.deliveryOrders.find((d) => d.id === orderId);
        if (!order || order.codRemitted || order.codAmountToCollect <= 0) return prev;
        const now = new Date().toISOString();
        const user = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const tx: TreasuryTransaction = {
          id: uid('ttx'),
          reference: `COD-${order.reference}`,
          date: now,
          branchId: order.branchId,
          type: 'APPORT_FONDS',
          toAccount: 'CAISSE_BOUTIQUE',
          amount: order.codAmountToCollect,
          reason: `Remise paiement à la livraison ${order.reference} (${order.customerName}) par ${order.assignedTo}`,
          recordedBy: user.name,
        };
        return {
          ...prev,
          deliveryOrders: prev.deliveryOrders.map((d) =>
            d.id === orderId ? { ...d, codRemitted: true, codRemittedAt: now } : d
          ),
          treasuryTransactions: [tx, ...prev.treasuryTransactions],
        };
      });
    },
    []
  );

  // =========================================================================
  // MODULE 14 : REPRISE / TROC & OCCASION
  // =========================================================================
  const createTradeIn = useCallback(
    (
      data: Omit<
        TradeInRecord,
        'id' | 'reference' | 'date' | 'status' | 'createdProductId' | 'createdSerialUnitId' | 'recordedBy'
      >,
      directPurchase = false
    ): TradeInRecord => {
      const now = new Date().toISOString();
      const nextCounter = state.tradeInCounter + 1;
      const ref = `REP-2026-${String(nextCounter).padStart(4, '0')}`;
      const productId = uid('prd-occ');
      const serialUnitId = uid('su-occ');

      const record: TradeInRecord = {
        ...data,
        id: uid('trd'),
        reference: ref,
        date: now,
        status: directPurchase ? 'ACHAT_DIRECT' : 'DISPONIBLE_POUR_VENTE',
        createdProductId: productId,
        createdSerialUnitId: serialUnitId,
        recordedBy: currentUser.name,
      };

      const newProduct: Product = {
        id: productId,
        name: `${data.deviceModel} (Occasion Reprise)`,
        brand: data.brand,
        category: 'Smartphones',
        sku: `DT-OCC-${String(nextCounter).padStart(3, '0')}`,
        imageKey: 'phone',
        trackingMode: 'SERIALIZED',
        purchasePrice: Math.round(data.agreedValueFCFA),
        standardPrice: Math.round(data.resalePriceFCFA),
        floorPrice: Math.max(
          Math.round(data.agreedValueFCFA),
          Math.round(data.resalePriceFCFA * 0.92)
        ),
        wholesalePrice: Math.max(
          Math.round(data.agreedValueFCFA),
          Math.round(data.resalePriceFCFA * 0.9)
        ),
        warrantyMonths: 3,
        lowStockThreshold: 1,
        qtyShowroom: 0,
        qtyWarehouse: 0,
        isSecondHand: true,
        tradeInCondition: data.conditionGrade,
        specs: [
          `${data.storageSpecs}`,
          `${data.conditionGrade} · Batterie ${data.batteryHealthPct}%`,
          'iCloud/FRP Débloqué · Fiche Police vérifiée',
          'Garantie Occasion 3 mois',
        ],
      };

      const newUnit: SerialUnit = {
        id: serialUnitId,
        productId,
        serialNumber: data.imeiOrSerial.trim(),
        status: 'EN_STOCK',
        location: 'BOUTIQUE',
        branchId: data.branchId,
        receivedAt: now,
        batchRef: ref,
        isSecondHand: true,
        tradeInId: record.id,
      };

      setState((prev) => {
        const user = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        const mv: StockMovement = {
          id: uid('mv'),
          date: now,
          type: 'REPRISE',
          productId,
          productName: newProduct.name,
          quantity: 1,
          serialNumbers: [newUnit.serialNumber],
          toLocation: 'BOUTIQUE',
          branchId: data.branchId,
          userId: user.id,
          userName: user.name,
          note: `Entrée Reprise/Troc ${ref} — Cédant ${data.sellerFullName} (CNI ${data.sellerCniNumber})`,
        };

        const txList = directPurchase
          ? [
              {
                id: uid('ttx'),
                reference: `ACH-${ref}`,
                date: now,
                branchId: data.branchId,
                type: 'SORTIE_TRESORERIE' as const,
                fromAccount: 'CAISSE_BOUTIQUE' as const,
                amount: Math.round(data.agreedValueFCFA),
                reason: `Rachat cash appareil occasion ${data.deviceModel} (${ref})`,
                recordedBy: user.name,
              },
              ...prev.treasuryTransactions,
            ]
          : prev.treasuryTransactions;

        return {
          ...prev,
          tradeInCounter: nextCounter,
          tradeIns: [record, ...prev.tradeIns],
          products: [newProduct, ...prev.products],
          serialUnits: [newUnit, ...prev.serialUnits],
          stockMovements: [mv, ...prev.stockMovements],
          treasuryTransactions: txList,
          auditLogs: [
            makeAudit(user, {
              actionType: 'REPRISE_TROC',
              entityRef: ref,
              beforeValue: `Cédant ${data.sellerFullName} (CNI: ${data.sellerCniNumber})`,
              afterValue: `${data.deviceModel} IMEI ${data.imeiOrSerial} — Valeur ${formatFCFA(data.agreedValueFCFA)}`,
              reason: directPurchase ? 'Rachat direct cash' : 'Évaluation reprise / troc pour vente POS',
              branchId: data.branchId,
            }),
            ...prev.auditLogs,
          ],
        };
      });

      return record;
    },
    [state.tradeInCounter, currentUser.name, makeAudit]
  );

  // =========================================================================
  // MODULE 15 : PACKS & PROMOTIONS
  // =========================================================================
  const addBundle = useCallback((bundleData: Omit<ProductBundle, 'id'>) => {
    setState((prev) => ({
      ...prev,
      bundles: [{ ...bundleData, id: uid('bnd') }, ...prev.bundles],
    }));
  }, []);

  const toggleBundle = useCallback((bundleId: string) => {
    setState((prev) => ({
      ...prev,
      bundles: prev.bundles.map((b) => (b.id === bundleId ? { ...b, active: !b.active } : b)),
    }));
  }, []);

  const addPromo = useCallback((promoData: Omit<PromoCampaign, 'id' | 'currentUses'>) => {
    setState((prev) => ({
      ...prev,
      promos: [{ ...promoData, id: uid('prm'), currentUses: 0 }, ...prev.promos],
    }));
  }, []);

  const togglePromo = useCallback((promoId: string) => {
    setState((prev) => ({
      ...prev,
      promos: prev.promos.map((p) => (p.id === promoId ? { ...p, active: !p.active } : p)),
    }));
  }, []);

  // =========================================================================
  // MODULE 17 : COMMISSIONS & AVANCES SUR SALAIRE
  // =========================================================================
  const payCommission = useCallback(
    (params: {
      recipientType: 'VENDEUR' | 'DEMARCHEUR';
      recipientId?: string;
      recipientName: string;
      amount: number;
      method: PaymentMethod;
      sourceAccount: TreasuryAccountType;
      note?: string;
    }): CommissionPayout => {
      const now = new Date().toISOString();
      const nextCounter = state.commissionCounter + 1;
      const payout: CommissionPayout = {
        id: uid('cp'),
        receiptNumber: `COM-2026-${String(nextCounter).padStart(4, '0')}`,
        date: now,
        branchId: activeBranchForTransaction,
        recipientType: params.recipientType,
        recipientId: params.recipientId,
        recipientName: params.recipientName,
        amount: Math.max(1, Math.round(params.amount)),
        method: params.method,
        sourceAccount: params.sourceAccount,
        note: params.note,
        recordedBy: currentUser.name,
      };

      setState((prev) => {
        const user = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          commissionCounter: nextCounter,
          commissionPayouts: [payout, ...prev.commissionPayouts],
          auditLogs: [
            makeAudit(user, {
              actionType: 'PAIEMENT_COMMISSION',
              entityRef: payout.receiptNumber,
              beforeValue: `${params.recipientType}: ${params.recipientName}`,
              afterValue: `Payé ${formatFCFA(payout.amount)} (${params.sourceAccount})`,
              reason: params.note || 'Règlement commission',
              branchId: activeBranchForTransaction,
            }),
            ...prev.auditLogs,
          ],
        };
      });

      return payout;
    },
    [state.commissionCounter, activeBranchForTransaction, currentUser.name, makeAudit]
  );

  const recordSalaryAdvance = useCallback(
    (params: {
      userId: string;
      amount: number;
      method: PaymentMethod;
      reason: string;
    }): SalaryAdvance | null => {
      const targetUser = state.users.find((u) => u.id === params.userId);
      if (!targetUser) return null;
      const adv: SalaryAdvance = {
        id: uid('adv'),
        date: new Date().toISOString(),
        branchId: targetUser.branchId || activeBranchForTransaction,
        userId: targetUser.id,
        userName: targetUser.name,
        amount: Math.max(1, Math.round(params.amount)),
        method: params.method,
        reason: params.reason,
        recordedBy: currentUser.name,
      };

      setState((prev) => {
        const actor = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          salaryAdvances: [adv, ...prev.salaryAdvances],
          auditLogs: [
            makeAudit(actor, {
              actionType: 'AVANCE_SALAIRE',
              entityRef: targetUser.name,
              beforeValue: 'Avance sur salaire',
              afterValue: `${formatFCFA(adv.amount)} (${params.method})`,
              reason: params.reason,
              branchId: adv.branchId,
            }),
            ...prev.auditLogs,
          ],
        };
      });
      return adv;
    },
    [state.users, activeBranchForTransaction, currentUser.name, makeAudit]
  );

  // =========================================================================
  // MODULE 18 : FIDÉLITÉ & TEMPLATES WHATSAPP
  // =========================================================================
  const updateLoyaltySettings = useCallback((loyalty: LoyaltySettings) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        loyalty,
      },
    }));
  }, []);

  const updateWhatsAppTemplate = useCallback((template: WhatsAppTemplate) => {
    setState((prev) => ({
      ...prev,
      whatsappTemplates: prev.whatsappTemplates.map((t) =>
        t.id === template.id ? template : t
      ),
    }));
  }, []);

  // =========================================================================
  // MODULE 19 : TRÉSORERIE & COFFRE-FORT
  // =========================================================================
  const recordTreasuryTransfer = useCallback(
    (params: {
      type: TreasuryTransaction['type'];
      fromAccount?: TreasuryAccountType;
      toAccount?: TreasuryAccountType;
      amount: number;
      reason: string;
      approvedBy?: string;
    }): TreasuryTransaction => {
      const now = new Date().toISOString();
      const tx: TreasuryTransaction = {
        id: uid('ttx'),
        reference: `COF-2026-${String(state.treasuryTransactions.length + 20).padStart(4, '0')}`,
        date: now,
        branchId: activeBranchForTransaction,
        type: params.type,
        fromAccount: params.fromAccount,
        toAccount: params.toAccount,
        amount: Math.max(1, Math.round(params.amount)),
        reason: params.reason,
        approvedBy: params.approvedBy,
        recordedBy: currentUser.name,
      };

      setState((prev) => {
        const actor = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
        return {
          ...prev,
          treasuryTransactions: [tx, ...prev.treasuryTransactions],
          auditLogs: [
            makeAudit(actor, {
              actionType: 'VERSEMENT_COFFRE',
              entityRef: tx.reference,
              beforeValue: params.fromAccount || 'Externe',
              afterValue: `${params.toAccount || 'Sortie'} (${formatFCFA(tx.amount)})`,
              reason: params.reason,
              approvedBy: params.approvedBy,
              branchId: activeBranchForTransaction,
            }),
            ...prev.auditLogs,
          ],
        };
      });
      return tx;
    },
    [state.treasuryTransactions.length, activeBranchForTransaction, currentUser.name, makeAudit]
  );

  const value: StoreContextValue = {
    state,
    hydrated,
    currentUser,
    activeShift,
    effectiveBranchId,
    activeBranchForTransaction,
    switchUserByPin,
    logAudit,
    addProduct,
    updateProduct,
    addSerialUnits,
    adjustStock,
    createStockTransfer,
    confirmStockTransfer,
    recordPhysicalInventory,
    completeSale,
    voidSale,
    parkCart,
    removeParkedCart,
    recordInstallment,
    createSavTicket,
    updateSavTicket,
    openCashShift,
    addExpense,
    closeCashShift,
    addSupplier,
    createPurchaseOrder,
    paySupplierBalance,
    addCustomer,
    updateCustomer,
    updateSettings,
    addUser,
    updateUser,
    restoreBackup,
    markBackupExported,
    resetDemoData,
    setActiveBranchFilter,
    addBranch,
    createInterBranchTransfer,
    receiveInterBranchTransfer,
    createDeliveryOrder,
    updateDeliveryStatus,
    completeDeliveryPOD,
    remitDeliveryCOD,
    createTradeIn,
    addBundle,
    toggleBundle,
    addPromo,
    togglePromo,
    payCommission,
    recordSalaryAdvance,
    updateLoyaltySettings,
    updateWhatsAppTemplate,
    recordTreasuryTransfer,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore doit être utilisé dans StoreProvider');
  return ctx;
}
