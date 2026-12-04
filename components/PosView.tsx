'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Trash2,
  PauseCircle,
  PlayCircle,
  FileText,
  CreditCard,
  Plus,
  Minus,
  ShieldAlert,
  ScanBarcode,
  X,
  UserPlus,
  KeyRound,
  LockOpen,
  Check,
  Tag,
  Repeat,
  Truck,
  Gift,
  Percent,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type {
  CartLine,
  DeliveryMode,
  FeeBillingMode,
  PaymentMethod,
  PaymentSplit,
  Product,
  ProductBundle,
  ProductCategory,
  Sale,
  SaleItem,
  SaleType,
} from '@/lib/types';
import {
  POS_QUICK_BILLS,
  calculateCartTotals,
  calculateChangeDue,
  formatFCFA,
  getProductStockSummary,
  requiresManagerOverride,
} from '@/lib/business-logic';
import {
  CAMEROON_VAT_RATE,
  calculateCameroonVAT,
  calculateLoyaltyRedemption,
  calculateNetAfterTradeIn,
  evaluatePromoDiscount,
} from '@/lib/enterprise-logic';
import { ProductThumbnail } from './ProductThumbnail';
import { ManagerOverrideModal } from './PinModals';
import { ReceiptModal } from './ReceiptModal';

const CATEGORIES: ('Tous' | ProductCategory)[] = [
  'Tous',
  'Téléviseurs',
  'Froid & Électroménager',
  'Smartphones',
  'Informatique',
  'Audio',
  'Accessoires',
];

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'ESPECES', label: 'Espèces' },
  { value: 'MOMO', label: 'MTN Mobile Money' },
  { value: 'OM', label: 'Orange Money' },
  { value: 'VIREMENT_CARTE', label: 'Virement / Carte' },
];

