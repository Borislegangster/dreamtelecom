import type {
  AppState,
  Branch,
  CommissionPayout,
  DeliveryOrder,
  InterBranchTransfer,
  Product,
  ProductBundle,
  PromoCampaign,
  SalaryAdvance,
  TreasuryAccountType,
  TreasuryTransaction,
  TradeInRecord,
  WhatsAppTemplate,
} from './types';

function daysAgo(days: number, hours = 10, minutes = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function daysFromNowDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_BRANCHES: Branch[] = [
  {
    id: 'br-siege',
    code: 'DLA-A3',
    name: 'Boutique Ancien 3ème (Siège)',
    type: 'BOUTIQUE',
    address: 'Ancien Troisième, Face Pharmacie, Douala',
    phone: '+237 699 42 18 05',
    isHeadquarters: true,
  },
  {
    id: 'br-akwa',
    code: 'DLA-AKW',
    name: 'Annexe Akwa',
    type: 'BOUTIQUE',
    address: 'Boulevard de la Liberté, Akwa, Douala',
    phone: '+237 677 51 20 88',
  },
  {
    id: 'br-mboppi',
    code: 'DLA-MBP',
    name: 'Dépôt Central Mboppi',
    type: 'DEPOT',
    address: 'Carrefour Mboppi, Zone Entrepôts, Douala',
    phone: '+237 694 31 07 88',
  },
];

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'tpl-credit',
    key: 'CREDIT',
    title: 'Relance Crédit / Échéance',
    body: 'Bonjour M./Mme {nom_client}, c\'est *DREAM TELECOM* (Ancien 3ème, Douala). Nous vous rappelons aimablement le solde restant de *{montant}* sur votre achat ({produit}). Échéance : {date_expiration}. Règlement possible en boutique, MTN MoMo ou Orange Money au +237 699 42 18 05. Merci !',
  },
  {
    id: 'tpl-sav',
    key: 'SAV_PRET',
    title: 'Notification Appareil Prêt au SAV',
    body: 'Bonjour {nom_client}, bonne nouvelle ! Votre appareil *{produit}* déposé au SAV DREAM TELECOM est désormais *PRÊT POUR RETRAIT* à la boutique Ancien 3ème. Merci de vous munir de votre Bon de Dépôt SAV.',
  },
  {
    id: 'tpl-livraison',
    key: 'LIVRAISON',
    title: 'Confirmation de Livraison en route',
    body: 'Bonjour {nom_client}, votre livreur DREAM TELECOM est *EN ROUTE* avec votre commande ({produit}). Montant à prévoir à la livraison : {montant}. Merci de garder votre téléphone disponible.',
  },
  {
    id: 'tpl-garantie',
    key: 'FIN_GARANTIE',
    title: 'Rappel Fin de Garantie (30 jours avant)',
    body: 'Bonjour {nom_client}, la garantie DREAM TELECOM de votre *{produit}* expire le *{date_expiration}*. En cas de souci technique, passez au comptoir SAV avant cette date pour un contrôle gratuit.',
  },
  {
    id: 'tpl-vip',
    key: 'VIP_ARRIVAGE',
    title: 'Message VIP / Nouvel Arrivage',
    body: 'Bonjour {nom_client} ! En tant que client privilégié *DREAM TELECOM*, profitez de notre nouvel arrivage (TV Smart 4K, Congélateurs Hisense, Smartphones Samsung) et de -10% avec le code *DREAMVIP10* à Ancien 3ème & Akwa !',
  },
];

