export type UserRole =
  | 'ADMIN'
  | 'GERANT'
  | 'CAISSIER'
  | 'MAGASINIER'
  | 'TECHNICIEN_SAV';

export type CommissionRuleType = 'FIXED_PER_SALE' | 'PERCENT_REVENUE' | 'PERCENT_MARGIN';

export interface StaffCommissionRule {
  type: CommissionRuleType;
  value: number; // Montant FCFA fixe ou pourcentage (ex: 2 pour 2%)
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  type: 'BOUTIQUE' | 'DEPOT';
  address: string;
  phone: string;
  isHeadquarters?: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  role: UserRole;
  pin: string; // 4-digit PIN
  phone: string;
  active: boolean;
  branchId?: string;
  baseSalaryFCFA?: number;
  commissionRule?: StaffCommissionRule;
}

export type AuditActionType =
  | 'CONNEXION_PIN'
  | 'DEROGATION_PRIX'
  | 'ANNULATION_FACTURE'
  | 'AJUSTEMENT_STOCK'
  | 'OUVERTURE_TIROIR'
  | 'ECART_CAISSE'
  | 'TRANSFERT_STOCK'
  | 'LITIGE_TRANSFERT'
  | 'RETOUR_SAV'
  | 'APPROVISIONNEMENT'
  | 'REPRISE_TROC'
  | 'VERSEMENT_COFFRE'
  | 'PAIEMENT_COMMISSION'
  | 'AVANCE_SALAIRE'
  | 'SAUVEGARDE_RESTAURATION'
  | 'UTILISATEUR_MODIFIE';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  actionType: AuditActionType;
  entityRef: string;
  beforeValue: string;
  afterValue: string;
  reason: string;
  approvedBy?: string;
  branchId?: string;
}

export type ProductCategory =
  | 'Téléviseurs'
  | 'Froid & Électroménager'
  | 'Smartphones'
  | 'Informatique'
  | 'Audio'
  | 'Accessoires';

export type TrackingMode = 'SERIALIZED' | 'QUANTITY';
export type StockLocation = 'BOUTIQUE' | 'DEPOT';

export type SerialStatus =
  | 'EN_STOCK'
  | 'EN_TRANSIT'
  | 'RESERVE'
  | 'VENDU'
  | 'EN_SAV'
  | 'DEFECTUEUX';

export type ProductImageKey =
  | 'tv'
  | 'freezer'
  | 'phone'
  | 'laptop'
  | 'speaker'
  | 'stabilizer'
  | 'fridge'
  | 'ac'
  | 'accessory';

export type TradeInGrade =
  | 'Grade A - Comme neuf'
  | 'Grade B - Bon état'
  | 'Grade C - Usure visible';

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  sku: string;
  imageKey: ProductImageKey;
  trackingMode: TrackingMode;
  purchasePrice: number; // Prix d'Achat (PA) — caché des caissiers
  standardPrice: number; // Prix de Vente Standard (PV)
  floorPrice: number; // Prix Plancher
  wholesalePrice: number; // Prix de Gros / Revendeur
  warrantyMonths: number; // 0, 3, 6, 12, 24
  lowStockThreshold: number;
  qtyShowroom: number; // Utilisé en mode QUANTITY (Siège / Boutiques)
  qtyWarehouse: number; // Utilisé en mode QUANTITY (Dépôt)
  branchStock?: Record<string, number>; // Stock quantitatif par succursale
  isSecondHand?: boolean; // Tag Occasion / Reprise
  tradeInCondition?: TradeInGrade;
  specs?: string[]; // Caractéristiques clés pour Étiquette de Rayon
}

export interface SerialUnit {
  id: string;
  productId: string;
  serialNumber: string; // IMEI ou Numéro de Série
  status: SerialStatus;
  location: StockLocation;
  branchId?: string; // ID succursale / dépôt (Module 12)
  receivedAt: string;
  supplierId?: string;
  batchRef?: string;
  saleId?: string;
  invoiceNumber?: string;
  customerId?: string;
  customerName?: string;
  soldAt?: string;
  warrantyExpiry?: string;
  isSecondHand?: boolean;
  tradeInId?: string;
}

export type StockMovementType =
  | 'ENTREE'
  | 'VENTE'
  | 'RETOUR'
  | 'TRANSFERT'
  | 'CASSE_PERTE'
  | 'INVENTAIRE'
  | 'REPRISE';

export interface StockMovement {
  id: string;
  date: string;
  type: StockMovementType;
  productId: string;
  productName: string;
  quantity: number;
  serialNumbers?: string[];
  fromLocation?: StockLocation;
  toLocation?: StockLocation;
  branchId?: string;
  userId: string;
  userName: string;
  note: string;
}