export function PosView({
  proformaToConvert,
  onClearProforma,
}: {
  proformaToConvert: Sale | null;
  onClearProforma: () => void;
}) {
  const {
    state,
    currentUser,
    activeShift,
    activeBranchForTransaction,
    completeSale,
    parkCart,
    removeParkedCart,
    addCustomer,
    logAudit,
  } = useStore();

  const searchInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Tous' | ProductCategory>('Tous');
  const [lines, setLines] = useState<CartLine[]>(() =>
    proformaToConvert
      ? proformaToConvert.items.map((it, idx) => ({
          lineId: `line-pro-${idx}-${it.productId}`,
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          serialNumbers: [],
        }))
      : []
  );
  const [globalDiscount, setGlobalDiscount] = useState(
    () => proformaToConvert?.globalDiscount || 0
  );
  const [customerId, setCustomerId] = useState<string>(
    () => proformaToConvert?.customerId || ''
  );
  const [customSalesperson, setCustomSalesperson] = useState<string | null>(null);
  const salespersonName = customSalesperson ?? currentUser.name;
  const [brokerName, setBrokerName] = useState('');
  const [brokerCommission, setBrokerCommission] = useState(0);
  const [convertingProformaId, setConvertingProformaId] = useState<string | undefined>(
    () => proformaToConvert?.id
  );

  // Modales locales
  const [serialPickerProduct, setSerialPickerProduct] = useState<Product | null>(null);
  const [serialPickerLineId, setSerialPickerLineId] = useState<string | null>(null);
  const [serialSearch, setSerialSearch] = useState('');
  const [selectedSerialsTemp, setSelectedSerialsTemp] = useState<string[]>([]);

  const [overrideRequest, setOverrideRequest] = useState<{
    kind: 'PRICE' | 'DRAWER';
    lineId?: string;
    productName?: string;
    floorPrice?: number;
    requestedPrice?: number;
  } | null>(null);

  const [parkModalOpen, setParkModalOpen] = useState(false);
  const [parkLabel, setParkLabel] = useState('');
  const [parkedListOpen, setParkedListOpen] = useState(false);

  const [quickCusOpen, setQuickCusOpen] = useState(false);
  const [newCusName, setNewCusName] = useState('');
  const [newCusPhone, setNewCusPhone] = useState('+237 6');
  const [newCusQuartier, setNewCusQuartier] = useState('Douala');
  const [newCusCni, setNewCusCni] = useState('');

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [saleMode, setSaleMode] = useState<SaleType>('VENTE');
  const [paymentRows, setPaymentRows] = useState<PaymentSplit[]>([]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [checkoutError, setCheckoutError] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(() =>
    proformaToConvert
      ? `Proforma ${proformaToConvert.invoiceNumber} chargée : sélectionnez les numéros de série / IMEI puis encaissez.`
      : null
  );
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  // Extensions Entreprise POS : Codes Promo, Fidélité, TVA 19,25%, Reprise/Troc, Livraison/Installation
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoId, setAppliedPromoId] = useState<string | null>(null);
  const [promoError, setPromoError] = useState('');
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);
  const [vatEnabled, setVatEnabled] = useState(() => Boolean(proformaToConvert?.vatEnabled));
  const [customerNiu, setCustomerNiu] = useState(() => proformaToConvert?.customerNiu || '');
  const [customerRccm, setCustomerRccm] = useState(() => proformaToConvert?.customerRccm || '');
  const [selectedTradeInId, setSelectedTradeInId] = useState('');

  // Livraison & Installation (Module 13)
  const [deliveryRequired, setDeliveryRequired] = useState(false);
  const [delivQuartier, setDelivQuartier] = useState('Bonapriso');
  const [delivLandmark, setDelivLandmark] = useState('');
  const [delivPhone, setDelivPhone] = useState('');
  const [delivDate, setDelivDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [delivSlot, setDelivSlot] = useState('09h - 12h');
  const [delivMode, setDelivMode] = useState<DeliveryMode>('Tricycle / Cargot');
  const [delivInstallType, setDelivInstallType] = useState('Fixation Murale TV');
  const [delivFee, setDelivFee] = useState(5000);
  const [delivInstallFee, setDelivInstallFee] = useState(10000);
  const [delivBillingMode, setDelivBillingMode] = useState<FeeBillingMode>('FACTURE_CLIENT');
  const [delivCodAmount, setDelivCodAmount] = useState(0);
  const [delivAssignedTo, setDelivAssignedTo] = useState('Jean-Paul (Chauffeur)');

  // Signaler au parent que la proforma a bien été chargée
  useEffect(() => {
    if (proformaToConvert) {
      onClearProforma();
    }
  }, [proformaToConvert, onClearProforma]);

  const selectedCustomer = useMemo(
    () => state.customers.find((c) => c.id === customerId),
    [state.customers, customerId]
  );

  // Ensemble des numéros de série déjà présents dans le panier
  const usedSerialsInCart = useMemo(() => {
    const s = new Set<string>();
    for (const l of lines) {
      for (const sn of l.serialNumbers) s.add(sn);
    }
    return s;
  }, [lines]);

  // Filtrage catalogue + correspondance directe par S/N ou IMEI
  const directSerialMatch = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (q.length < 4) return null;
    const unit = state.serialUnits.find(
      (u) => u.status === 'EN_STOCK' && u.serialNumber.toUpperCase() === q
    );
    if (!unit) return null;
    const product = state.products.find((p) => p.id === unit.productId);
    if (!product) return null;
    return { unit, product };
  }, [search, state.serialUnits, state.products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (category !== 'Tous' && p.category !== category) return false;
      if (!q) return true;
      const matchesMeta =
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      if (matchesMeta) return true;
      return state.serialUnits.some(
        (u) =>
          u.productId === p.id &&
          u.status === 'EN_STOCK' &&
          u.serialNumber.toLowerCase().includes(q)
      );
    });
  }, [state.products, state.serialUnits, search, category]);

  const totals = useMemo(
    () => calculateCartTotals(lines, globalDiscount),
    [lines, globalDiscount]
  );

  const availableTradeIns = useMemo(
    () => state.tradeIns.filter((t) => t.status === 'DISPONIBLE_POUR_VENTE'),
    [state.tradeIns]
  );

  const selectedTradeIn = useMemo(
    () => availableTradeIns.find((t) => t.id === selectedTradeInId) || null,
    [availableTradeIns, selectedTradeInId]
  );

  const appliedPromoEval = useMemo(() => {
    if (!appliedPromoId) return null;
    const promo = state.promos.find((p) => p.id === appliedPromoId);
    if (!promo) return null;
    const enriched = lines
      .map((l) => {
        const product = state.products.find((p) => p.id === l.productId);
        return product ? { product, quantity: l.quantity, unitPrice: l.unitPrice } : null;
      })
      .filter((x): x is { product: Product; quantity: number; unitPrice: number } => x !== null);
    const res = evaluatePromoDiscount(enriched, promo);
    return { promo, ...res };
  }, [appliedPromoId, state.promos, lines, state.products]);

  const promoDiscountFCFA = appliedPromoEval?.valid ? appliedPromoEval.discountFCFA : 0;

  const loyaltySettings = useMemo(
    () =>
      state.settings.loyalty || {
        enabled: true,
        fcfaPerPoint: 10000,
        fcfaValuePerPoint: 100,
      },
    [state.settings.loyalty]
  );

  const loyaltyEval = useMemo(() => {
    if (!redeemLoyalty || !selectedCustomer || !loyaltySettings.enabled) {
      return { pointsUsed: 0, discountFCFA: 0 };
    }
    const maxOrder = Math.max(0, totals.subtotal - globalDiscount - promoDiscountFCFA);
    return calculateLoyaltyRedemption(
      selectedCustomer.loyaltyPoints || 0,
      selectedCustomer.loyaltyPoints || 0,
      loyaltySettings.fcfaValuePerPoint,
      maxOrder
    );
  }, [
    redeemLoyalty,
    selectedCustomer,
    loyaltySettings,
    totals.subtotal,
    globalDiscount,
    promoDiscountFCFA,
  ]);

  const deliveryFeeBilled =
    deliveryRequired && delivBillingMode === 'FACTURE_CLIENT'
      ? Math.max(0, Math.round(delivFee || 0))
      : 0;
  const installationFeeBilled =
    deliveryRequired && delivBillingMode === 'FACTURE_CLIENT'
      ? Math.max(0, Math.round(delivInstallFee || 0))
      : 0;

  const netHTBeforeTradeIn = Math.max(
    0,
    totals.subtotal +
      deliveryFeeBilled +
      installationFeeBilled -
      globalDiscount -
      promoDiscountFCFA -
      loyaltyEval.discountFCFA
  );

  const vatCalc = useMemo(
    () => calculateCameroonVAT(netHTBeforeTradeIn, vatEnabled, CAMEROON_VAT_RATE),
    [netHTBeforeTradeIn, vatEnabled]
  );

  const tradeInCalc = useMemo(
    () =>
      calculateNetAfterTradeIn(
        vatCalc.totalTTC,
        selectedTradeIn ? selectedTradeIn.agreedValueFCFA : 0
      ),
    [vatCalc.totalTTC, selectedTradeIn]
  );

  const finalGrandTotal = tradeInCalc.netPayable;

  const missingSerialLines = useMemo(() => {
    return lines.filter((l) => {
      const prod = state.products.find((p) => p.id === l.productId);
      return prod?.trackingMode === 'SERIALIZED' && l.serialNumbers.length !== l.quantity;
    });
  }, [lines, state.products]);

  const handleSelectCustomer = (nextCustomerId: string) => {
    setCustomerId(nextCustomerId);
    setRedeemLoyalty(false);
    const cus = state.customers.find((c) => c.id === nextCustomerId);
    if (cus) {
      setCustomerNiu(cus.niu || '');
      setCustomerRccm(cus.rccm || '');
      if (!delivPhone) setDelivPhone(cus.phone);
      if (cus.quartier) setDelivQuartier(cus.quartier);
    } else {
      setCustomerNiu('');
      setCustomerRccm('');
    }
  };

  const handleApplyPromoCode = () => {
    setPromoError('');
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromoId(null);
      return;
    }
    const promo = state.promos.find((p) => (p.promoCode || '').toUpperCase() === code);
    if (!promo) {
      setPromoError(`Code promo "${code}" introuvable.`);
      return;
    }
    const enriched = lines
      .map((l) => {
        const product = state.products.find((p) => p.id === l.productId);
        return product ? { product, quantity: l.quantity, unitPrice: l.unitPrice } : null;
      })
      .filter((x): x is { product: Product; quantity: number; unitPrice: number } => x !== null);
    const res = evaluatePromoDiscount(enriched, promo);
    if (!res.valid) {
      setPromoError(res.reason || 'Code promo non applicable.');
      return;
    }
    setAppliedPromoId(promo.id);
    setFeedbackBanner(
      `Code promo ${promo.promoCode || promo.name} appliqué (-${formatFCFA(res.discountFCFA)}).`
    );
  };

  const handleAddBundle = (bundle: ProductBundle) => {
    setFeedbackBanner(null);
    const resolved = bundle.components
      .map((bi) => {
        const product = state.products.find((p) => p.id === bi.productId);
        return product ? { product, quantity: bi.quantity } : null;
      })
      .filter((x): x is { product: Product; quantity: number } => x !== null);

    if (resolved.length === 0) return;

    for (const r of resolved) {
      const stock = getProductStockSummary(r.product, state.serialUnits);
      if (stock.totalAvailable < r.quantity) {
        setFeedbackBanner(
          `Stock insuffisant pour le pack "${bundle.name}" (${r.product.name} : ${stock.totalAvailable} dispo).`
        );
        return;
      }
    }

    // Répartition proportionnelle du prix pack en entiers FCFA exacts
    const stdSum = resolved.reduce((s, r) => s + r.product.standardPrice * r.quantity, 0);
    const newLines: CartLine[] = [];
    let allocated = 0;

    resolved.forEach((r, idx) => {
      const isLast = idx === resolved.length - 1;
      const lineTarget = isLast
        ? Math.max(0, bundle.bundlePrice - allocated)
        : stdSum > 0
        ? Math.round((bundle.bundlePrice * (r.product.standardPrice * r.quantity)) / stdSum)
        : Math.round(bundle.bundlePrice / resolved.length);
      const unitPrice = Math.max(0, Math.round(lineTarget / r.quantity));
      allocated += unitPrice * r.quantity;
      newLines.push({
        lineId: `line-pack-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        productId: r.product.id,
        quantity: r.quantity,
        unitPrice,
        serialNumbers: [],
      });
    });

    setLines((prev) => [...prev, ...newLines]);
    const firstSerialized = newLines.find((nl) => {
      const prod = state.products.find((p) => p.id === nl.productId);
      return prod?.trackingMode === 'SERIALIZED';
    });
    if (firstSerialized) {
      const prod = state.products.find((p) => p.id === firstSerialized.productId)!;
      setSerialPickerProduct(prod);
      setSerialPickerLineId(firstSerialized.lineId);
      setSelectedSerialsTemp([]);
      setSerialSearch('');
      setFeedbackBanner(
        `Pack "${bundle.name}" ajouté (${formatFCFA(bundle.bundlePrice)}). Sélectionnez le numéro de série / IMEI pour ${prod.name}.`
      );
    } else {
      setFeedbackBanner(
        `Pack "${bundle.name}" ajouté au panier (${formatFCFA(bundle.bundlePrice)}).`
      );
    }
  };

  const handleAddProductClick = (product: Product) => {
    setFeedbackBanner(null);
    const stock = getProductStockSummary(product, state.serialUnits);
    if (stock.totalAvailable <= 0) {
      setFeedbackBanner(`Rupture de stock pour ${product.name}.`);
      return;
    }

    if (product.trackingMode === 'SERIALIZED') {
      const existingLine = lines.find((l) => l.productId === product.id);
      setSerialPickerProduct(product);
      setSerialPickerLineId(existingLine ? existingLine.lineId : null);
      setSelectedSerialsTemp(existingLine ? [...existingLine.serialNumbers] : []);
      setSerialSearch('');
      return;
    }

    // Produit suivi par quantité
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        if (existing.quantity >= stock.totalAvailable) return prev;
        return prev.map((l) =>
          l.lineId === existing.lineId ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          lineId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          quantity: 1,
          unitPrice: product.standardPrice,
          serialNumbers: [],
        },
      ];
    });
  };

  const handleQuickAddScannedSerial = () => {
    if (!directSerialMatch) return;
    const { unit, product } = directSerialMatch;
    if (usedSerialsInCart.has(unit.serialNumber)) {
      setFeedbackBanner(`Le numéro de série ${unit.serialNumber} est déjà dans le panier.`);
      return;
    }
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        const nextSerials = [...existing.serialNumbers, unit.serialNumber];
        return prev.map((l) =>
          l.lineId === existing.lineId
            ? { ...l, serialNumbers: nextSerials, quantity: nextSerials.length }
            : l
        );
      }
      return [
        ...prev,
        {
          lineId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          quantity: 1,
          unitPrice: product.standardPrice,
          serialNumbers: [unit.serialNumber],
        },
      ];
    });
    setSearch('');
    setFeedbackBanner(`Article scanné ajouté : ${product.name} (S/N ${unit.serialNumber})`);
  };

  const confirmSerialSelection = () => {
    if (!serialPickerProduct) return;
    if (selectedSerialsTemp.length === 0) {
      if (serialPickerLineId) {
        setLines((prev) => prev.filter((l) => l.lineId !== serialPickerLineId));
      }
      setSerialPickerProduct(null);
      return;
    }

    if (serialPickerLineId) {
      setLines((prev) =>
        prev.map((l) =>
          l.lineId === serialPickerLineId
            ? {
                ...l,
                serialNumbers: selectedSerialsTemp,
                quantity: selectedSerialsTemp.length,
              }
            : l
        )
      );
    } else {
      setLines((prev) => [
        ...prev,
        {
          lineId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: serialPickerProduct.id,
          quantity: selectedSerialsTemp.length,
          unitPrice: serialPickerProduct.standardPrice,
          serialNumbers: selectedSerialsTemp,
        },
      ]);
    }
    setSerialPickerProduct(null);
    setSerialPickerLineId(null);
  };

  const handlePriceChangeRequest = (line: CartLine, rawValue: string) => {
    const parsed = Math.max(0, Math.round(Number(rawValue.replace(/\D/g, '')) || 0));
    const product = state.products.find((p) => p.id === line.productId);
    if (!product) return;

    if (requiresManagerOverride(parsed, product.floorPrice)) {
      setOverrideRequest({
        kind: 'PRICE',
        lineId: line.lineId,
        productName: product.name,
        floorPrice: product.floorPrice,
        requestedPrice: parsed,
      });
      return;
    }

    setLines((prev) =>
      prev.map((l) =>
        l.lineId === line.lineId
          ? { ...l, unitPrice: parsed, overrideApprovedBy: undefined, overrideReason: undefined }
          : l
      )
    );
  };

  const handleOverrideApprove = (approverName: string, reason: string) => {
    if (!overrideRequest) return;
    if (overrideRequest.kind === 'PRICE' && overrideRequest.lineId) {
      setLines((prev) =>
        prev.map((l) =>
          l.lineId === overrideRequest.lineId
            ? {
                ...l,
                unitPrice: overrideRequest.requestedPrice ?? l.unitPrice,
                overrideApprovedBy: approverName,
                overrideReason: reason,
              }
            : l
        )
      );
      setFeedbackBanner(
        `Dérogation prix plancher autorisée par ${approverName} pour ${overrideRequest.productName}.`
      );
    } else if (overrideRequest.kind === 'DRAWER') {
      logAudit({
        actionType: 'OUVERTURE_TIROIR',
        entityRef: activeShift?.reference || 'TIROIR-CAISSE',
        beforeValue: 'Tiroir fermé',
        afterValue: 'Ouverture manuelle sans vente',
        reason,
        approvedBy: approverName,
      });
      setFeedbackBanner(`Ouverture du tiroir-caisse sans vente autorisée par ${approverName}.`);
    }
    setOverrideRequest(null);
  };

  const openPaymentDialog = (initialMode: SaleType = 'VENTE') => {
    setCheckoutError('');
    if (lines.length === 0) {
      setFeedbackBanner('Ajoutez au moins un article au panier avant d’encaisser.');
      return;
    }
    if (initialMode !== 'PROFORMA' && missingSerialLines.length > 0) {
      setFeedbackBanner(
        'Chaque article suivi par numéro de série / IMEI doit avoir un numéro attribué avant encaissement.'
      );
      return;
    }
    setSaleMode(initialMode);
    setPaymentRows([
      {
        id: `pay-${Date.now()}`,
        method: 'ESPECES',
        amount: initialMode === 'VENTE' ? finalGrandTotal : Math.round(finalGrandTotal / 2),
      },
    ]);
    setPaymentOpen(true);
  };

  // Raccourcis clavier POS : F2 (recherche), F4 (mettre en attente), F9 (encaisser)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (lines.length > 0) setParkModalOpen(true);
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (lines.length > 0) openPaymentDialog('VENTE');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSaveProforma = () => {
    if (lines.length === 0) {
      setFeedbackBanner('Le panier est vide : impossible de générer une facture proforma.');
      return;
    }
    const items = buildSaleItems();
    const sale = completeSale({
      type: 'PROFORMA',
      items,
      globalDiscount,
      payments: [],
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name || 'Client Devis / Proforma',
      customerPhone: selectedCustomer?.phone,
      customerNiu: customerNiu.trim() || undefined,
      customerRccm: customerRccm.trim() || undefined,
      salespersonName,
      brokerName,
      brokerCommissionFCFA: brokerCommission,
      branchId: activeBranchForTransaction,
      vatEnabled,
      promoId: appliedPromoEval?.valid ? appliedPromoEval.promo.id : undefined,
      promoCodeUsed: appliedPromoEval?.valid ? appliedPromoEval.promo.promoCode : undefined,
      promoDiscountFCFA: promoDiscountFCFA || undefined,
      loyaltyPointsRedeemed: loyaltyEval.pointsUsed || undefined,
      loyaltyDiscountFCFA: loyaltyEval.discountFCFA || undefined,
    });
    clearCart();
    setCompletedSale(sale);
  };

  const buildSaleItems = (): SaleItem[] => {
    return lines.map((l) => {
      const p = state.products.find((prod) => prod.id === l.productId)!;
      return {
        id: `si-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        trackingMode: p.trackingMode,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        standardPrice: p.standardPrice,
        floorPrice: p.floorPrice,
        purchasePrice: p.purchasePrice,
        serialNumbers: l.serialNumbers,
        warrantyMonths: p.warrantyMonths,
        overrideApprovedBy: l.overrideApprovedBy,
        overrideReason: l.overrideReason,
      };
    });
  };

  const clearCart = () => {
    setLines([]);
    setGlobalDiscount(0);
    setBrokerName('');
    setBrokerCommission(0);
    setConvertingProformaId(undefined);
    setPromoCodeInput('');
    setAppliedPromoId(null);
    setPromoError('');
    setRedeemLoyalty(false);
    setVatEnabled(false);
    setSelectedTradeInId('');
    setDeliveryRequired(false);
    setDelivLandmark('');
    setDelivCodAmount(0);
  };

  const totalTendered = paymentRows.reduce((s, r) => s + Math.max(0, Math.round(r.amount || 0)), 0);
  const changeDue = calculateChangeDue(finalGrandTotal, totalTendered);
  const remainingDue = Math.max(0, finalGrandTotal - totalTendered);

  const handleConfirmCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');

    if (missingSerialLines.length > 0) {
      setCheckoutError('Sélectionnez les numéros de série / IMEI manquants avant validation.');
      return;
    }

    if (saleMode === 'VENTE' && totalTendered < finalGrandTotal) {
      setCheckoutError(
        `Montant insuffisant (manque ${formatFCFA(remainingDue)}). Pour un paiement partiel, choisissez "Vente à Crédit" ou "Réservation / Acompte".`
      );
      return;
    }

    if (saleMode === 'CREDIT' || saleMode === 'ACOMPTE') {
      if (!selectedCustomer) {
        setCheckoutError(
          'Un profil client (Nom, Téléphone, Quartier) est obligatoire pour un crédit ou un acompte.'
        );
        return;
      }
      if (selectedCustomer.tag === 'Mauvais Payeur (Liste Noire)' && saleMode === 'CREDIT') {
        setCheckoutError(
          'Attention : ce client est sur la Liste Noire (Mauvais Payeur). Paiement comptant ou réservation uniquement.'
        );
        return;
      }
      if (!dueDate) {
        setCheckoutError("Veuillez indiquer une date d'échéance.");
        return;
      }
      if (totalTendered <= 0 && saleMode === 'ACOMPTE') {
        setCheckoutError('Un acompte initial (> 0 FCFA) est requis pour réserver les articles.');
        return;
      }
    }

    // Ajuster la part espèces si rendu de monnaie
    let normalizedPayments: PaymentSplit[] = paymentRows
      .filter((r) => r.amount > 0)
      .map((r) => ({ ...r, amount: Math.round(r.amount) }));

    if (changeDue > 0) {
      let excess = changeDue;
      normalizedPayments = normalizedPayments.map((r) => {
        if (r.method === 'ESPECES' && excess > 0) {
          const deduct = Math.min(r.amount, excess);
          excess -= deduct;
          return { ...r, amount: r.amount - deduct };
        }
        return r;
      });
    }

    const sale = completeSale({
      type: saleMode,
      items: buildSaleItems(),
      globalDiscount,
      payments: normalizedPayments,
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name || 'Client Comptoir',
      customerPhone: selectedCustomer?.phone,
      customerNiu: customerNiu.trim() || undefined,
      customerRccm: customerRccm.trim() || undefined,
      salespersonName,
      brokerName,
      brokerCommissionFCFA: brokerCommission,
      dueDate: saleMode === 'VENTE' ? undefined : new Date(dueDate).toISOString(),
      convertedFromProformaId: convertingProformaId,
      branchId: activeBranchForTransaction,
      vatEnabled,
      promoId: appliedPromoEval?.valid ? appliedPromoEval.promo.id : undefined,
      promoCodeUsed: appliedPromoEval?.valid ? appliedPromoEval.promo.promoCode : undefined,
      promoDiscountFCFA: promoDiscountFCFA || undefined,
      loyaltyPointsRedeemed: loyaltyEval.pointsUsed || undefined,
      loyaltyDiscountFCFA: loyaltyEval.discountFCFA || undefined,
      tradeInId: selectedTradeIn?.id,
      tradeInLabel: selectedTradeIn
        ? `${selectedTradeIn.brand} ${selectedTradeIn.deviceModel} (${selectedTradeIn.reference})`
        : undefined,
      tradeInDeductionFCFA: tradeInCalc.deduction || undefined,
      deliveryDetails: deliveryRequired
        ? {
            quartier: delivQuartier.trim() || 'Douala',
            landmark: delivLandmark.trim() || 'À confirmer par téléphone',
            receiverPhone: delivPhone.trim() || selectedCustomer?.phone || '+237 6',
            scheduledDate: delivDate,
            timeSlot: delivSlot,
            deliveryMode: delivMode,
            installationType: delivInstallType,
            deliveryFee: Math.max(0, Math.round(delivFee || 0)),
            installationFee: Math.max(0, Math.round(delivInstallFee || 0)),
            feeBillingMode: delivBillingMode,
            codAmountToCollect: Math.max(0, Math.round(delivCodAmount || 0)),
            assignedTo: delivAssignedTo.trim() || 'Équipe Livraison',
          }
        : undefined,
    });

    setPaymentOpen(false);
    clearCart();
    setCompletedSale(sale);
  };

  const handleQuickCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCusName.trim() || !newCusPhone.trim()) return;
    const created = addCustomer({
      name: newCusName.trim(),
      phone: newCusPhone.trim(),
      quartier: newCusQuartier.trim() || 'Douala',
      cni: newCusCni.trim() || undefined,
      tag: 'Client Standard',
    });
    setCustomerId(created.id);
    setNewCusName('');
    setNewCusPhone('+237 6');
    setNewCusCni('');
    setQuickCusOpen(false);
  };

  const handleParkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) return;
    parkCart({
      label:
        parkLabel.trim() ||
        selectedCustomer?.name ||
        `Client en attente ${state.parkedCarts.length + 1}`,
      lines,
      globalDiscount,
      customerId: customerId || undefined,
      salespersonName,
      brokerName: brokerName || undefined,
      brokerCommissionFCFA: brokerCommission || undefined,
    });
    clearCart();
    setParkLabel('');
    setParkModalOpen(false);
    setFeedbackBanner('Panier mis en attente. Vous pouvez servir le client suivant.');
  };

  return (
    <div className="space-y-4">
      {/* Bandeau d'alerte / raccourcis POS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Point de Vente (Comptoir)
          </h1>
          <p className="text-xs text-slate-500">
            Raccourcis : <span className="font-mono font-semibold">F2</span> Recherche ·{' '}
            <span className="font-mono font-semibold">F4</span> Mettre en attente ·{' '}
            <span className="font-mono font-semibold">F9</span> Encaisser
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setParkedListOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <PlayCircle className="h-4 w-4 text-amber-600" />
            Paniers en attente ({state.parkedCarts.length})
          </button>

          <button
            type="button"
            onClick={() => setOverrideRequest({ kind: 'DRAWER' })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <LockOpen className="h-4 w-4 text-slate-600" />
            Ouvrir tiroir sans vente
          </button>
        </div>
      </div>

      {!activeShift && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          Attention : aucune session de caisse n&apos;est ouverte aujourd&apos;hui. Pensez à ouvrir la caisse dans le module Caisse &amp; Dépenses pour le suivi du Rapport Z.
        </div>
      )}

      {feedbackBanner && (
        <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800">
          <span>{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            aria-label="Fermer la notification"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Split-Screen POS : Catalogue (gauche) + Panier (droite) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Colonne Gauche : Recherche + Catégories + Produits */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Rechercher un produit par nom, marque, SKU ou scanner un numéro de série / IMEI"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && directSerialMatch) {
                    e.preventDefault();
                    handleQuickAddScannedSerial();
                  }
                }}
                placeholder="Rechercher un article, marque, SKU ou scanner un IMEI / N° de série (F2)..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            {directSerialMatch && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-900">
                  <ScanBarcode className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    Correspondance S/N exacte : <strong>{directSerialMatch.product.name}</strong> ·{' '}
                    <span className="font-mono">{directSerialMatch.unit.serialNumber}</span> (
                    {directSerialMatch.unit.location === 'BOUTIQUE' ? 'Boutique' : 'Dépôt'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleQuickAddScannedSerial}
                  className="rounded-md bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  Ajouter au panier
                </button>
              </div>
            )}

            {/* Filtres catégories */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Packs Produits / Kits Promo (Module 15) */}
            {state.bundles.some((b) => b.active) && (
              <div className="border-t border-slate-100 pt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                  <Tag className="h-3.5 w-3.5" />
                  Packs &amp; Kits :
                </span>
                {state.bundles
                  .filter((b) => b.active)
                  .map((bundle) => (
                    <button
                      key={bundle.id}
                      type="button"
                      onClick={() => handleAddBundle(bundle)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                    >
                      <span>{bundle.name}</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {formatFCFA(bundle.bundlePrice)}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Grille Produits */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => {
              const stock = getProductStockSummary(product, state.serialUnits);
              const outOfStock = stock.totalAvailable <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleAddProductClick(product)}
                  disabled={outOfStock}
                  className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                    outOfStock
                      ? 'border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed'
                      : 'border-slate-200 bg-white hover:border-slate-400 hover:shadow-sm'
                  }`}
                >
                  <div className="p-2.5 pb-0">
                    <ProductThumbnail imageKey={product.imageKey} alt={product.name} size="md" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3 space-y-2">
                    <div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {product.brand} · {product.trackingMode === 'SERIALIZED' ? 'S/N - IMEI' : 'Quantité'}
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900 line-clamp-2 group-hover:text-emerald-800">
                        {product.name}
                      </h3>
                    </div>

                    <div className="flex items-end justify-between border-t border-slate-100 pt-2">
                      <div>
                        <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                          {formatFCFA(product.standardPrice)}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          Plancher: {formatFCFA(product.floorPrice)}
                        </div>
                      </div>
                      <div
                        className={`text-right text-xs font-mono font-semibold ${
                          outOfStock
                            ? 'text-red-600'
                            : stock.isLowStock
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {outOfStock ? 'Épuisé' : `${stock.totalAvailable} dispo`}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Colonne Droite : Panier & Négociation */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-slate-900" />
              <h2 className="text-sm font-bold text-slate-900">
                Panier en cours ({lines.reduce((s, l) => s + l.quantity, 0)})
              </h2>
            </div>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-red-600 hover:text-red-700"
              >
                Vider
              </button>
            )}
          </div>

          {/* Client + Vendeur + Démarcheur */}
          <div className="border-b border-slate-200 p-3.5 space-y-2.5 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label htmlFor="pos-customer" className="sr-only">
                  Client
                </label>
                <select
                  id="pos-customer"
                  value={customerId}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Client Comptoir (Anonyme)</option>
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.phone} ({c.tag})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setQuickCusOpen(true)}
                aria-label="Créer un nouveau client rapidement"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Client
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="pos-salesperson" className="block text-[11px] font-medium text-slate-500 mb-0.5">
                  Vendeur interne
                </label>
                <select
                  id="pos-salesperson"
                  value={salespersonName}
                  onChange={(e) => setCustomSalesperson(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                >
                  {state.users.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pos-broker" className="block text-[11px] font-medium text-slate-500 mb-0.5">
                  Démarcheur (optionnel)
                </label>
                <input
                  id="pos-broker"
                  type="text"
                  value={brokerName}
                  onChange={(e) => setBrokerName(e.target.value)}
                  placeholder="Nom apporteur"
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                />
              </div>
            </div>

            {brokerName.trim() !== '' && (
              <div>
                <label htmlFor="pos-broker-comm" className="block text-[11px] font-medium text-slate-500 mb-0.5">
                  Commission démarcheur (FCFA)
                </label>
                <input
                  id="pos-broker-comm"
                  type="number"
                  min={0}
                  step={1}
                  value={brokerCommission}
                  onChange={(e) => setBrokerCommission(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900"
                />
              </div>
            )}
          </div>

          {/* Lignes du panier */}
          <div className="divide-y divide-slate-200 max-h-[360px] overflow-y-auto px-3.5">
            {lines.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Cliquez sur un produit à gauche ou scannez un numéro de série / IMEI pour démarrer une vente.
              </div>
            ) : (
              lines.map((line) => {
                const product = state.products.find((p) => p.id === line.productId);
                if (!product) return null;
                const stock = getProductStockSummary(product, state.serialUnits);
                const needsSerial =
                  product.trackingMode === 'SERIALIZED' &&
                  line.serialNumbers.length !== line.quantity;

                return (
                  <div key={line.lineId} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900">{product.name}</div>
                        <div className="text-[11px] text-slate-500">
                          PV: {formatFCFA(product.standardPrice)} · Plancher:{' '}
                          <span className="font-mono">{formatFCFA(product.floorPrice)}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((l) => l.lineId !== line.lineId))
                        }
                        aria-label={`Retirer ${product.name}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Numéros de série attribués */}
                    {product.trackingMode === 'SERIALIZED' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1.5 border border-slate-200">
                        <div className="text-[11px] font-mono text-slate-700">
                          {line.serialNumbers.length > 0 ? (
                            <span>S/N : {line.serialNumbers.join(', ')}</span>
                          ) : (
                            <span className="text-red-600 font-sans font-semibold">
                              Aucun S/N / IMEI sélectionné !
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSerialPickerProduct(product);
                            setSerialPickerLineId(line.lineId);
                            setSelectedSerialsTemp([...line.serialNumbers]);
                            setSerialSearch('');
                          }}
                          className={`text-[11px] font-semibold underline ${
                            needsSerial ? 'text-red-700' : 'text-slate-700'
                          }`}
                        >
                          Choisir S/N ({line.serialNumbers.length})
                        </button>
                      </div>
                    )}

                    {/* Prix négocié + Quantité + Total ligne */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor={`price-${line.lineId}`}
                          className="text-[11px] text-slate-500"
                        >
                          Prix:
                        </label>
                        <input
                          id={`price-${line.lineId}`}
                          type="number"
                          step={1}
                          value={line.unitPrice}
                          onChange={(e) => handlePriceChangeRequest(line, e.target.value)}
                          className={`w-28 rounded-md border px-2 py-1 font-mono text-xs font-semibold tabular-nums focus:outline-none ${
                            line.overrideApprovedBy
                              ? 'border-amber-400 bg-amber-50 text-amber-900'
                              : 'border-slate-300 bg-white text-slate-900 focus:border-slate-900'
                          }`}
                        />
                      </div>

                      {product.trackingMode === 'QUANTITY' ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Diminuer quantité ${product.name}`}
                            onClick={() =>
                              setLines((prev) =>
                                prev
                                  .map((l) =>
                                    l.lineId === line.lineId
                                      ? { ...l, quantity: l.quantity - 1 }
                                      : l
                                  )
                                  .filter((l) => l.quantity > 0)
                              )
                            }
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-bold">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Augmenter quantité ${product.name}`}
                            onClick={() =>
                              setLines((prev) =>
                                prev.map((l) =>
                                  l.lineId === line.lineId && l.quantity < stock.totalAvailable
                                    ? { ...l, quantity: l.quantity + 1 }
                                    : l
                                )
                              )
                            }
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-xs text-slate-500">
                          Qté: {line.quantity}
                        </span>
                      )}

                      <div className="font-mono text-xs font-bold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatFCFA(line.unitPrice * line.quantity)}
                      </div>
                    </div>

                    {line.overrideApprovedBy && (
                      <div className="flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Dérogation plancher approuvée ({line.overrideApprovedBy})
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Remise globale + Promo + Fidélité + TVA + Totaux + Actions */}
          <div className="border-t border-slate-200 p-4 space-y-2.5 bg-slate-50/50 rounded-b-xl">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="pos-global-discount" className="text-slate-600 font-medium">
                Remise globale (FCFA)
              </label>
              <input
                id="pos-global-discount"
                type="number"
                min={0}
                step={1}
                value={globalDiscount}
                onChange={(e) => setGlobalDiscount(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-right font-mono text-xs font-semibold text-slate-900"
              />
            </div>

            {/* Code Promo (Module 15) */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label="Code promo"
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                  placeholder="Code promo (ex : DREAMVIP10)"
                  className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900 uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyPromoCode}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  Appliquer
                </button>
              </div>
              {promoError && <p className="text-[11px] text-red-600 font-medium">{promoError}</p>}
              {promoDiscountFCFA > 0 && appliedPromoEval && (
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700">
                  <span>Promo {appliedPromoEval.promo.promoCode || appliedPromoEval.promo.name}</span>
                  <span className="font-mono">-{formatFCFA(promoDiscountFCFA)}</span>
                </div>
              )}
            </div>

            {/* Points Fidélité Client (Module 18) */}
            {loyaltySettings.enabled &&
              selectedCustomer &&
              (selectedCustomer.loyaltyPoints || 0) > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5 text-emerald-900">
                    <Gift className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                    <span>
                      <strong>{selectedCustomer.loyaltyPoints} pts</strong> (
                      {formatFCFA(
                        (selectedCustomer.loyaltyPoints || 0) *
                          loyaltySettings.fcfaValuePerPoint
                      )}
                      )
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRedeemLoyalty((v) => !v)}
                    className={`rounded px-2 py-0.5 font-bold whitespace-nowrap ${
                      redeemLoyalty
                        ? 'bg-emerald-700 text-white'
                        : 'border border-emerald-400 bg-white text-emerald-800'
                    }`}
                  >
                    {redeemLoyalty ? 'Points appliqués ✓' : 'Utiliser points'}
                  </button>
                </div>
              )}

            {/* Option TVA Cameroun 19,25% (Module 19) */}
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Percent className="h-3.5 w-3.5 text-slate-500" />
                  Facture avec TVA (19,25%)
                </span>
                <input
                  type="checkbox"
                  checked={vatEnabled}
                  onChange={(e) => setVatEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
              </label>

              {vatEnabled && (
                <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={customerNiu}
                      onChange={(e) => setCustomerNiu(e.target.value)}
                      placeholder="NIU Client (B2B)"
                      className="rounded border border-slate-300 px-2 py-1 font-mono text-[11px]"
                    />
                    <input
                      type="text"
                      value={customerRccm}
                      onChange={(e) => setCustomerRccm(e.target.value)}
                      placeholder="RCCM Client"
                      className="rounded border border-slate-300 px-2 py-1 font-mono text-[11px]"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>Total HT</span>
                    <span className="font-mono">{formatFCFA(vatCalc.totalHT)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>TVA (19,25%)</span>
                    <span className="font-mono">{formatFCFA(vatCalc.vatAmount)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
              <span className="text-sm font-bold text-slate-900">
                {vatEnabled ? 'TOTAL TTC À PAYER' : 'TOTAL À PAYER'}
              </span>
              <span className="font-mono text-xl font-extrabold tabular-nums text-emerald-700">
                {formatFCFA(finalGrandTotal)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={lines.length === 0}
                onClick={() => setParkModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <PauseCircle className="h-4 w-4" />
                Attente (F4)
              </button>
              <button
                type="button"
                disabled={lines.length === 0}
                onClick={handleSaveProforma}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                Proforma / Devis
              </button>
            </div>

            <button
              type="button"
              disabled={lines.length === 0}
              onClick={() => openPaymentDialog('VENTE')}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <CreditCard className="h-4 w-4" />
              Encaisser / Crédit / Acompte (F9)
            </button>
          </div>
        </div>
      </div>

      {/* MODALE SÉLECTION NUMÉRO DE SÉRIE / IMEI */}
      {serialPickerProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="serial-picker-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="serial-picker-title" className="text-base font-bold text-slate-900">
                  Sélection obligatoire N° de Série / IMEI
                </h2>
                <p className="text-xs text-slate-500">{serialPickerProduct.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSerialPickerProduct(null)}
                aria-label="Fermer sélecteur de série"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <input
                type="text"
                value={serialSearch}
                onChange={(e) => setSerialSearch(e.target.value)}
                placeholder="Scanner ou filtrer un numéro de série / IMEI..."
                autoFocus
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />

              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                {state.serialUnits
                  .filter(
                    (u) =>
                      u.productId === serialPickerProduct.id &&
                      u.status === 'EN_STOCK' &&
                      u.serialNumber.toLowerCase().includes(serialSearch.trim().toLowerCase())
                  )
                  .map((unit) => {
                    const checked = selectedSerialsTemp.includes(unit.serialNumber);
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => {
                          setSelectedSerialsTemp((prev) =>
                            checked
                              ? prev.filter((s) => s !== unit.serialNumber)
                              : [...prev, unit.serialNumber]
                          );
                        }}
                        className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors ${
                          checked ? 'bg-emerald-50 text-emerald-950' : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            {unit.serialNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Emplacement :{' '}
                            {unit.location === 'BOUTIQUE' ? 'Boutique Ancien 3ème' : 'Dépôt / Magasin'}
                            {unit.batchRef ? ` · Lot ${unit.batchRef}` : ''}
                          </div>
                        </div>
                        <div
                          className={`flex h-5 w-5 items-center justify-center rounded border ${
                            checked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </div>
                      </button>
                    );
                  })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-medium text-slate-600">
                  {selectedSerialsTemp.length} unité(s) sélectionnée(s)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSerialPickerProduct(null)}
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={confirmSerialSelection}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Confirmer la sélection
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE PAIEMENT MIXTE / CRÉDIT / ACOMPTE */}
      {paymentOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="payment-modal-title" className="text-base font-bold text-slate-900">
                  Encaissement &amp; Règlement Mixte
                </h2>
                <p className="text-xs text-slate-500">
                  Net à payer :{' '}
                  <strong className="font-mono text-slate-900">
                    {formatFCFA(finalGrandTotal)}
                  </strong>
                  {vatEnabled && (
                    <span className="ml-2 font-mono text-[11px] text-slate-600">
                      (HT {formatFCFA(vatCalc.totalHT)} + TVA {formatFCFA(vatCalc.vatAmount)})
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentOpen(false)}
                aria-label="Fermer l'encaissement"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCheckout} className="p-5 space-y-4">
              {/* Type de vente */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mode de transaction
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['VENTE', 'Comptant (Soldé)', 'Paiement intégral immédiat'],
                      ['CREDIT', 'Vente à Crédit', 'Le client part avec l’article'],
                      ['ACOMPTE', 'Réservation / Acompte', 'Article bloqué jusqu’à solde'],
                    ] as [SaleType, string, string][]
                  ).map(([mode, title, desc]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setSaleMode(mode);
                        setCheckoutError('');
                      }}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        saleMode === mode
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{title}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          saleMode === mode ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Client & Échéance obligatoires pour Crédit / Acompte */}
              {(saleMode === 'CREDIT' || saleMode === 'ACOMPTE') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <div>
                    <label
                      htmlFor="pay-customer-select"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      Client obligatoire *
                    </label>
                    <select
                      id="pay-customer-select"
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      required
                    >
                      <option value="">-- Sélectionner un client --</option>
                      {state.customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="pay-due-date"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      Date d&apos;échéance *
                    </label>
                    <input
                      id="pay-due-date"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Module 14 : Appliquer une Reprise / Troc */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="pos-tradein-select"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                  >
                    <Repeat className="h-3.5 w-3.5 text-emerald-700" />
                    Appliquer une Reprise / Troc (déduit du total)
                  </label>
                  {selectedTradeIn && (
                    <span className="font-mono text-xs font-bold text-emerald-700">
                      -{formatFCFA(tradeInCalc.deduction)}
                    </span>
                  )}
                </div>
                <select
                  id="pos-tradein-select"
                  value={selectedTradeInId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedTradeInId(nextId);
                    const tr = availableTradeIns.find((x) => x.id === nextId);
                    const nextNet = calculateNetAfterTradeIn(
                      vatCalc.totalTTC,
                      tr ? tr.agreedValueFCFA : 0
                    ).netPayable;
                    if (saleMode === 'VENTE') {
                      setPaymentRows([
                        { id: `pay-${Date.now()}`, method: 'ESPECES', amount: nextNet },
                      ]);
                    }
                  }}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="">-- Aucune reprise appliquée --</option>
                  {availableTradeIns.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.reference} · {tr.brand} {tr.deviceModel} ({tr.sellerFullName}) — Valeur{' '}
                      {formatFCFA(tr.agreedValueFCFA)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Module 13 : Livraison / Installation requise */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Truck className="h-3.5 w-3.5 text-slate-600" />
                    Livraison / Installation requise (Gros électroménager, Split, TV 55&quot;+)
                  </span>
                  <input
                    type="checkbox"
                    checked={deliveryRequired}
                    onChange={(e) => setDeliveryRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                </label>

                {deliveryRequired && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Quartier (Douala)
                      </label>
                      <input
                        type="text"
                        value={delivQuartier}
                        onChange={(e) => setDelivQuartier(e.target.value)}
                        placeholder="Bonapriso, Makepe, Logpom..."
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Repère exact
                      </label>
                      <input
                        type="text"
                        value={delivLandmark}
                        onChange={(e) => setDelivLandmark(e.target.value)}
                        placeholder="Carrefour, pharmacie..."
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Tél destinataire
                      </label>
                      <input
                        type="text"
                        value={delivPhone}
                        onChange={(e) => setDelivPhone(e.target.value)}
                        placeholder="+237 6..."
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Date &amp; Créneau
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="date"
                          value={delivDate}
                          onChange={(e) => setDelivDate(e.target.value)}
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[11px]"
                        />
                        <select
                          value={delivSlot}
                          onChange={(e) => setDelivSlot(e.target.value)}
                          className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1 text-[11px]"
                        >
                          <option value="09h - 12h">09h - 12h</option>
                          <option value="12h - 15h">12h - 15h</option>
                          <option value="15h - 18h">15h - 18h</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Transport &amp; Pose
                      </label>
                      <div className="flex gap-1">
                        <select
                          value={delivMode}
                          onChange={(e) => setDelivMode(e.target.value as DeliveryMode)}
                          className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1 text-[11px]"
                        >
                          <option value="Moto">Moto</option>
                          <option value="Tricycle / Cargot">Tricycle / Cargot</option>
                          <option value="Camionnette">Camionnette</option>
                        </select>
                        <select
                          value={delivInstallType}
                          onChange={(e) => setDelivInstallType(e.target.value)}
                          className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1 text-[11px]"
                        >
                          <option value="Livraison simple">Livraison simple</option>
                          <option value="Pose Split Climatiseur">Pose Split AC</option>
                          <option value="Fixation Murale TV">Fixation TV</option>
                          <option value="Mise en service Frigo">Mise en service</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Facturation frais
                      </label>
                      <select
                        value={delivBillingMode}
                        onChange={(e) => setDelivBillingMode(e.target.value as FeeBillingMode)}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="FACTURE_CLIENT">Facturé au client</option>
                        <option value="PAIEMENT_LIVRAISON">Payé à la livraison</option>
                        <option value="OFFERT_BOUTIQUE">Offert (charge boutique)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Frais Livraison (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={delivFee}
                        onChange={(e) => setDelivFee(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        Frais Pose (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={delivInstallFee}
                        onChange={(e) =>
                          setDelivInstallFee(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        COD à encaisser / Livreur
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={delivCodAmount}
                          onChange={(e) =>
                            setDelivCodAmount(Math.max(0, Number(e.target.value) || 0))
                          }
                          placeholder="COD FCFA"
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[11px]"
                        />
                        <input
                          type="text"
                          value={delivAssignedTo}
                          onChange={(e) => setDelivAssignedTo(e.target.value)}
                          placeholder="Chauffeur"
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Lignes de paiements mixtes */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Ventilation des paiements (Espèces, MoMo, OM, Virement)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentRows((prev) => [
                        ...prev,
                        {
                          id: `pay-${Date.now()}-${prev.length}`,
                          method: 'MOMO',
                          amount: Math.max(0, finalGrandTotal - totalTendered),
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter un mode de paiement
                  </button>
                </div>

                {paymentRows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Mode #{idx + 1}
                      </label>
                      <select
                        value={row.method}
                        onChange={(e) =>
                          setPaymentRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, method: e.target.value as PaymentMethod }
                                : r
                            )
                          )
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-900"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Montant (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={row.amount}
                        onChange={(e) =>
                          setPaymentRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, amount: Math.max(0, Number(e.target.value) || 0) }
                                : r
                            )
                          )
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {row.method === 'ESPECES' ? 'Note (optionnel)' : 'ID Transaction / N° Expéditeur'}
                      </label>
                      <input
                        type="text"
                        value={row.txRef || ''}
                        onChange={(e) =>
                          setPaymentRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, txRef: e.target.value } : r
                            )
                          )
                        }
                        placeholder={
                          row.method === 'MOMO'
                            ? 'Ex: MOMO-88412 / 677...'
                            : row.method === 'OM'
                            ? 'Ex: OM-49102 / 699...'
                            : 'Référence...'
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {paymentRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentRows((prev) => prev.filter((r) => r.id !== row.id))
                          }
                          aria-label="Supprimer ligne paiement"
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* Boutons rapides coupures FCFA (ajoutent au 1er paiement espèces) */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-medium text-slate-500 mr-1">
                    Coupures rapides FCFA :
                  </span>
                  {POS_QUICK_BILLS.map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() => {
                        setPaymentRows((prev) => {
                          const cashIdx = prev.findIndex((r) => r.method === 'ESPECES');
                          if (cashIdx >= 0) {
                            return prev.map((r, i) =>
                              i === cashIdx ? { ...r, amount: r.amount + bill } : r
                            );
                          }
                          return [
                            ...prev,
                            { id: `pay-${Date.now()}`, method: 'ESPECES', amount: bill },
                          ];
                        });
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      +{formatFCFA(bill).replace(' FCFA', '')}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentRows([
                        { id: `pay-${Date.now()}`, method: 'ESPECES', amount: finalGrandTotal },
                      ])
                    }
                    className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Montant exact
                  </button>
                </div>
              </div>

              {/* Récapitulatif Calculatrice Rendu Monnaie / Solde */}
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-900 p-3.5 text-white">
                <div>
                  <div className="text-[11px] text-slate-400">Total encaissé</div>
                  <div className="font-mono text-base font-bold tabular-nums">
                    {formatFCFA(totalTendered)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Rendu monnaie</div>
                  <div className="font-mono text-base font-bold tabular-nums text-emerald-400">
                    {formatFCFA(changeDue)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Reste à payer</div>
                  <div
                    className={`font-mono text-base font-bold tabular-nums ${
                      remainingDue > 0 ? 'text-amber-400' : 'text-slate-300'
                    }`}
                  >
                    {formatFCFA(remainingDue)}
                  </div>
                </div>
              </div>

              {checkoutError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {checkoutError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Valider &amp; Émettre la Facture
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE METTRE EN ATTENTE */}
      {parkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-slate-900">Mettre la vente en attente</h2>
            <form onSubmit={handleParkSubmit} className="space-y-3">
              <div>
                <label htmlFor="park-label-input" className="block text-xs font-medium text-slate-700 mb-1">
                  Nom du client ou note de rappel
                </label>
                <input
                  id="park-label-input"
                  type="text"
                  value={parkLabel}
                  onChange={(e) => setParkLabel(e.target.value)}
                  placeholder="Ex : Monsieur chemise bleue (retrait MoMo)"
                  autoFocus
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setParkModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Mettre en attente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE LISTE DES PANIERS EN ATTENTE */}
      {parkedListOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Paniers mis en attente ({state.parkedCarts.length})
              </h2>
              <button
                type="button"
                onClick={() => setParkedListOpen(false)}
                aria-label="Fermer les paniers en attente"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {state.parkedCarts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Aucun panier en attente actuellement.
                </p>
              ) : (
                state.parkedCarts.map((pc) => {
                  const sub = calculateCartTotals(pc.lines, pc.globalDiscount).grandTotal;
                  return (
                    <div key={pc.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">{pc.label}</div>
                        <div className="text-[11px] text-slate-500">
                          {pc.lines.length} article(s) ·{' '}
                          <span className="font-mono font-semibold">{formatFCFA(sub)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLines(pc.lines);
                            setGlobalDiscount(pc.globalDiscount);
                            setCustomerId(pc.customerId || '');
                            setBrokerName(pc.brokerName || '');
                            setBrokerCommission(pc.brokerCommissionFCFA || 0);
                            removeParkedCart(pc.id);
                            setParkedListOpen(false);
                          }}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Reprendre
                        </button>
                        <button
                          type="button"
                          onClick={() => removeParkedCart(pc.id)}
                          aria-label={`Supprimer panier ${pc.label}`}
                          className="rounded-md p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALE CRÉATION RAPIDE CLIENT */}
      {quickCusOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Nouveau Client Comptoir</h2>
              <button
                type="button"
                onClick={() => setQuickCusOpen(false)}
                aria-label="Fermer création client"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleQuickCreateCustomer} className="space-y-3">
              <div>
                <label htmlFor="qc-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nom complet / Société *
                </label>
                <input
                  id="qc-name"
                  type="text"
                  required
                  value={newCusName}
                  onChange={(e) => setNewCusName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qc-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Téléphone / WhatsApp *
                  </label>
                  <input
                    id="qc-phone"
                    type="tel"
                    required
                    value={newCusPhone}
                    onChange={(e) => setNewCusPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="qc-quartier" className="block text-xs font-medium text-slate-700 mb-1">
                    Quartier / Adresse
                  </label>
                  <input
                    id="qc-quartier"
                    type="text"
                    value={newCusQuartier}
                    onChange={(e) => setNewCusQuartier(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="qc-cni" className="block text-xs font-medium text-slate-700 mb-1">
                  N° CNI (optionnel — recommandé pour crédit)
                </label>
                <input
                  id="qc-cni"
                  type="text"
                  value={newCusCni}
                  onChange={(e) => setNewCusCni(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickCusOpen(false)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Enregistrer client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE APPROBATION PIN GÉRANT (Prix Plancher ou Ouverture Tiroir) */}
      <ManagerOverrideModal
        open={overrideRequest !== null}
        title={
          overrideRequest?.kind === 'DRAWER'
            ? 'Ouverture du tiroir-caisse sans vente'
            : 'Dérogation sous le Prix Plancher'
        }
        description={
          overrideRequest?.kind === 'DRAWER'
            ? "L'ouverture manuelle du tiroir sans encaissement nécessite l'approbation du Gérant ou du Patron."
            : `Le prix proposé (${formatFCFA(overrideRequest?.requestedPrice ?? 0)}) pour ${
                overrideRequest?.productName
              } est inférieur au Prix Plancher autorisé (${formatFCFA(
                overrideRequest?.floorPrice ?? 0
              )}). Saisissez un code PIN Gérant/Patron.`
        }
        onCancel={() => setOverrideRequest(null)}
        onApprove={handleOverrideApprove}
      />

      {/* APERÇU FACTURE / TICKET APRÈS VALIDATION */}
      <ReceiptModal
        sale={completedSale}
        settings={state.settings}
        onClose={() => setCompletedSale(null)}
      />
    </div>
  );
}