const PRODUCT_SPECS: Record<string, string[]> = {
  'prd-tv-nasco-43': ['Écran 43" Full HD LED', 'Smart TV Wi-Fi & YouTube', '2x HDMI · 2x USB', 'Garantie 12 mois'],
  'prd-tv-samsung-55': ['55" Crystal UHD 4K', 'Tizen Smart TV · HDR10+', 'Son Dolby Digital Plus', 'Garantie 12 mois'],
  'prd-cong-hisense-200': ['Capacité 200 Litres', 'Froid Rapide · Faible conso', 'Panier amovible + Serrure', 'Garantie 12 mois'],
  'prd-frigo-lg-260': ['260L Combiné Inox', 'Compresseur Smart Inverter', 'No Frost Anti-Givre', 'Garantie 12 mois'],
  'prd-phone-a55': ['8 Go RAM · 256 Go Stockage', 'Écran Super AMOLED 120Hz', '5G · Étanchéité IP67', 'Garantie 12 mois'],
  'prd-phone-camon30': ['8 Go RAM · 256 Go Stockage', 'Caméra 50MP OIS · Charge 70W', 'Écran AMOLED 6.78"', 'Garantie 12 mois'],
  'prd-laptop-hp': ['Intel Core i5 13e Gén.', '16 Go RAM · 512 Go SSD NVMe', 'Écran 15.6" Full HD Antireflet', 'Garantie 6 mois'],
  'prd-audio-jbl': ['Son JBL Original Pro', 'Autonomie 24h · IP67', 'Bluetooth 5.3 · Powerbank', 'Garantie 6 mois'],
  'prd-stab-2000': ['Puissance 2000VA Automatique', 'Protection Surtension ENEO', 'Temporisation Frigo/TV', 'Garantie 6 mois'],
  'prd-acc-hdmi': ['HDMI 2.0 Ultra HD 4K', 'Longueur 3 Mètres Tressé', 'Connecteurs plaqués or', 'Accessoire Neuf'],
  'prd-acc-chargeur': ['Super Fast Charging 25W', 'Port USB-C Original', 'Protection court-circuit', 'Garantie 3 mois'],
  'prd-acc-multiprise': ['6 Prises + 2 Ports USB', 'Parafoudre Intégré 2500W', 'Câble 2m avec interrupteur', 'Accessoire Neuf'],
};

export function createEnterpriseExtras(): Pick<
  AppState,
  | 'branches'
  | 'activeBranchFilter'
  | 'interBranchTransfers'
  | 'deliveryOrders'
  | 'tradeIns'
  | 'bundles'
  | 'promos'
  | 'commissionPayouts'
  | 'salaryAdvances'
  | 'whatsappTemplates'
  | 'treasuryOpeningBalances'
  | 'treasuryTransactions'
  | 'transferCounter'
  | 'deliveryCounter'
  | 'tradeInCounter'
  | 'commissionCounter'