export interface StockTransfer {
  id: string;
  reference: string;
  date: string;
  productId: string;
  productName: string;
  quantity: number;
  serialNumbers?: string[];
  fromLocation: StockLocation;
  toLocation: StockLocation;
  status: 'EN_ATTENTE' | 'CONFIRME';
  createdBy: string;
  confirmedBy?: string;
  confirmedAt?: string;
  note?: string;
}

// Module 12 : Transferts Inter-Boutiques 3 étapes
export interface InterBranchTransferItem {
  productId: string;
  productName: string;
  trackingMode: TrackingMode;
  quantitySent: number;
  quantityReceived?: number;
  serialsSent: string[];
  serialsReceived?: string[];
  discrepancyNote?: string;
}

export type InterBranchTransferStatus =
  | 'EXPEDIE_EN_TRANSIT'
  | 'RECU_CONFORME'
  | 'LITIGE';

export interface InterBranchTransfer {
  id: string;
  reference: string;
  date: string;
  fromBranchId: string;
  fromBranchName: string;
  toBranchId: string;
  toBranchName: string;
  items: InterBranchTransferItem[];
  status: InterBranchTransferStatus;
  dispatchedBy: string;
  receivedBy?: string;
  receivedAt?: string;
  note?: string;
  disputeSummary?: string;
}

export interface PhysicalInventoryItem {
  productId: string;
  productName: string;
  expectedQty: number;
  countedQty: number;
  varianceQty: number;
  unitPurchasePrice: number;
  varianceValueFCFA: number;
}

export interface PhysicalInventoryReport {
  id: string;
  reference: string;
  date: string;
  location: StockLocation;
  branchId?: string;
  userId: string;
  userName: string;
  items: PhysicalInventoryItem[];
  totalVarianceUnits: number;
  totalVarianceValueFCFA: number;
  note: string;
}

export type CustomerTag =
  | 'Client Standard'
  | 'VIP'
  | 'Revendeur'
  | 'Entreprise'
  | 'Mauvais Payeur (Liste Noire)';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  quartier: string;
  cni?: string;
  niu?: string; // Module 19 B2B
  rccm?: string; // Module 19 B2B
  tag: CustomerTag;
  creditNoteBalance: number; // Avoirs disponibles en FCFA
  loyaltyPoints?: number; // Module 18
  createdAt: string;
  notes?: string;
}

export type PaymentMethod = 'ESPECES' | 'MOMO' | 'OM' | 'VIREMENT_CARTE';

export interface PaymentSplit {
  id: string;
  method: PaymentMethod;
  amount: number;
  txRef?: string;
  senderPhone?: string;
}

export interface SaleItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  trackingMode: TrackingMode;
  quantity: number;
  unitPrice: number;
  standardPrice: number;
  floorPrice: number;
  purchasePrice: number;
  serialNumbers: string[];
  warrantyMonths: number;
  warrantyExpiry?: string;
  overrideApprovedBy?: string;
  overrideReason?: string;
  bundleName?: string;
}

export interface InstallmentPayment {
  id: string;
  receiptNumber: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  txRef?: string;
  senderPhone?: string;
  previousBalance: number;
  newBalance: number;
  recordedBy: string;
  shiftId?: string;
  branchId?: string;
  note?: string;
}

export type SaleType = 'VENTE' | 'CREDIT' | 'ACOMPTE' | 'PROFORMA';
export type SaleStatus = 'PAYE' | 'PARTIEL' | 'PROFORMA' | 'CONVERTI' | 'ANNULE';

export interface Sale {
  id: string;
  invoiceNumber: string;
  date: string;
  branchId?: string;
  type: SaleType;
  status: SaleStatus;
  cashierId: string;
  cashierName: string;
  salespersonName: string;
  brokerName?: string;
  brokerCommissionFCFA?: number;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerNiu?: string;
  customerRccm?: string;
  items: SaleItem[];
  subtotal: number;
  globalDiscount: number;
  promoCodeUsed?: string;
  promoDiscountFCFA?: number;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscountFCFA?: number;
  loyaltyPointsEarned?: number;
  tradeInId?: string;
  tradeInLabel?: string;
  tradeInDeductionFCFA?: number;
  deliveryFeeBilledFCFA?: number;
  installationFeeBilledFCFA?: number;
  vatEnabled?: boolean;
  vatRate?: number; // 19.25%
  totalHT?: number;
  vatAmount?: number;
  grandTotal: number; // Total TTC net à payer après reprises/remises
  payments: PaymentSplit[];
  amountPaid: number;
  balanceDue: number;
  dueDate?: string;
  delivered?: boolean;
  deliveryOrderId?: string;
  installments: InstallmentPayment[];
  voidReason?: string;
  voidApprovedBy?: string;
  shiftId?: string;
  notes?: string;
}

export interface CartLine {
  lineId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  serialNumbers: string[];
  overrideApprovedBy?: string;
  overrideReason?: string;
  bundleName?: string;
}

export interface ParkedCart {
  id: string;
  label: string;
  createdAt: string;
  lines: CartLine[];
  globalDiscount: number;
  customerId?: string;
  salespersonName?: string;
  brokerName?: string;
  brokerCommissionFCFA?: number;
}

export type SavStatus =
  | 'Reçu'
  | 'En diagnostic'
  | 'En réparation'
  | 'Prêt pour retrait'
  | 'Livré au client';

export interface SavTicket {
  id: string;
  ticketNumber: string;
  date: string;
  updatedAt: string;
  branchId?: string;
  saleId?: string;
  invoiceNumber?: string;
  productId: string;
  productName: string;
  serialNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  reportedIssue: string;
  physicalCondition: string;
  accessoriesLeft: string;
  status: SavStatus;
  technicianNotes: string;
  resolution?: 'REPARATION' | 'ECHANGE' | 'AVOIR';
  replacementSerialNumber?: string;
  creditNoteAmount?: number;
}

export type ExpenseCategory =
  | 'Transport / Moto'
  | 'Livraison client'
  | 'Commission démarcheur'
  | 'ENEO / Électricité'
  | 'Crédit / Internet'
  | 'Loyer'
  | 'Ration / Repas'
  | 'Autres';

export interface Expense {
  id: string;
  date: string;
  branchId?: string;
  shiftId?: string;
  category: ExpenseCategory;
  amount: number;
  paymentSource: 'ESPECES' | 'MOMO' | 'OM';
  beneficiary: string;
  description: string;
  userId: string;
  userName: string;
}

export interface CashShift {
  id: string;
  reference: string;
  branchId?: string;
  openedAt: string;
  closedAt?: string;
  openedById: string;
  openedByName: string;
  closedByName?: string;
  openingFloat: number;
  status: 'OUVERTE' | 'CLOTUREE';
  declaredCash?: number;
  declaredMomo?: number;
  declaredOm?: number;
  expectedCash?: number;
  expectedMomo?: number;
  expectedOm?: number;
  cashDiscrepancy?: number;
  momoDiscrepancy?: number;
  omDiscrepancy?: number;
  denominations?: Record<number, number>;
  closingNote?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  location: string;
  notes?: string;
}

export interface PurchaseOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPurchasePrice: number;
  serialNumbers?: string[];
  location: StockLocation;
  branchId?: string;
}

export interface SupplierPayment {
  id: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  note?: string;
  recordedBy: string;
}

export interface PurchaseOrder {
  id: string;
  reference: string;
  date: string;
  branchId?: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseOrderItem[];
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  payments: SupplierPayment[];
  userId: string;
  userName: string;
  note?: string;
}

// Module 13 : Livraison & Installation
export type DeliveryMode = 'Moto' | 'Tricycle / Cargot' | 'Camionnette';
export type DeliveryStatus =
  | 'A_PREPARER'
  | 'EN_ROUTE'
  | 'LIVRE_INSTALLE'
  | 'ECHEC_REPORTE';
export type FeeBillingMode =
  | 'FACTURE_CLIENT'
  | 'PAIEMENT_LIVRAISON'
  | 'OFFERT_BOUTIQUE';

export interface DeliveryOrder {
  id: string;
  reference: string;
  createdAt: string;
  branchId: string;
  saleId?: string;
  invoiceNumber?: string;
  customerName: string;
  customerPhone: string;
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
  codRemitted: boolean;
  codRemittedAt?: string;
  status: DeliveryStatus;
  assignedTo: string;
  itemsSummary: string;
  podSignatureDataUrl?: string;
  podNotes?: string;
  deliveredAt?: string;
}

// Module 14 : Reprise / Troc & Occasion
export interface TradeInChecklist {
  screenOk: boolean;
  biometricsOk: boolean;
  cameraOk: boolean;
  chargingPortOk: boolean;
  icloudFrpUnlocked: boolean;
}

export interface TradeInRecord {
  id: string;
  reference: string;
  date: string;
  branchId: string;
  deviceModel: string;
  brand: string;
  storageSpecs: string;
  imeiOrSerial: string;
  conditionGrade: TradeInGrade;
  batteryHealthPct: number;
  checklist: TradeInChecklist;
  agreedValueFCFA: number;
  resalePriceFCFA: number;
  sellerFullName: string;
  sellerPhone: string;
  sellerQuartier: string;
  sellerCniNumber: string;
  sellerIdPhotoDataUrl?: string;
  status: 'DISPONIBLE_POUR_VENTE' | 'APPLIQUE_VENTE' | 'ACHAT_DIRECT';
  appliedSaleId?: string;
  appliedInvoiceNumber?: string;
  createdProductId?: string;
  createdSerialUnitId?: string;
  recordedBy: string;
  notes?: string;
}