> {
  const interBranchTransfers: InterBranchTransfer[] = [
    {
      id: 'ibtr-1',
      reference: 'TRB-2026-0008',
      date: daysAgo(1, 14, 30),
      fromBranchId: 'br-mboppi',
      fromBranchName: 'Dépôt Central Mboppi',
      toBranchId: 'br-akwa',
      toBranchName: 'Annexe Akwa',
      items: [
        {
          productId: 'prd-cong-hisense-200',
          productName: 'Congélateur Horizontal Hisense 200L',
          trackingMode: 'SERIALIZED',
          quantitySent: 1,
          serialsSent: ['HIS200-DLA-7799'],
        },
        {
          productId: 'prd-acc-hdmi',
          productName: 'Câble HDMI 4K Ultra HD 3 Mètres Tressé',
          trackingMode: 'QUANTITY',
          quantitySent: 4,
          serialsSent: [],
        },
      ],
      status: 'EXPEDIE_EN_TRANSIT',
      dispatchedBy: 'Mbarga Landry',
      note: 'Réapprovisionnement vitrine Annexe Akwa — livraison par Tricycle',
    },
  ];

  const deliveryOrders: DeliveryOrder[] = [
    {
      id: 'del-1',
      reference: 'BL-2026-0041',
      createdAt: daysAgo(0, 10, 5),
      branchId: 'br-siege',
      saleId: 'sale-1',
      invoiceNumber: 'DT-2026-000141',
      customerName: 'M. Essomba Jean-Claude',
      customerPhone: '+237 699 12 33 44',
      quartier: 'Bonapriso',
      landmark: 'Immeuble face École Les Coccinelles, 2ème étage',
      receiverPhone: '+237 699 12 33 44',
      scheduledDate: daysFromNowDate(0),
      timeSlot: '14h00 - 16h00',
      deliveryMode: 'Tricycle / Cargot',
      installationType: 'Fixation Murale TV + Mise en service',
      deliveryFee: 5000,
      installationFee: 10000,
      feeBillingMode: 'PAIEMENT_LIVRAISON',
      codAmountToCollect: 15000,
      codRemitted: false,
      status: 'EN_ROUTE',
      assignedTo: 'Fotso Rodrigue (Tech/Livreur)',
      itemsSummary: '1x TV LED Smart Nasco 43", 1x Stabilisateur 2000VA',
    },
    {
      id: 'del-2',
      reference: 'BL-2026-0042',
      createdAt: daysAgo(0, 11, 45),
      branchId: 'br-siege',
      saleId: 'sale-4',
      invoiceNumber: 'DT-2026-000138',
      customerName: 'Mme Ngo Bikoi Madeleine',
      customerPhone: '+237 677 45 90 12',
      quartier: 'Makepe',
      landmark: 'Carrefour Parcours Vita, 100m à droite après la station Total',
      receiverPhone: '+237 677 45 90 12',
      scheduledDate: daysFromNowDate(1),
      timeSlot: '09h30 - 11h30',
      deliveryMode: 'Camionnette',
      installationType: 'Mise en service Frigo LG 260L',
      deliveryFee: 7500,
      installationFee: 5000,
      feeBillingMode: 'OFFERT_BOUTIQUE',
      codAmountToCollect: 0,
      codRemitted: true,
      status: 'A_PREPARER',
      assignedTo: 'Transporteur Externe (M. Tamo)',
      itemsSummary: '1x Réfrigérateur Combiné LG 260L Inox',
    },
  ];

  const tradeIns: TradeInRecord[] = [
    {
      id: 'trd-1',
      reference: 'REP-2026-0012',
      date: daysAgo(0, 9, 10),
      branchId: 'br-siege',
      deviceModel: 'iPhone 12 (128Go · Bleu Pacifique)',
      brand: 'Apple',
      storageSpecs: '128 Go · Débloqué tout opérateur',
      imeiOrSerial: '356789104512890',
      conditionGrade: 'Grade B - Bon état',
      batteryHealthPct: 86,
      checklist: {
        screenOk: true,
        biometricsOk: true,
        cameraOk: true,
        chargingPortOk: true,
        icloudFrpUnlocked: true,
      },
      agreedValueFCFA: 200000,
      resalePriceFCFA: 255000,
      sellerFullName: 'M. Njoya Ibrahim',
      sellerPhone: '+237 698 77 12 40',
      sellerQuartier: 'Logpom, Douala',
      sellerCniNumber: 'LT-049821563',
      status: 'DISPONIBLE_POUR_VENTE',
      createdProductId: 'prd-occ-iphone12',
      createdSerialUnitId: 'su-occ-ip12-1',
      recordedBy: 'Ndongo Hervé',
      notes: 'Compte iCloud déconnecté devant le gérant. Câble Lightning fourni.',
    },
  ];

  const bundles: ProductBundle[] = [
    {
      id: 'bnd-1',
      code: 'PACK-SALON-VIP',
      name: 'Pack Salon VIP 55" + Protection ENEO',
      description: 'TV Samsung 55" 4K + Stabilisateur 2000VA + Câble HDMI 4K + Multiprise Parafoudre',
      bundlePrice: 385000,
      active: true,
      components: [
        { productId: 'prd-tv-samsung-55', quantity: 1 },
        { productId: 'prd-stab-2000', quantity: 1 },
        { productId: 'prd-acc-hdmi', quantity: 1 },
        { productId: 'prd-acc-multiprise', quantity: 1 },
      ],
    },
    {
      id: 'bnd-2',
      code: 'PACK-FROID-SAFE',
      name: 'Pack Froid Sécurisé Hisense 200L',
      description: 'Congélateur Hisense 200L + Stabilisateur Automatique 2000VA (Anti-ENEO)',
      bundlePrice: 225000,
      active: true,
      components: [
        { productId: 'prd-cong-hisense-200', quantity: 1 },
        { productId: 'prd-stab-2000', quantity: 1 },
      ],
    },
  ];

  const promos: PromoCampaign[] = [
    {
      id: 'prm-1',
      name: 'Code VIP Fidélité (-10% Panier)',
      promoCode: 'DREAMVIP10',
      scope: 'ALL',
      discountType: 'PERCENT',
      discountValue: 10,
      startDate: '2026-01-01',
      endDate: '2027-12-31',
      maxUses: 100,
      currentUses: 4,
      active: true,
    },
    {
      id: 'prm-2',
      name: 'Promo Fêtes Fin d’Année — Téléviseurs (-15 000 FCFA)',
      promoCode: 'NOELTV15',
      scope: 'CATEGORY',
      targetValue: 'Téléviseurs',
      discountType: 'FIXED_FCFA',
      discountValue: 15000,
      startDate: '2026-11-01',
      endDate: '2027-01-31',
      maxUses: 50,
      currentUses: 1,
      active: true,
    },
  ];

  const commissionPayouts: CommissionPayout[] = [
    {
      id: 'cp-1',
      receiptNumber: 'COM-2026-0015',
      date: daysAgo(1, 17, 10),
      branchId: 'br-siege',
      recipientType: 'DEMARCHEUR',
      recipientName: 'Tonton Brice (Démarcheur)',
      amount: 5000,
      method: 'ESPECES',
      sourceAccount: 'CAISSE_BOUTIQUE',
      note: 'Règlement commission apport client Facture DT-2026-000141',
      recordedBy: 'Ndongo Hervé',
    },
  ];

  const salaryAdvances: SalaryAdvance[] = [
    {
      id: 'adv-1',
      date: daysAgo(3, 15, 0),
      branchId: 'br-siege',
      userId: 'usr-caissier',
      userName: 'Tchatchoua Clarisse',
      amount: 25000,
      method: 'ESPECES',
      reason: 'Acompte mi-mois / Ration familiale',
      recordedBy: 'M. Kamga Jean-Paul',
    },
  ];

  const treasuryOpeningBalances: Record<TreasuryAccountType, number> = {
    CAISSE_BOUTIQUE: 50000,
    COFFRE_FORT: 1850000,
    MOMO_MARCHAND: 320000,
    OM_MARCHAND: 215000,
    BANQUE: 4200000,
  };

  const treasuryTransactions: TreasuryTransaction[] = [
    {
      id: 'ttx-1',
      reference: 'COF-2026-0019',
      date: daysAgo(1, 18, 20),
      branchId: 'br-siege',
      type: 'VERSEMENT_COFFRE',
      fromAccount: 'CAISSE_BOUTIQUE',
      toAccount: 'COFFRE_FORT',
      amount: 350000,
      reason: 'Ramassage fin de journée vers le coffre-fort principal',
      approvedBy: 'M. Kamga Jean-Paul',
      recordedBy: 'Ndongo Hervé',
    },
  ];

  return {
    branches: DEFAULT_BRANCHES,
    activeBranchFilter: 'ALL',
    interBranchTransfers,
    deliveryOrders,
    tradeIns,
    bundles,
    promos,
    commissionPayouts,
    salaryAdvances,
    whatsappTemplates: DEFAULT_WHATSAPP_TEMPLATES,
    treasuryOpeningBalances,
    treasuryTransactions,
    transferCounter: 8,
    deliveryCounter: 42,
    tradeInCounter: 12,
    commissionCounter: 15,
  };
}