// Module 15 : Packs Produits & Promotions
export interface BundleComponent {
  productId: string;
  quantity: number;
}

export interface ProductBundle {
  id: string;
  code: string;
  name: string;
  description: string;
  bundlePrice: number;
  active: boolean;
  components: BundleComponent[];
}

export type PromoScope = 'ALL' | 'CATEGORY' | 'BRAND' | 'PRODUCT';
export type PromoDiscountType = 'PERCENT' | 'FIXED_FCFA';

export interface PromoCampaign {
  id: string;
  name: string;
  promoCode?: string;
  scope: PromoScope;
  targetValue?: string;
  discountType: PromoDiscountType;
  discountValue: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  maxUses?: number;
  currentUses: number;
  active: boolean;
}

// Module 17 : Commissions & Avances sur Salaire
export type TreasuryAccountType =
  | 'CAISSE_BOUTIQUE'
  | 'COFFRE_FORT'
  | 'MOMO_MARCHAND'
  | 'OM_MARCHAND'
  | 'BANQUE';

export interface CommissionPayout {
  id: string;
  receiptNumber: string;
  date: string;
  branchId: string;
  recipientType: 'VENDEUR' | 'DEMARCHEUR';
  recipientId?: string;
  recipientName: string;
  amount: number;
  method: PaymentMethod;
  sourceAccount: TreasuryAccountType;
  note?: string;
  recordedBy: string;
}

export interface SalaryAdvance {
  id: string;
  date: string;
  branchId: string;
  userId: string;
  userName: string;
  amount: number;
  method: PaymentMethod;
  reason: string;
  recordedBy: string;
}

// Module 18 : Fidélité & Templates WhatsApp
export interface LoyaltySettings {
  enabled: boolean;
  fcfaPerPoint: number; // ex: 10 000 FCFA -> 1 point
  fcfaValuePerPoint: number; // ex: 1 point -> 100 FCFA
}

export interface WhatsAppTemplate {
  id: string;
  key: 'CREDIT' | 'SAV_PRET' | 'LIVRAISON' | 'FIN_GARANTIE' | 'VIP_ARRIVAGE';
  title: string;
  body: string;
}

// Module 19 : Trésorerie & Coffre-Fort
export interface TreasuryTransaction {
  id: string;
  reference: string;
  date: string;
  branchId: string;
  type: 'VERSEMENT_COFFRE' | 'TRANSFERT_COMPTE' | 'APPORT_FONDS' | 'SORTIE_TRESORERIE';
  fromAccount?: TreasuryAccountType;
  toAccount?: TreasuryAccountType;
  amount: number;
  reason: string;
  approvedBy?: string;
  recordedBy: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  niu: string;
  rccm: string;
  receiptFooter: string;
  logoDataUrl?: string;
  lastBackupAt?: string;
  loyalty?: LoyaltySettings;
}

export type AppModule =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'branches'
  | 'deliveries'
  | 'tradeins'
  | 'promos'
  | 'labels'
  | 'credits'
  | 'invoices'
  | 'sav'
  | 'cash'
  | 'treasury'
  | 'commissions'
  | 'suppliers'
  | 'customers'
  | 'loyalty'
  | 'audit'
  | 'settings';

export interface AppState {
  schemaVersion: number;
  settings: StoreSettings;
  users: UserAccount[];
  currentUserId: string;
  branches: Branch[];
  activeBranchFilter: string; // 'ALL' ou branchId
  products: Product[];
  serialUnits: SerialUnit[];
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  interBranchTransfers: InterBranchTransfer[];
  inventoryReports: PhysicalInventoryReport[];
  customers: Customer[];
  sales: Sale[];
  parkedCarts: ParkedCart[];
  savTickets: SavTicket[];
  shifts: CashShift[];
  expenses: Expense[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  deliveryOrders: DeliveryOrder[];
  tradeIns: TradeInRecord[];
  bundles: ProductBundle[];
  promos: PromoCampaign[];
  commissionPayouts: CommissionPayout[];
  salaryAdvances: SalaryAdvance[];
  whatsappTemplates: WhatsAppTemplate[];
  treasuryOpeningBalances: Record<TreasuryAccountType, number>;
  treasuryTransactions: TreasuryTransaction[];
  auditLogs: AuditLogEntry[];
  invoiceCounter: number;
  receiptCounter: number;
  savCounter: number;
  transferCounter: number;
  deliveryCounter: number;
  tradeInCounter: number;
  commissionCounter: number;
}