/**
 * Enrichit l'état initial (ou migre un backup v1 -> v2) sans altérer les données Modules 1-11.
 */
export function upgradeStateToEnterprise(base: AppState): AppState {
  const extras = createEnterpriseExtras();
  const hasOccasionProduct = base.products.some((p) => p.id === 'prd-occ-iphone12');

  const upgradedUsers = base.users.map((u) => {
    const defaults: Record<
      string,
      { branchId: string; baseSalaryFCFA: number; commissionRule?: { type: 'PERCENT_REVENUE' | 'PERCENT_MARGIN' | 'FIXED_PER_SALE'; value: number } }
    > = {
      'usr-admin': { branchId: 'br-siege', baseSalaryFCFA: 0, commissionRule: { type: 'PERCENT_REVENUE', value: 0 } },
      'usr-gerant': { branchId: 'br-siege', baseSalaryFCFA: 180000, commissionRule: { type: 'PERCENT_REVENUE', value: 1.5 } },
      'usr-caissier': { branchId: 'br-siege', baseSalaryFCFA: 110000, commissionRule: { type: 'PERCENT_REVENUE', value: 1 } },
      'usr-magasinier': { branchId: 'br-mboppi', baseSalaryFCFA: 95000 },
      'usr-sav': { branchId: 'br-siege', baseSalaryFCFA: 120000 },
    };
    const d = defaults[u.id] || { branchId: 'br-siege', baseSalaryFCFA: 100000 };
    return {
      ...u,
      branchId: u.branchId || d.branchId,
      baseSalaryFCFA: u.baseSalaryFCFA ?? d.baseSalaryFCFA,
      commissionRule: u.commissionRule || d.commissionRule,
    };
  });

  const upgradedProducts: Product[] = base.products.map((p) => ({
    ...p,
    specs: p.specs || PRODUCT_SPECS[p.id] || ['Produit certifié DREAM TELECOM', `Garantie ${p.warrantyMonths} mois`],
    branchStock:
      p.branchStock ||
      (p.trackingMode === 'QUANTITY'
        ? {
            'br-siege': p.qtyShowroom,
            'br-akwa': Math.max(0, Math.floor(p.qtyShowroom / 3)),
            'br-mboppi': p.qtyWarehouse,
          }
        : undefined),
  }));

  if (!hasOccasionProduct && (!base.schemaVersion || base.schemaVersion < 2)) {
    upgradedProducts.push({
      id: 'prd-occ-iphone12',
      name: 'iPhone 12 (128Go · Occasion Reprise)',
      brand: 'Apple',
      category: 'Smartphones',
      sku: 'DT-OCC-IP12',
      imageKey: 'phone',
      trackingMode: 'SERIALIZED',
      purchasePrice: 200000,
      standardPrice: 255000,
      floorPrice: 235000,
      wholesalePrice: 230000,
      warrantyMonths: 3,
      lowStockThreshold: 1,
      qtyShowroom: 0,
      qtyWarehouse: 0,
      isSecondHand: true,
      tradeInCondition: 'Grade B - Bon état',
      specs: ['128 Go · Batterie 86%', 'Grade B - Bon état', 'iCloud Débloqué · Vérifié', 'Garantie Occasion 3 mois'],
    });
  }

  const upgradedSerials = base.serialUnits.map((u) => ({
    ...u,
    branchId: u.branchId || (u.location === 'DEPOT' ? 'br-mboppi' : 'br-siege'),
  }));

  if (!upgradedSerials.some((u) => u.serialNumber === 'HIS200-DLA-7799') && (!base.schemaVersion || base.schemaVersion < 2)) {
    upgradedSerials.push({
      id: 'su-transit-his-7799',
      productId: 'prd-cong-hisense-200',
      serialNumber: 'HIS200-DLA-7799',
      status: 'EN_TRANSIT',
      location: 'DEPOT',
      branchId: 'br-mboppi',
      receivedAt: daysAgo(5, 11, 0),
      batchRef: 'TRB-2026-0008',
    });
  }

  if (!upgradedSerials.some((u) => u.id === 'su-occ-ip12-1') && (!base.schemaVersion || base.schemaVersion < 2)) {
    upgradedSerials.push({
      id: 'su-occ-ip12-1',
      productId: 'prd-occ-iphone12',
      serialNumber: '356789104512890',
      status: 'EN_STOCK',
      location: 'BOUTIQUE',
      branchId: 'br-siege',
      receivedAt: daysAgo(0, 9, 10),
      batchRef: 'REP-2026-0012',
      isSecondHand: true,
      tradeInId: 'trd-1',
    });
  }

  const upgradedCustomers = base.customers.map((c, idx) => ({
    ...c,
    loyaltyPoints: c.loyaltyPoints ?? (c.tag === 'VIP' ? 145 : c.tag === 'Entreprise' ? 210 : 35 + idx * 10),
    niu: c.niu || (c.tag === 'Entreprise' ? 'M061912884102A' : undefined),
    rccm: c.rccm || (c.tag === 'Entreprise' ? 'RC/DLA/2019/B/0912' : undefined),
  }));

  const upgradedSales = base.sales.map((s, idx) => ({
    ...s,
    branchId: s.branchId || (idx === 2 ? 'br-akwa' : 'br-siege'),
  }));

  return {
    ...extras,
    ...base,
    schemaVersion: 2,
    settings: {
      ...base.settings,
      lastBackupAt: base.settings.lastBackupAt ?? daysAgo(2, 18, 0), // Déclenche le rappel 24h testable !
      loyalty: base.settings.loyalty ?? {
        enabled: true,
        fcfaPerPoint: 10000,
        fcfaValuePerPoint: 100,
      },
    },
    branches: base.branches?.length ? base.branches : extras.branches,
    activeBranchFilter: base.activeBranchFilter || 'ALL',
    users: upgradedUsers,
    products: upgradedProducts,
    serialUnits: upgradedSerials,
    customers: upgradedCustomers,
    sales: upgradedSales,
    interBranchTransfers: base.interBranchTransfers ?? extras.interBranchTransfers,
    deliveryOrders: base.deliveryOrders ?? extras.deliveryOrders,
    tradeIns: base.tradeIns ?? extras.tradeIns,
    bundles: base.bundles ?? extras.bundles,
    promos: base.promos ?? extras.promos,
    commissionPayouts: base.commissionPayouts ?? extras.commissionPayouts,
    salaryAdvances: base.salaryAdvances ?? extras.salaryAdvances,
    whatsappTemplates: base.whatsappTemplates?.length
      ? base.whatsappTemplates
      : extras.whatsappTemplates,
    treasuryOpeningBalances: base.treasuryOpeningBalances ?? extras.treasuryOpeningBalances,
    treasuryTransactions: base.treasuryTransactions ?? extras.treasuryTransactions,
    transferCounter: base.transferCounter ?? extras.transferCounter,
    deliveryCounter: base.deliveryCounter ?? extras.deliveryCounter,
    tradeInCounter: base.tradeInCounter ?? extras.tradeInCounter,
    commissionCounter: base.commissionCounter ?? extras.commissionCounter,
  };
}
