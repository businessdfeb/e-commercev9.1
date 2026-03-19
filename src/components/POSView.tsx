import React, { useEffect, useMemo, useRef, useState } from 'react';
import { 
  Search, ShoppingCart, Trash2, Plus, Minus, CreditCard, Printer, 
  User, Clock, Wifi, Lock, PauseCircle, Tag, X, 
  CheckCircle, Banknote, QrCode, Smartphone, ShoppingBag,
  Activity, Download, Settings
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import Barcode from 'react-barcode';
import html2canvas from 'html2canvas';
import { motion, AnimatePresence } from 'framer-motion';
import { Product, Customer } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { clearApiCache } from '../utils/apiCache';
import { notifyOfflineConflictInvalidated } from '../utils/offlineConflictEvents';

import { useProducts } from './ProductContext';
import { useCustomers } from './CustomerContext';
import { useOrders } from './OrderContext';
import type { AuthUser } from '../utils/auth';

type PosCartItem = {
  product: Product;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  variantId?: string;
  serialNumbers?: string[];
};

type HeldOrder = {
  id: string;
  cart: PosCartItem[];
  customer: Customer | null;
  time: string;
};

type PricingQuote = {
  subtotal: number;
  shippingFee: number;
  tax: number;
  taxRate: number;
  discount: number;
  manualDiscount: {
    type: 'percentage' | 'fixed';
    value: number;
    amount: number;
  };
  couponDiscount: number;
  couponCode: string;
  pointsRedeemed: number;
  total: number;
};

interface POSViewProps {
  user?: AuthUser | null;
}

const POS_REGISTER_STORAGE_KEY = 'prostore_pos_register_label';
const POS_HELD_ORDERS_PREFIX = 'prostore_pos_held_orders';

const createTransactionId = () => `TRX-${Math.floor(Math.random() * 1000000).toString().padStart(6, '0')}`;
const roundCurrency = (value: number) => Math.round(value * 100) / 100;

const getStoredRegisterLabel = () => localStorage.getItem(POS_REGISTER_STORAGE_KEY) || 'Register 1';

const getCartItemUnitPrice = (item: PosCartItem) => {
  const basePrice = item.product.flashSalePrice || item.product.price;
  if (!item.variantId || !item.product.variants) {
    return basePrice;
  }

  const variant = item.product.variants.find(v => v.id === item.variantId);
  return basePrice + Number(variant?.price_modifier || 0);
};

export default function POSView({ user }: POSViewProps) {
  const { t } = useLanguage();
  const { products, refreshProducts } = useProducts();
  const { customers } = useCustomers();
  const { addOrder } = useOrders();
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [currentShift, setCurrentShift] = useState<any>(null);
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [shiftFormData, setShiftFormData] = useState({ starting_cash: 0, notes: '' });
  const [isClosingShift, setIsClosingShift] = useState(false);
  const [closingFormData, setClosingFormData] = useState({ actual_cash: 0, notes: '' });
  const [receiptWidth, setReceiptWidth] = useState<'80mm' | '58mm'>('80mm');
  const [selectedProductForVariant, setSelectedProductForVariant] = useState<Product | null>(null);
  const [discount, setDiscount] = useState({ type: 'percentage', value: 0 });
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [discountInput, setDiscountInput] = useState({ type: 'percentage', value: 0 });
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [pricingQuote, setPricingQuote] = useState<PricingQuote>({
    subtotal: 0,
    shippingFee: 0,
    tax: 0,
    taxRate: 7,
    discount: 0,
    manualDiscount: { type: 'percentage', value: 0, amount: 0 },
    couponDiscount: 0,
    couponCode: '',
    pointsRedeemed: 0,
    total: 0,
  });
  const [pricingError, setPricingError] = useState('');
  const [isPricingLoading, setIsPricingLoading] = useState(false);
  const [cashTendered, setCashTendered] = useState<number | ''>('');
  const [offlineConflicts, setOfflineConflicts] = useState<any[]>([]);
  const [isConflictReviewOpen, setIsConflictReviewOpen] = useState(false);
  const [activeConflictId, setActiveConflictId] = useState<string | null>(null);
  const [conflictSerialInputs, setConflictSerialInputs] = useState<Record<string, string>>({});
  const [conflictHistory, setConflictHistory] = useState<any[]>([]);
  const [isConflictHistoryLoading, setIsConflictHistoryLoading] = useState(false);
  const [conflictHistoryError, setConflictHistoryError] = useState('');
  const [isHeldOrdersPanelOpen, setIsHeldOrdersPanelOpen] = useState(false);
  const [isSerialModalOpen, setIsSerialModalOpen] = useState(false);
  const [currentSerialItemIndex, setCurrentSerialItemIndex] = useState<number | null>(null);
  const [serialInput, setSerialInput] = useState('');
  
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [registerLabel, setRegisterLabel] = useState(getStoredRegisterLabel());
  const registerLabelRef = useRef(getStoredRegisterLabel());
  const heldOrdersStorageKeyRef = useRef(`${POS_HELD_ORDERS_PREFIX}_${user?.id || 'guest'}_${registerLabelRef.current}`);
  
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const lastReceiptRef = useRef<HTMLDivElement>(null);
  
  // Global Barcode Scanner Detection
  const barcodeBuffer = useRef('');
  const lastKeyTime = useRef(Date.now());

  // Connectivity & Syncing
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncOfflineOrders();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial sync check
    if (navigator.onLine) {
      void syncOfflineOrders();
    }

    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    setTransactionId(createTransactionId());
    void checkShift();
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    registerLabelRef.current = registerLabel.trim() || 'Register 1';
    localStorage.setItem(POS_REGISTER_STORAGE_KEY, registerLabelRef.current);
  }, [registerLabel]);

  useEffect(() => {
    heldOrdersStorageKeyRef.current = `${POS_HELD_ORDERS_PREFIX}_${user?.id || 'guest'}_${registerLabelRef.current}`;
    try {
      const rawHeldOrders = localStorage.getItem(heldOrdersStorageKeyRef.current);
      if (!rawHeldOrders) {
        setHeldOrders([]);
        return;
      }

      const parsed = JSON.parse(rawHeldOrders) as HeldOrder[];
      setHeldOrders(Array.isArray(parsed) ? parsed : []);
    } catch {
      setHeldOrders([]);
    }
  }, [registerLabel, user?.id]);

  useEffect(() => {
    localStorage.setItem(heldOrdersStorageKeyRef.current, JSON.stringify(heldOrders));
  }, [heldOrders]);

  useEffect(() => {
    void checkShift();
  }, [registerLabel]);

  const syncOfflineOrders = async () => {
    try {
      const { offlineStore } = await import('../utils/offlineStore');
      const queuedOrders = await offlineStore.getQueuedOrders();
      setOfflineConflicts(queuedOrders.filter((entry) => entry.status === 'conflict'));
      
      if (queuedOrders.length === 0) return;
      
      setIsSyncing(true);
      const token = localStorage.getItem('prostore_token');
      
      for (const queued of queuedOrders) {
        if (queued.status === 'conflict') {
          continue;
        }

        try {
          const res = await fetch('/api/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify(queued.data)
          });
          
          if (res.ok) {
            await offlineStore.removeQueuedOrder(queued.id);
          } else {
            const errorText = await res.text();
            if (res.status === 400 || res.status === 409) {
              await offlineStore.markOrderConflict(queued.id, errorText || 'Stock or serial conflict detected during sync.');
            } else {
              await offlineStore.markOrderRetry(queued.id, errorText || 'Unable to sync queued order.');
            }
          }
        } catch (err) {
          console.error(`Failed to sync order ${queued.id}:`, err);
          await offlineStore.markOrderRetry(queued.id, err instanceof Error ? err.message : 'Network error during sync.');
        }
      }
      const refreshedQueue = await offlineStore.getQueuedOrders();
      setOfflineConflicts(refreshedQueue.filter((entry) => entry.status === 'conflict'));
      setIsSyncing(false);
    } catch (err) {
      console.error('Sync error:', err);
      setIsSyncing(false);
    }
  };

  const openConflictReview = (conflictId?: string) => {
    const nextId = conflictId || offlineConflicts[0]?.id || null;
    setActiveConflictId(nextId);
    if (nextId) {
      const conflict = offlineConflicts.find((entry) => entry.id === nextId);
      if (conflict?.data?.items) {
        const nextInputs: Record<string, string> = {};
        conflict.data.items.forEach((item: any, index: number) => {
          if (item.serialNumbers?.length) {
            nextInputs[`${nextId}:${index}`] = item.serialNumbers.join(', ');
          }
        });
        setConflictSerialInputs(nextInputs);
      }
    }
    setIsConflictReviewOpen(true);
  };

  const loadConflictHistory = async (conflict: any | null) => {
    if (!conflict?.data?.id) {
      setConflictHistory([]);
      setConflictHistoryError('');
      return;
    }
    try {
      setIsConflictHistoryLoading(true);
      setConflictHistoryError('');
      const token = localStorage.getItem('prostore_token');
      const params = new URLSearchParams({ order_id: conflict.data.id });
      const res = await fetch(`/api/offline-conflicts/history?${params.toString()}`, {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        }
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const rows = await res.json();
      setConflictHistory(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error('Unable to load conflict history:', error);
      setConflictHistory([]);
      setConflictHistoryError('Unable to load conflict history right now.');
    } finally {
      setIsConflictHistoryLoading(false);
    }
  };

  const logConflictAction = async (actionType: 'retry' | 'cancel' | 'remap', conflict: any, options?: { serialNumbers?: string[]; notes?: string }) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const response = await fetch('/api/offline-conflicts/history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          orderId: conflict?.data?.id || conflict?.id,
          conflictId: conflict?.id,
          actionType,
          registerLabel: conflict?.data?.registerLabel || registerLabelRef.current,
          serialNumbers: options?.serialNumbers || [],
          notes: options?.notes || '',
        }),
      });
      if (response.ok) {
        clearApiCache('/api/offline-conflicts/history');
        clearApiCache('/api/analytics/offline-conflicts');
        notifyOfflineConflictInvalidated();
      }
    } catch (error) {
      console.error('Unable to log offline conflict action:', error);
    }
  };

  const cancelConflictOrder = async (conflictId: string) => {
    const conflict = offlineConflicts.find((entry) => entry.id === conflictId);
    const { offlineStore } = await import('../utils/offlineStore');
    await offlineStore.removeQueuedOrder(conflictId);
    if (conflict) {
      await logConflictAction('cancel', conflict, {
        notes: 'Removed queued order from offline conflict review.',
      });
    }
    const remaining = offlineConflicts.filter((entry) => entry.id !== conflictId);
    setOfflineConflicts(remaining);
    setActiveConflictId(remaining[0]?.id || null);
    setConflictHistory([]);
    if (remaining.length === 0) {
      setIsConflictReviewOpen(false);
    }
  };

  const retryConflictOrder = async (conflictId: string) => {
    const conflict = offlineConflicts.find((entry) => entry.id === conflictId);
    const { offlineStore } = await import('../utils/offlineStore');
    await offlineStore.markOrderRetry(conflictId, '');
    if (conflict) {
      await logConflictAction('retry', conflict, {
        notes: 'Queued order for another sync attempt.',
      });
    }
    await syncOfflineOrders();
    const refreshed = await offlineStore.getQueuedOrders();
    const remainingConflicts = refreshed.filter((entry) => entry.status === 'conflict');
    setOfflineConflicts(remainingConflicts);
    setActiveConflictId(remainingConflicts[0]?.id || null);
    await loadConflictHistory(remainingConflicts[0] || null);
    if (remainingConflicts.length === 0) {
      setIsConflictReviewOpen(false);
    }
  };

  const remapConflictSerials = async (conflictId: string) => {
    const conflict = offlineConflicts.find((entry) => entry.id === conflictId);
    if (!conflict?.data?.items) return;

    const { offlineStore } = await import('../utils/offlineStore');
    await offlineStore.updateQueuedOrder(conflictId, (order) => ({
      ...order,
      status: 'queued',
      lastError: '',
      data: {
        ...order.data,
        items: (order.data.items || []).map((item: any, index: number) => {
          const key = `${conflictId}:${index}`;
          const serialText = conflictSerialInputs[key];
          if (!serialText) return item;
          return {
            ...item,
            serialNumbers: serialText
              .split(',')
              .map((value) => value.trim())
              .filter(Boolean),
          };
        }),
      },
    }));

    const remappedSerials = (conflict.data.items || []).flatMap((item: any, index: number) => {
      const key = `${conflictId}:${index}`;
      const serialText = conflictSerialInputs[key];
      if (!serialText) return [];
      return serialText
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    });
    await logConflictAction('remap', conflict, {
      serialNumbers: remappedSerials,
      notes: 'Updated serial assignments before retrying sync.',
    });

    await syncOfflineOrders();
    const refreshed = await offlineStore.getQueuedOrders();
    const remainingConflicts = refreshed.filter((entry) => entry.status === 'conflict');
    setOfflineConflicts(remainingConflicts);
    setActiveConflictId(remainingConflicts[0]?.id || null);
    await loadConflictHistory(remainingConflicts[0] || null);
    if (remainingConflicts.length === 0) {
      setIsConflictReviewOpen(false);
    }
  };

  const checkShift = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      const params = new URLSearchParams({ register: registerLabelRef.current });
      const res = await fetch(`/api/shifts/current?${params.toString()}`, {
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (!res.ok) {
        console.error('Failed to check shift:', await res.text());
        setIsShiftModalOpen(true);
        return;
      }
      const text = await res.text();
      const data = text ? JSON.parse(text) : null;
      setCurrentShift(data);
      if (!data) setIsShiftModalOpen(true);
    } catch (err) {
      console.error('Error checking shift:', err);
    }
  };

  const openShift = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/shifts/open', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          ...shiftFormData,
          registerLabel: registerLabelRef.current,
        })
      });
      if (res.ok) {
        await checkShift();
        setIsShiftModalOpen(false);
      } else {
        const errorText = await res.text();
        let errorMessage = 'Failed to open shift';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          errorMessage = errorText || errorMessage;
        }
        alert(errorMessage);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const closeShift = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/shifts/close', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          ...closingFormData,
          registerLabel: registerLabelRef.current,
        })
      });
      if (res.ok) {
        setHeldOrders([]);
        setCurrentShift(null);
        setIsClosingShift(false);
        setIsShiftModalOpen(true);
      } else {
        const errorText = await res.text();
        let errorMessage = 'Failed to close shift';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          errorMessage = errorText || errorMessage;
        }
        alert(errorMessage);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const processBarcode = (code: string) => {
    // 1. Search main products
    let product = products.find(p => p.sku === code || p.id === code || p.barcode === code);
    let variant: any = null;

    // 2. If not found, search variants
    if (!product) {
      for (const p of products) {
        if (p.variants && Array.isArray(p.variants)) {
          const v = p.variants.find((v: any) => v.sku === code || v.id === code);
          if (v) {
            product = p;
            variant = v;
            break;
          }
        }
      }
    }

    if (product) {
      addToCart(product, variant);
      // Play beep sound
      const audio = new Audio('/beep.mp3'); 
      audio.play().catch(() => {});
    } else {
      alert(t('productNotFound') + ': ' + code);
    }
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      
      // Ignore if user is typing in the manual search input
      if (document.activeElement?.tagName === 'INPUT' && document.activeElement?.id !== 'barcode-scanner-input') {
        return;
      }

      const currentTimePoint = Date.now();
      if (currentTimePoint - lastKeyTime.current > 50) {
        barcodeBuffer.current = '';
      }
      lastKeyTime.current = currentTimePoint;

      if (e.key === 'Enter') {
        if (barcodeBuffer.current.length > 0) {
          e.preventDefault();
          processBarcode(barcodeBuffer.current);
          barcodeBuffer.current = '';
          setBarcodeInput('');
        }
      } else if (e.key.length === 1) {
        barcodeBuffer.current += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [products, isLocked]);

  useEffect(() => {
    if (barcodeInputRef.current) barcodeInputRef.current.focus();
  }, []);

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    processBarcode(barcodeInput.trim());
    setBarcodeInput('');
  };

  const addToCart = (product: Product, variant?: any) => {
    // Check if product has variants but no variant is selected
    if (!variant && product.variants && product.variants.length > 0) {
      setSelectedProductForVariant(product);
      return;
    }

    // Check stock
    const stock = variant ? variant.stock : product.stock;
    
    if (stock <= 0) {
      alert(t('outOfStock'));
      return;
    }

    setCart(prev => {
      // Check if item exists (matching product AND variant)
      const existing = prev.find(item => 
        item.product.id === product.id && 
        (variant?.id ? item.variantId === variant.id : 
          (item.selectedColor === (variant?.name === 'Color' ? variant.value : undefined) &&
           item.selectedSize === (variant?.name === 'Size' ? variant.value : undefined)))
      );

      if (existing) {
        if (existing.quantity + 1 > stock) {
          alert(t('insufficientStock'));
          return prev;
        }
        return prev.map(item => 
          item === existing
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      }
      
      const newColor = variant?.name === 'Color' ? variant.value : undefined;
      const newSize = variant?.name === 'Size' ? variant.value : undefined;

      const newItem = { 
        product, 
        quantity: 1,
        selectedColor: newColor,
        selectedSize: newSize,
        variantId: variant?.id,
        serialNumbers: []
      };

      if (product.requires_serial) {
        setCart(c => [...c, newItem]);
        setCurrentSerialItemIndex(prev => prev !== null ? prev : cart.length); // Next index
        setIsSerialModalOpen(true);
        return [...prev, newItem];
      }

      return [...prev, newItem];
    });
    setIsCartOpen(true);
  };

  const updateQuantity = (productId: string, delta: number, color?: string, size?: string, variantId?: string) => {
    setCart(prev => prev.map(item => {
      const isMatch = item.product.id === productId && 
        (variantId ? item.variantId === variantId : 
          (item.selectedColor === color && item.selectedSize === size));

      if (isMatch) {
        const product = products.find(p => p.id === productId);
        let stock = product?.stock || 0;

        // Find variant stock if applicable
        if (product?.variants && (variantId || color || size)) {
           const variant = product.variants.find((v: any) => 
             v.id === variantId ||
             (v.name === 'Color' && v.value === color) || 
             (v.name === 'Size' && v.value === size)
           );
           if (variant) stock = variant.stock;
        }

        const newQuantity = Math.max(1, item.quantity + delta);
        if (delta > 0 && newQuantity > stock) {
          alert(t('insufficientStock'));
          return item;
        }
        return { ...item, quantity: newQuantity };
      }
      return item;
    }));
  };

  const removeFromCart = (productId: string, color?: string, size?: string, variantId?: string) => {
    setCart(prev => prev.filter(item => !(
      item.product.id === productId && 
      (variantId ? item.variantId === variantId : 
        (item.selectedColor === color && item.selectedSize === size))
    )));
  };

  const holdOrder = () => {
    if (cart.length === 0) return;
    const newHeldOrder = {
      id: transactionId,
      cart: [...cart],
      customer: selectedCustomer,
      time: new Date().toISOString()
    };
    setHeldOrders(prev => [...prev, newHeldOrder]);
    setCart([]);
    setSelectedCustomer(null);
    setIsHeldOrdersPanelOpen(false);
    setTransactionId(createTransactionId());
    alert(t('orderHeldSuccess'));
  };

  const resumeOrder = (heldId: string) => {
    const held = heldOrders.find(o => o.id === heldId);
    if (held) {
      if (cart.length > 0 && !confirm(t('confirmResumeReplaceCart'))) return;
      setCart(held.cart);
      setSelectedCustomer(held.customer);
      setTransactionId(held.id);
      setHeldOrders(prev => prev.filter(o => o.id !== heldId));
      setIsHeldOrdersPanelOpen(false);
    }
  };

  const fallbackSubtotal = useMemo(() => cart.reduce((sum, item) => {
    let basePrice = item.product.flashSalePrice || item.product.price;
    let variantPrice = 0;
    if (item.variantId && item.product.variants) {
      const v = item.product.variants.find(v => v.id === item.variantId);
      if (v) variantPrice = v.price_modifier;
    }
    return sum + ((basePrice + variantPrice) * item.quantity);
  }, 0), [cart]);

  const getCartLineKey = (item: PosCartItem, index: number) => {
    const variantKey = item.variantId || item.selectedColor || item.selectedSize || 'default';
    const serialKey = item.serialNumbers?.join('|') || 'no-serials';
    return `${item.product.id}-${variantKey}-${serialKey}-${index}`;
  };

  useEffect(() => {
    const fetchPricingQuote = async () => {
      if (cart.length === 0) {
        setPricingQuote({
          subtotal: 0,
          shippingFee: 0,
          tax: 0,
          taxRate: 7,
          discount: 0,
          manualDiscount: { type: discount.type as 'percentage' | 'fixed', value: Number(discount.value) || 0, amount: 0 },
          couponDiscount: 0,
          couponCode: '',
          pointsRedeemed: 0,
          total: 0,
        });
        setPricingError('');
        return;
      }

      if (!isOnline) {
        const discountAmount = discount.type === 'percentage'
          ? fallbackSubtotal * ((Number(discount.value) || 0) / 100)
          : Number(discount.value) || 0;
        const discountedSubtotal = Math.max(0, fallbackSubtotal - discountAmount);
        setPricingQuote({
          subtotal: fallbackSubtotal,
          shippingFee: 0,
          tax: roundCurrency(discountedSubtotal * 0.07),
          taxRate: 7,
          discount: roundCurrency(discountAmount),
          manualDiscount: {
            type: discount.type as 'percentage' | 'fixed',
            value: Number(discount.value) || 0,
            amount: roundCurrency(discountAmount),
          },
          couponDiscount: 0,
          couponCode: '',
          pointsRedeemed: 0,
          total: roundCurrency(discountedSubtotal * 1.07),
        });
        setPricingError('Offline mode is using the last-known local pricing rules.');
        return;
      }

      try {
        setIsPricingLoading(true);
        setPricingError('');
        const token = localStorage.getItem('prostore_token');
        const res = await fetch('/api/orders/quote', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            customer_id: selectedCustomer?.id || 'guest',
            deliveryMethod: 'pickup',
            manualDiscount: discount,
            items: cart.map(item => ({
              id: item.product.id,
              quantity: item.quantity,
              selectedColor: item.selectedColor,
              selectedSize: item.selectedSize,
              variantId: item.variantId,
              serialNumbers: item.serialNumbers || [],
            })),
          }),
        });

        if (!res.ok) {
          const errorText = await res.text();
          throw new Error(errorText || 'Unable to calculate totals.');
        }

        const payload = await res.json();
        if (payload?.quote) {
          setPricingQuote(payload.quote as PricingQuote);
        }
      } catch (error: any) {
        setPricingError(error?.message || 'Unable to calculate pricing right now.');
      } finally {
        setIsPricingLoading(false);
      }
    };

    void fetchPricingQuote();
  }, [cart, discount, fallbackSubtotal, isOnline, selectedCustomer?.id]);

  const subtotal = pricingQuote.subtotal || fallbackSubtotal;
  const discountAmount = pricingQuote.discount || 0;
  const tax = pricingQuote.tax || 0;
  const total = pricingQuote.total || 0;
  const cashTenderedAmount = typeof cashTendered === 'number' ? cashTendered : 0;
  const changeDue = Math.max(0, cashTenderedAmount - total);
  const activeConflict = offlineConflicts.find((entry) => entry.id === activeConflictId) || null;

  useEffect(() => {
    if (!isConflictReviewOpen) return;
    void loadConflictHistory(activeConflict);
  }, [activeConflictId, isConflictReviewOpen]);

  const triggerPrint = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: 'Receipt',
    onAfterPrint: () => {
      setCart([]);
      setDiscount({ type: 'percentage', value: 0 });
      setSelectedCustomer(null);
      setIsPaymentModalOpen(false);
      setIsProcessing(false);
      setCashTendered('');
      setTransactionId(createTransactionId());
      setPricingError('');
      if (barcodeInputRef.current) barcodeInputRef.current.focus();
    }
  });

  const triggerLastPrint = useReactToPrint({
    contentRef: lastReceiptRef,
    documentTitle: 'Last Receipt',
  });

  const downloadReceipt = async () => {
    if (receiptRef.current) {
      try {
        const canvas = await html2canvas(receiptRef.current, {
          scale: 2,
          logging: false,
          useCORS: true,
          backgroundColor: '#ffffff'
        });
        
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `receipt-${transactionId}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        console.error('Error downloading receipt:', err);
        alert('Failed to download receipt');
      }
    }
  };

  const handleCheckout = async (method: string, options?: { cashTendered?: number; changeDue?: number }) => {
    if (cart.length === 0 || isProcessing) return;
    if (!currentShift) {
      alert('You must open a shift before processing orders.');
      setIsShiftModalOpen(true);
      return;
    }

    // Check for missing serial numbers
    const missingSerials = cart.find(item => item.product.requires_serial && (!item.serialNumbers || item.serialNumbers.length < item.quantity));
    if (missingSerials) {
      alert(`Serial numbers required for ${missingSerials.product.name}. Please scan ${missingSerials.quantity} serial(s).`);
      return;
    }

    setIsProcessing(true);

    const orderData = {
      customer_id: selectedCustomer?.id || 'guest',
      customer_name: selectedCustomer?.name || 'Guest',
      email: selectedCustomer?.email || '',
      phone: selectedCustomer?.phone || '',
      items: cart.map(item => ({
        id: item.product.id,
        name: item.product.name,
        price: item.product.flashSalePrice || item.product.price,
        quantity: item.quantity,
        category: item.product.category,
        selectedColor: item.selectedColor,
        selectedSize: item.selectedSize,
        variantId: item.variantId,
        serialNumbers: item.serialNumbers || []
      })),
      paymentMethod: method,
      deliveryMethod: 'pickup',
      shippingAddress: 'Store Pickup',
      note: 'POS Transaction',
      shift_id: currentShift?.id,
      registerLabel: registerLabelRef.current,
      manualDiscount: discount,
      total: total,
      subtotal: subtotal,
      tax: tax,
      taxRate: pricingQuote.taxRate,
      discount: discountAmount,
      cashTendered: options?.cashTendered,
      changeDue: options?.changeDue,
      id: transactionId
    };

    try {
      if (!isOnline) {
        // Queue order offline
        const { offlineStore } = await import('../utils/offlineStore');
        const offlineOrder = {
          ...orderData,
          id: transactionId,
          total,
          tax,
          taxRate: pricingQuote.taxRate,
          subtotal,
          discount: discountAmount,
          cashTendered: options?.cashTendered,
          changeDue: options?.changeDue,
          date: new Date(),
          is_offline: true
        };
        await offlineStore.queueOrder(offlineOrder);
        setLastOrder(offlineOrder);
        
        // Finalize locally
        setCart([]);
        setSelectedCustomer(null);
        setTransactionId(createTransactionId());
        setIsPaymentModalOpen(false);
        setIsProcessing(false);
        triggerPrint();
        return;
      }

      // Add order to context (now calls API)
      const newOrder = {
        ...orderData,
        id: transactionId,
        total,
        tax,
        taxRate: pricingQuote.taxRate,
        subtotal,
        discount: discountAmount,
        cashTendered: options?.cashTendered,
        changeDue: options?.changeDue,
        date: new Date()
      };
      setLastOrder(newOrder);
      await addOrder(orderData);
      
      // Refresh products to update stock
      await refreshProducts();
      
      triggerPrint();
    } catch (error: any) {
      console.error('Checkout error:', error);
      setIsProcessing(false);
      alert(`Checkout failed: ${error.message || 'Please try again.'}`);
    }
  };

  const categories = ['All', ...Array.from(new Set(products.map(p => p.category)))];

  const filteredProducts = products.filter(p => 
    (selectedCategory === 'All' || p.category === selectedCategory) &&
    (p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
     p.sku?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !unlockPassword.trim()) {
      setUnlockError('Enter your account password to unlock this register.');
      return;
    }

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          password: unlockPassword,
        }),
      });

      if (!res.ok) {
        setUnlockError('Incorrect password. Please try again.');
        return;
      }

      setUnlockPassword('');
      setUnlockError('');
      setIsLocked(false);
    } catch {
      setUnlockError('Unable to verify your credentials right now.');
    }
  };

  if (isLocked) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-900 text-white z-50 fixed inset-0">
        <Lock className="w-16 h-16 mb-4 text-indigo-500" />
        <h2 className="text-2xl font-bold mb-2">{t('terminalLocked')}</h2>
        <p className="text-slate-400 mb-2">{user?.name || user?.email || 'Cashier'} must re-authenticate to unlock.</p>
        <p className="text-slate-500 text-sm mb-6">{registerLabelRef.current}</p>
        <form onSubmit={handleUnlock} className="w-full max-w-sm space-y-4">
          <input
            type="password"
            value={unlockPassword}
            onChange={(event) => setUnlockPassword(event.target.value)}
            placeholder="Account password"
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40"
            autoFocus
          />
          {unlockError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {unlockError}
            </div>
          )}
          <button type="submit" className="w-full rounded-xl bg-indigo-600 py-3 font-bold text-white transition-colors hover:bg-indigo-500">
            Unlock Register
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-slate-100 overflow-hidden">
      {/* Professional Header */}
      <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 shrink-0 shadow-sm z-10">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                <ShoppingBag className="w-5 h-5" />
              </div>
              ProPOS <span className="text-xs font-normal text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">v2.4.1</span>
            </div>
            <div className="h-6 w-px bg-slate-200 mx-2"></div>
            <div className="hidden lg:flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Register</span>
              <input
                id="pos-register-label-input"
                type="text"
                value={registerLabel}
                onChange={(event) => setRegisterLabel(event.target.value)}
                className="w-28 bg-transparent text-sm font-semibold text-slate-900 outline-none"
                aria-label="Register label"
              />
            </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            {isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-emerald-500" />
                <span className="text-emerald-600 font-medium">
                  {t('online')} {isSyncing && <span className="text-[10px] animate-pulse">(Syncing...)</span>}
                </span>
              </>
            ) : (
              <>
                <Wifi className="w-4 h-4 text-rose-500 opacity-50" />
                <span className="text-rose-600 font-medium">{t('offlineMode')}</span>
              </>
            )}
          </div>
          {offlineConflicts.length > 0 && (
            <button
              id="pos-open-conflict-review-btn"
              onClick={() => openConflictReview()}
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              {offlineConflicts.length} offline sync conflict(s) need review
            </button>
          )}
        </div>
        
        <div className="flex items-center gap-6">
          <div className="text-right hidden lg:block">
            <p className="text-sm font-bold text-slate-900">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            <p className="text-xs text-slate-500">{currentTime.toLocaleDateString()}</p>
          </div>
          
          {/* Cart Trigger Button */}
          <button 
            onClick={() => setIsCartOpen(true)}
            className="relative p-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors group"
          >
            <ShoppingCart className="w-6 h-6 group-hover:scale-110 transition-transform" />
            {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center ring-2 ring-white animate-in zoom-in">
                {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </button>

          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
          <div className="flex items-center gap-3 hidden sm:flex">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">{user?.name || user?.email || `${t('cashier')} #1`}</p>
              <p className="text-xs text-slate-500">
                {currentShift
                  ? `${currentShift.register_label || registerLabelRef.current} • ${currentShift.userName || t('cashier')}`
                  : `${registerLabelRef.current} • No Active Shift`}
              </p>
            </div>
            <div className="w-9 h-9 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold border border-indigo-200">
              {(user?.name || user?.email || 'A').charAt(0).toUpperCase()}
            </div>
          </div>
          {currentShift && (
            <button 
              id="pos-open-close-shift-modal-btn"
              onClick={() => setIsClosingShift(true)}
              className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
              title="Close Shift"
            >
              <Activity className="w-5 h-5" />
            </button>
          )}
          <button 
            onClick={() => setIsLocked(true)}
            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            title={t('lockTerminal')}
          >
            <Lock className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Column: Catalog */}
        <div className="flex-1 flex flex-col min-w-0 bg-slate-50/50">
          {/* Search & Filter Bar */}
          <div className="p-4 bg-white border-b border-slate-200 space-y-4">
            <div className="flex gap-4">
              <form onSubmit={handleBarcodeSubmit} className="flex-1 relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="h-5 w-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                </div>
                <input
                  id="barcode-scanner-input"
                  ref={barcodeInputRef}
                  type="text"
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg leading-5 bg-slate-50 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm transition-all shadow-sm"
                  placeholder={t('scanBarcodePlaceholder')}
                  value={barcodeInput || searchQuery}
                  onChange={(e) => {
                    setBarcodeInput(e.target.value);
                    setSearchQuery(e.target.value);
                  }}
                  autoComplete="off"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-slate-400 text-xs border border-slate-200 rounded px-1.5 py-0.5">⌘K</span>
                </div>
              </form>
            </div>

            {/* Categories */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`
                    px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all
                    ${selectedCategory === cat 
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200' 
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-indigo-600'}
                  `}
                >
                  {cat === 'All' ? t('all') : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredProducts.map(product => (
                <motion.button
                  data-testid="pos-product-card"
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  key={product.id}
                  onClick={() => addToCart(product)}
                  className="group flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-indigo-500 hover:shadow-lg transition-all text-left relative"
                >
                  <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                    <img 
                      src={product.image} 
                      alt={product.name} 
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                    />
                    {product.stock <= 5 && (
                      <div className="absolute top-2 right-2 bg-rose-500 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
                        {t('lowStock')}: {product.stock}
                      </div>
                    )}
                  </div>
                  <div className="p-3 flex flex-col flex-1">
                    <h3 className="font-semibold text-slate-900 text-sm line-clamp-2 mb-1 group-hover:text-indigo-600 transition-colors">
                      {product.name}
                    </h3>
                    <div className="mt-auto flex items-center justify-between">
                      <p className="text-xs text-slate-500 font-mono">{product.sku}</p>
                      <p className="font-bold text-indigo-600">฿{product.price.toLocaleString()}</p>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </div>

        {/* Cart Drawer (Slide-over) */}
        <AnimatePresence>
          {isCartOpen && (
            <div className="fixed inset-0 z-50 overflow-hidden">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={() => setIsCartOpen(false)} />
              <div className="absolute inset-y-0 right-0 max-w-md w-full flex">
                <motion.div 
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="w-full h-full bg-white shadow-2xl flex flex-col"
                >
                  {/* Cart Header */}
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <ShoppingCart className="w-5 h-5" /> {t('cartTitle') || 'Shopping Cart'} ({cart.reduce((sum, item) => sum + item.quantity, 0)})
                    </h2>
                    <button onClick={() => setIsCartOpen(false)} className="text-slate-400 hover:text-slate-500 bg-slate-100 p-1 rounded-full">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Customer Section */}
                  <div className="p-4 border-b border-slate-200 bg-slate-50/50">
                    {selectedCustomer ? (
                      <div className="flex items-center justify-between bg-indigo-50 border border-indigo-100 p-3 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 font-bold">
                            {selectedCustomer.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 text-sm">{selectedCustomer.name}</p>
                            <p className="text-xs text-indigo-600 font-medium">{selectedCustomer.segment} Member</p>
                          </div>
                        </div>
                        <button onClick={() => setSelectedCustomer(null)} className="text-slate-400 hover:text-rose-500">
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => setIsCustomerModalOpen(true)}
                        className="w-full flex items-center justify-between p-3 border border-dashed border-slate-300 rounded-lg text-slate-500 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
                      >
                        <div className="flex items-center gap-2">
                          <User className="w-5 h-5" />
                          <span className="text-sm font-medium">{t('addCustomerOrder')}</span>
                        </div>
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Cart Items */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar bg-slate-50/30">
                    {cart.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
                        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center">
                          <ShoppingCart className="w-10 h-10 opacity-30" />
                        </div>
                        <div className="text-center">
                          <p className="font-medium text-slate-600">{t('cartEmpty')}</p>
                          <p className="text-sm text-slate-400 mt-1">{t('scanBarcodeSelect')}</p>
                        </div>
                      </div>
                    ) : (
                      <AnimatePresence initial={false}>
                        {cart.map((item, index) => (
                          <motion.div 
                            layout
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -100 }}
                            key={getCartLineKey(item, index)} 
                            className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-100 shadow-sm group hover:border-indigo-200 transition-colors"
                          >
                            <div className="w-12 h-12 bg-slate-100 rounded-lg overflow-hidden shrink-0">
                              <img src={item.product.image} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-slate-900 text-sm truncate">{item.product.name}</h4>
                              {item.variantId && item.product.variants ? (
                                <p className="text-xs text-slate-500">
                                  {item.product.variants.find((v: any) => v.id === item.variantId)?.name}: {item.product.variants.find((v: any) => v.id === item.variantId)?.value}
                                </p>
                              ) : (item.selectedColor || item.selectedSize) ? (
                                <p className="text-xs text-slate-500">
                                  {item.selectedColor && <span className="mr-2">Color: {item.selectedColor}</span>}
                                  {item.selectedSize && <span>Size: {item.selectedSize}</span>}
                                </p>
                              ) : null}
                              {item.product.requires_serial && (
                                <div className="mt-1 flex flex-col gap-1">
                                  <div className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded w-fit">
                                    <Tag className="w-3 h-3" /> SERIAL REQUIRED
                                  </div>
                                  {item.serialNumbers && item.serialNumbers.length > 0 && (
                                    <div className="text-[10px] text-slate-500 bg-slate-50 p-1 rounded border border-slate-100 italic">
                                      Serials: {item.serialNumbers.join(', ')}
                                    </div>
                                  )}
                                  {(item.serialNumbers?.length || 0) < item.quantity && (
                                    <button 
                                      onClick={() => {
                                        setCurrentSerialItemIndex(cart.indexOf(item));
                                        setIsSerialModalOpen(true);
                                      }}
                                      className="text-[10px] font-bold text-rose-600 hover:text-rose-700 underline text-left"
                                    >
                                      Scan {item.quantity - (item.serialNumbers?.length || 0)} more serial(s)
                                    </button>
                                  )}
                                </div>
                              )}
                              {(() => {
                                const basePrice = item.product.flashSalePrice || item.product.price;
                                let variantPrice = 0;
                                if (item.variantId && item.product.variants) {
                                  const v = item.product.variants.find(v => v.id === item.variantId);
                                  if (v) variantPrice = v.price_modifier;
                                }
                                const itemPrice = basePrice + variantPrice;
                                return (
                                  <div className="flex items-center gap-2 mt-1">
                                    <p className="text-xs text-slate-500">฿{itemPrice.toLocaleString()} x {item.quantity}</p>
                                  </div>
                                );
                              })()}
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              {(() => {
                                const basePrice = item.product.flashSalePrice || item.product.price;
                                let variantPrice = 0;
                                if (item.variantId && item.product.variants) {
                                  const v = item.product.variants.find(v => v.id === item.variantId);
                                  if (v) variantPrice = v.price_modifier;
                                }
                                const totalItemPrice = (basePrice + variantPrice) * item.quantity;
                                return <p className="font-bold text-slate-900 text-sm">฿{totalItemPrice.toLocaleString()}</p>;
                              })()}
                              <div className="flex items-center bg-slate-100 rounded-md scale-90 origin-right">
                                <button onClick={() => updateQuantity(item.product.id, -1, item.selectedColor, item.selectedSize, item.variantId)} className="p-1 hover:bg-slate-200 rounded-l-md text-slate-600">
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                                <button onClick={() => updateQuantity(item.product.id, 1, item.selectedColor, item.selectedSize, item.variantId)} className="p-1 hover:bg-slate-200 rounded-r-md text-slate-600">
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <button onClick={() => removeFromCart(item.product.id, item.selectedColor, item.selectedSize, item.variantId)} className="text-slate-300 hover:text-rose-500 transition-colors p-1">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    )}
                  </div>

                  {/* Totals & Actions */}
                  <div className="p-4 bg-white border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                    {(pricingError || isPricingLoading) && (
                      <div className={`mb-3 rounded-lg px-3 py-2 text-xs ${
                        pricingError ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'border border-slate-200 bg-slate-50 text-slate-500'
                      }`}>
                        {pricingError || 'Refreshing totals...'}
                      </div>
                    )}
                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between text-sm text-slate-500">
                        <span>{t('subtotal')}</span>
                        <span>฿{subtotal.toLocaleString()}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-sm text-emerald-600">
                          <span>{t('discount')} {pricingQuote.manualDiscount.type === 'percentage' ? `(${pricingQuote.manualDiscount.value}%)` : ''}</span>
                          <span>-฿{discountAmount.toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm text-slate-500">
                        <span>{t('tax')} ({pricingQuote.taxRate || 7}%)</span>
                        <span>฿{tax.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-end pt-2 border-t border-dashed border-slate-200">
                        <span className="font-bold text-slate-900">{t('totalAmount')}</span>
                        <span className="font-black text-2xl text-indigo-600">฿{total.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 mb-3">
                      <button 
                        onClick={() => setCart([])}
                        disabled={cart.length === 0}
                        className="col-span-1 flex flex-col items-center justify-center p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Trash2 className="w-5 h-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase">{t('clear')}</span>
                      </button>
                      <button 
                        id="pos-hold-btn"
                        onClick={holdOrder}
                        disabled={cart.length === 0}
                        className="col-span-1 flex flex-col items-center justify-center p-2 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <PauseCircle className="w-5 h-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase">{t('hold')}</span>
                      </button>
                      <button 
                        onClick={() => {
                          setDiscountInput(discount);
                          setIsDiscountModalOpen(true);
                        }}
                        disabled={cart.length === 0}
                        className="col-span-1 flex flex-col items-center justify-center p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Tag className="w-5 h-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase">{t('discount')}</span>
                      </button>
                      <button 
                        onClick={() => {
                          if (lastOrder) {
                            triggerLastPrint();
                          } else {
                            alert(t('noLastReceipt'));
                          }
                        }}
                        disabled={!lastOrder}
                        className="col-span-1 flex flex-col items-center justify-center p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Printer className="w-5 h-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase">{t('lastRec')}</span>
                      </button>
                    </div>

                    <button 
                      id="pos-open-payment-btn"
                      onClick={() => {
                        setCashTendered('');
                        setIsPaymentModalOpen(true);
                      }}
                      disabled={cart.length === 0 || isPricingLoading}
                      className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold text-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-slate-200 flex items-center justify-center gap-3"
                    >
                      <span>{t('charge')}</span>
                      <span className="bg-white/20 px-2 py-0.5 rounded text-sm">{t('space')}</span>
                    </button>
                  </div>
                </motion.div>
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Shift Opening Modal */}
      <AnimatePresence>
        {isShiftModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-8"
            >
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 mx-auto mb-4">
                  <Clock className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">{t('openShift')}</h2>
                <p className="text-slate-500">{t('enterStartingCash')}</p>
                <p className="mt-2 text-xs font-medium text-slate-400">{registerLabelRef.current} • {user?.name || user?.email || t('cashier')}</p>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('startingCash')} (฿)</label>
                  <input 
                    id="pos-open-shift-cash-input"
                    type="number" 
                    value={shiftFormData.starting_cash}
                    onChange={e => setShiftFormData({...shiftFormData, starting_cash: parseFloat(e.target.value)})}
                    className="w-full p-3 border border-slate-200 rounded-xl text-lg font-bold text-center focus:ring-2 focus:ring-indigo-500 outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('notes')} ({t('optional')})</label>
                  <textarea 
                    value={shiftFormData.notes}
                    onChange={e => setShiftFormData({...shiftFormData, notes: e.target.value})}
                    className="w-full p-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    rows={2}
                  />
                </div>
                <button 
                  id="pos-open-shift-btn"
                  onClick={openShift}
                  className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
                >
                  {t('openShift')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Shift Closing Modal */}
      <AnimatePresence>
        {isClosingShift && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-8"
            >
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 mx-auto mb-4">
                  <Activity className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">{t('closeShift')}</h2>
                <p className="text-slate-500">{t('verifyCashDrawer')}</p>
              </div>
              
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Register</span>
                    <span className="font-semibold text-slate-900">{currentShift?.register_label || registerLabelRef.current}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span>Sales</span>
                    <span className="font-semibold text-slate-900">฿{Number(currentShift?.salesTotal || 0).toLocaleString()}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span>Orders</span>
                    <span className="font-semibold text-slate-900">{Number(currentShift?.orderCount || 0)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span>Held carts</span>
                    <span className="font-semibold text-amber-700">{heldOrders.length}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span>Expected cash</span>
                    <span className="font-semibold text-slate-900">฿{Number(currentShift?.expectedCash || 0).toLocaleString()}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('actualCash')} (฿)</label>
                  <input 
                    id="pos-close-shift-cash-input"
                    type="number" 
                    value={closingFormData.actual_cash}
                    onChange={e => setClosingFormData({...closingFormData, actual_cash: parseFloat(e.target.value)})}
                    className="w-full p-3 border border-slate-200 rounded-xl text-lg font-bold text-center focus:ring-2 focus:ring-amber-500 outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('notes')}</label>
                  <textarea 
                    value={closingFormData.notes}
                    onChange={e => setClosingFormData({...closingFormData, notes: e.target.value})}
                    className="w-full p-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                    rows={2}
                  />
                </div>
                <div className="flex gap-3">
                  <button 
                    id="pos-cancel-close-shift-btn"
                    onClick={() => setIsClosingShift(false)}
                    className="flex-1 py-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all"
                  >
                    {t('cancel')}
                  </button>
                  <button 
                    id="pos-close-shift-btn"
                    onClick={closeShift}
                    className="flex-1 bg-amber-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-amber-700 transition-all shadow-lg shadow-amber-200"
                  >
                    {t('closeShift')}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Customer Search Modal */}
      <AnimatePresence>
        {isCustomerModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="p-4 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-slate-900">{t('selectCustomer')}</h3>
                <button onClick={() => setIsCustomerModalOpen(false)} className="p-1 hover:bg-slate-100 rounded-full">
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <div className="p-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text"
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    placeholder={t('searchCustomerPlaceholder')}
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {customers.filter(c => 
                  c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                  c.phone.includes(customerSearchQuery)
                ).map(c => (
                  <button 
                    key={c.id}
                    onClick={() => {
                      setSelectedCustomer(c);
                      setIsCustomerModalOpen(false);
                    }}
                    className="w-full flex items-center justify-between p-3 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 text-xs font-bold">
                        {c.name.charAt(0)}
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-medium text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.phone}</p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      c.segment === 'VIP' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {c.segment}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Serial Scanning Modal */}
      <AnimatePresence>
        {isSerialModalOpen && currentSerialItemIndex !== null && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6"
            >
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 mx-auto mb-4">
                  <QrCode className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Scan Serial Number</h2>
                <p className="text-sm text-slate-500">
                  Product: {cart[currentSerialItemIndex]?.product.name}
                </p>
                <p className="text-xs font-bold text-indigo-600 mt-1">
                  Scanned: {cart[currentSerialItemIndex]?.serialNumbers?.length || 0} / {cart[currentSerialItemIndex]?.quantity}
                </p>
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                if (!serialInput.trim()) return;
                
                const currentItem = cart[currentSerialItemIndex];
                if (currentItem.serialNumbers?.includes(serialInput.trim())) {
                  alert('This serial number is already scanned.');
                  setSerialInput('');
                  return;
                }

                setCart(prev => prev.map((item, idx) => {
                  if (idx === currentSerialItemIndex) {
                    const newSerials = [...(item.serialNumbers || []), serialInput.trim()];
                    return { ...item, serialNumbers: newSerials };
                  }
                  return item;
                }));
                
                setSerialInput('');
                
                // Check if finished
                if ((currentItem.serialNumbers?.length || 0) + 1 >= currentItem.quantity) {
                  setIsSerialModalOpen(false);
                  setCurrentSerialItemIndex(null);
                }
              }} className="space-y-4">
                <input 
                  type="text"
                  value={serialInput}
                  onChange={e => setSerialInput(e.target.value)}
                  autoFocus
                  placeholder="Scan or enter serial number"
                  className="w-full p-3 border-2 border-indigo-500 rounded-xl text-lg font-bold text-center focus:ring-4 focus:ring-indigo-100 outline-none"
                />
                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={() => {
                      setIsSerialModalOpen(false);
                      setCurrentSerialItemIndex(null);
                      setSerialInput('');
                    }}
                    className="flex-1 py-3 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all"
                  >
                    Close
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100"
                  >
                    Add Serial
                  </button>
                </div>
              </form>
              
              <div className="mt-6">
                <p className="text-xs font-bold text-slate-400 uppercase mb-2">Currently Scanned</p>
                <div className="flex flex-wrap gap-2">
                  {cart[currentSerialItemIndex]?.serialNumbers?.map((s, i) => (
                    <div key={i} className="bg-slate-100 px-2 py-1 rounded text-xs font-mono text-slate-600 flex items-center gap-1 border border-slate-200">
                      {s}
                      <button onClick={() => {
                        setCart(prev => prev.map((item, idx) => {
                          if (idx === currentSerialItemIndex) {
                            return { ...item, serialNumbers: item.serialNumbers?.filter(sn => sn !== s) };
                          }
                          return item;
                        }));
                      }} className="hover:text-rose-500"><X className="w-3 h-3" /></button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Held Orders Panel (Floating Button) */}
      {heldOrders.length > 0 && (
        <div className="fixed bottom-24 right-8 z-40">
          <div className="relative">
            <button
              id="pos-held-orders-fab"
              onClick={() => setIsHeldOrdersPanelOpen((current) => !current)}
              className="w-14 h-14 bg-amber-500 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-amber-600 transition-all"
            >
              <Clock className="w-6 h-6" />
              <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                {heldOrders.length}
              </span>
            </button>
            {isHeldOrdersPanelOpen && (
              <div className="absolute bottom-full right-0 mb-4 w-64 bg-white rounded-xl shadow-2xl border border-slate-200 transition-all">
              <div className="p-3 border-b border-slate-100 bg-slate-50 rounded-t-xl">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t('heldOrders')}</h4>
              </div>
              <div className="max-h-64 overflow-y-auto p-2 space-y-2">
                {heldOrders.map(held => (
                  <button 
                    data-testid="pos-held-order-resume"
                    key={held.id}
                    onClick={() => resumeOrder(held.id)}
                    className="w-full p-3 hover:bg-amber-50 rounded-lg border border-transparent hover:border-amber-200 transition-all text-left"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-slate-900 text-xs font-mono">{held.id}</span>
                      <span className="text-[10px] text-slate-400">{new Date(held.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 truncate">{held.cart.length} items • {held.customer?.name || 'Guest'}</p>
                  </button>
                ))}
              </div>
              </div>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {isConflictReviewOpen && activeConflict && (
          <div className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Offline Conflict Review</h3>
                  <p className="text-sm text-slate-500">Resolve queued orders that failed to sync because of stock or serial issues.</p>
                </div>
                <button
                  id="pos-close-conflict-review-btn"
                  onClick={() => setIsConflictReviewOpen(false)}
                  className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid gap-0 md:grid-cols-[240px,1fr]">
                <div className="border-r border-slate-200 bg-slate-50 p-4">
                  <div className="space-y-2">
                    {offlineConflicts.map((conflict) => (
                      <button
                        key={conflict.id}
                        data-testid="offline-conflict-row"
                        onClick={() => openConflictReview(conflict.id)}
                        className={`w-full rounded-xl border px-3 py-3 text-left transition-colors ${
                          activeConflictId === conflict.id
                            ? 'border-amber-300 bg-amber-50 text-amber-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="font-mono text-xs font-bold">{conflict.id}</div>
                        <div className="mt-1 text-xs">{conflict.lastError || 'Conflict detected during sync.'}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-6">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    {activeConflict.lastError || 'Conflict detected during sync.'}
                  </div>
                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="text-xs uppercase tracking-wide text-slate-500">Customer</div>
                        <div className="mt-1 font-semibold text-slate-900">{activeConflict.data?.customer_name || 'Guest'}</div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="text-xs uppercase tracking-wide text-slate-500">Register</div>
                        <div className="mt-1 font-semibold text-slate-900">{activeConflict.data?.registerLabel || registerLabelRef.current}</div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {(activeConflict.data?.items || []).map((item: any, index: number) => {
                        const serialKey = `${activeConflict.id}:${index}`;
                        const requiresSerial = Array.isArray(item.serialNumbers) && item.serialNumbers.length > 0;
                        return (
                          <div key={serialKey} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center justify-between gap-4">
                              <div>
                                <div className="font-semibold text-slate-900">{item.name}</div>
                                <div className="text-xs text-slate-500">Qty {item.quantity}</div>
                              </div>
                              <div className="font-mono text-sm text-slate-600">฿{Number(item.price || 0).toLocaleString()}</div>
                            </div>
                            {requiresSerial && (
                              <div className="mt-3">
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Remap Serials</label>
                                <textarea
                                  data-testid="offline-conflict-serial-input"
                                  value={conflictSerialInputs[serialKey] || ''}
                                  onChange={(event) => setConflictSerialInputs((current) => ({
                                    ...current,
                                    [serialKey]: event.target.value,
                                  }))}
                                  rows={2}
                                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                                  placeholder="SERIAL-001, SERIAL-002"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="text-sm font-semibold text-slate-900">Conflict History</h4>
                        {isConflictHistoryLoading && (
                          <span className="text-xs font-medium text-slate-400">Loading...</span>
                        )}
                      </div>
                      {conflictHistoryError ? (
                        <p className="mt-3 text-sm text-rose-600">{conflictHistoryError}</p>
                      ) : conflictHistory.length === 0 ? (
                        <p className="mt-3 text-sm text-slate-500">No conflict actions logged yet.</p>
                      ) : (
                        <div className="mt-3 space-y-3" data-testid="offline-conflict-history">
                          {conflictHistory.map((entry) => (
                            <div key={entry.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                              <div className="flex items-center justify-between gap-3">
                                <div className="text-sm font-semibold text-slate-900">{entry.userName || 'System'}</div>
                                <div className="text-xs text-slate-500">{new Date(entry.timestamp).toLocaleString()}</div>
                              </div>
                              <div className="mt-1 text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
                                {String(entry.action || '').replace('pos.offline_conflicts.', '') || 'event'}
                              </div>
                              <div className="mt-2 text-sm text-slate-600">{entry.details}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      id="pos-retry-conflict-btn"
                      onClick={() => retryConflictOrder(activeConflict.id)}
                      className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700"
                    >
                      Retry Sync
                    </button>
                    <button
                      id="pos-remap-conflict-btn"
                      onClick={() => remapConflictSerials(activeConflict.id)}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 hover:bg-amber-100"
                    >
                      Remap Serial And Retry
                    </button>
                    <button
                      id="pos-cancel-conflict-btn"
                      onClick={() => cancelConflictOrder(activeConflict.id)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 hover:bg-rose-100"
                    >
                      Cancel Queued Order
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-4xl h-[600px] rounded-2xl shadow-2xl overflow-hidden flex"
            >
              {/* Left: Order Summary */}
              <div className="w-1/3 bg-slate-50 border-r border-slate-200 p-6 flex flex-col">
                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5" /> {t('orderSummary')}
                </h3>
                <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-2 custom-scrollbar">
                  {cart.map((item, index) => (
                    <div key={getCartLineKey(item, index)} className="flex justify-between text-sm">
                      <span className="text-slate-600 truncate w-32">{item.product.name}</span>
                      <div className="flex gap-4">
                        <span className="text-slate-400">x{item.quantity}</span>
                        <span className="font-medium text-slate-900">฿{(getCartItemUnitPrice(item) * item.quantity).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-200 pt-4 space-y-2">
                  <div className="flex justify-between text-slate-500">
                    <span>{t('subtotal')}</span>
                    <span>฿{subtotal.toLocaleString()}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>{t('discount')}</span>
                      <span>-฿{discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-500">
                    <span>{t('tax')} ({pricingQuote.taxRate || 7}%)</span>
                    <span>฿{tax.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xl font-bold text-slate-900 pt-2">
                    <span>{t('totalDue')}</span>
                    <span className="text-indigo-600">฿{total.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Right: Payment Methods */}
              <div className="flex-1 p-8 flex flex-col">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-2xl font-bold text-slate-900">{t('selectPaymentMethod')}</h2>
                  <button id="pos-close-payment-modal-btn" onClick={() => {
                    setCashTendered('');
                    setIsPaymentModalOpen(false);
                  }} className="p-2 hover:bg-slate-100 rounded-full">
                    <X className="w-6 h-6 text-slate-400" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="col-span-2 rounded-xl border-2 border-indigo-100 bg-indigo-50/50 p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <Banknote className="w-8 h-8 text-indigo-600" />
                      <div>
                        <div className="font-bold text-slate-900">{t('cash')}</div>
                        <div className="text-xs text-slate-500">{t('receiveCash')}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-3 mb-4">
                      {[100, 500, 1000, 'Exact'].map((amount) => (
                        <button 
                          key={amount}
                          onClick={() => setCashTendered(amount === 'Exact' ? roundCurrency(total) : Number(amount))}
                          disabled={isProcessing}
                          className="py-3 rounded-lg border border-slate-200 bg-white font-bold text-slate-600 hover:border-indigo-600 hover:text-indigo-600 hover:bg-indigo-50 transition-all disabled:opacity-50"
                        >
                          {amount === 'Exact' ? t('exactAmount') : `฿${amount}`}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Cash Tendered</span>
                        <input
                          id="pos-cash-tendered-input"
                          type="number"
                          min={0}
                          step="0.01"
                          value={cashTendered}
                          onChange={(event) => setCashTendered(event.target.value === '' ? '' : Number(event.target.value))}
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                        />
                      </label>
                      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Change Due</div>
                        <div id="pos-change-due" className="mt-1 text-lg font-bold text-emerald-600">฿{changeDue.toLocaleString()}</div>
                      </div>
                      <button 
                        id="pos-cash-charge-btn"
                        onClick={() => handleCheckout('Cash', { cashTendered: cashTenderedAmount, changeDue })}
                        disabled={isProcessing || cashTendered === '' || cashTenderedAmount < total}
                        className="rounded-lg bg-indigo-600 px-4 py-3 font-bold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Complete Cash Sale
                      </button>
                    </div>
                    {cashTendered !== '' && cashTenderedAmount < total && (
                      <p className="mt-3 text-sm text-rose-600">Cash received must cover the total amount due.</p>
                    )}
                  </div>
                  <button 
                    onClick={() => handleCheckout('BCELOne')}
                    disabled={isProcessing}
                    className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-slate-100 hover:border-indigo-600 hover:bg-slate-50 transition-all group disabled:opacity-50"
                  >
                    <QrCode className="w-10 h-10 text-slate-600 mb-3 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-slate-900">{t('bcelOneQr')}</span>
                    <span className="text-xs text-slate-500 mt-1">{t('scanToPay')}</span>
                  </button>
                  <button 
                    onClick={() => handleCheckout('Card')}
                    disabled={isProcessing}
                    className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-slate-100 hover:border-indigo-600 hover:bg-slate-50 transition-all group disabled:opacity-50"
                  >
                    <CreditCard className="w-10 h-10 text-slate-600 mb-3 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-slate-900">{t('card')}</span>
                    <span className="text-xs text-slate-500 mt-1">{t('creditDebit')}</span>
                  </button>
                  <button 
                    onClick={() => handleCheckout('Transfer')}
                    disabled={isProcessing}
                    className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-slate-100 hover:border-indigo-600 hover:bg-slate-50 transition-all group disabled:opacity-50"
                  >
                    <Smartphone className="w-10 h-10 text-slate-600 mb-3 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-slate-900">{t('transfer')}</span>
                    <span className="text-xs text-slate-500 mt-1">{t('bankTransfer')}</span>
                  </button>
                </div>

                <div className="mt-auto">
                  <div className="flex justify-between items-center mb-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-slate-500" />
                      <span className="text-sm font-medium text-slate-700">{t('receiptSize') || 'Receipt Size'}</span>
                    </div>
                    <div className="flex bg-white rounded-md p-1 border border-slate-200">
                      <button
                        onClick={() => setReceiptWidth('58mm')}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                          receiptWidth === '58mm' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        58mm
                      </button>
                      <button
                        onClick={() => setReceiptWidth('80mm')}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                          receiptWidth === '80mm' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        80mm
                      </button>
                    </div>
                  </div>
                  
                  <button
                    onClick={downloadReceipt}
                    className="w-full py-3 mb-3 flex items-center justify-center gap-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span className="text-sm font-medium">{t('downloadReceipt') || 'Download Receipt Image'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Variant Selection Modal */}
      {selectedProductForVariant && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h2 className="text-xl font-bold text-slate-800">Select Variant</h2>
              <button onClick={() => setSelectedProductForVariant(null)} className="text-slate-400 hover:text-slate-600 transition-colors p-2 hover:bg-slate-100 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 bg-slate-100 rounded-xl overflow-hidden shrink-0">
                  <img src={selectedProductForVariant.image} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">{selectedProductForVariant.name}</h3>
                  <p className="text-sm text-slate-500">฿{selectedProductForVariant.price.toLocaleString()}</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-700">Available Variants</p>
                <div className="grid grid-cols-1 gap-2">
                  {selectedProductForVariant.variants?.map((variant: any) => (
                    <button
                      key={variant.id}
                      onClick={() => {
                        const stock = variant.stock;
                        if (stock < 1) {
                          alert(t('insufficientStock'));
                          return;
                        }
                        
                        const finalPrice = selectedProductForVariant.flashSalePrice || selectedProductForVariant.price;
                        setCart(prev => {
                          const existing = prev.find(item => item.variantId === variant.id);
                          if (existing) {
                            if (existing.quantity + 1 > stock) {
                              alert(t('insufficientStock'));
                              return prev;
                            }
                            return prev.map(item => item === existing ? { ...item, quantity: item.quantity + 1 } : item);
                          }
                          return [...prev, {
                            product: selectedProductForVariant,
                            quantity: 1,
                            selectedColor: variant.name === 'Color' ? variant.value : undefined,
                            selectedSize: variant.name === 'Size' ? variant.value : undefined,
                            variantId: variant.id
                          }];
                        });
                        setSelectedProductForVariant(null);
                      }}
                      disabled={variant.stock < 1}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        variant.stock < 1 
                          ? 'opacity-50 cursor-not-allowed border-slate-200 bg-slate-50' 
                          : 'border-slate-200 hover:border-indigo-600 hover:bg-indigo-50/50'
                      }`}
                    >
                      <div>
                        <p className="font-medium text-slate-900">{variant.name}: {variant.value}</p>
                        <p className="text-xs text-slate-500">SKU: {variant.sku}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-indigo-600">
                          {variant.price_modifier > 0 ? '+' : ''}฿{variant.price_modifier.toLocaleString()}
                        </p>
                        <p className={`text-xs ${variant.stock > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                          {variant.stock} in stock
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Discount Modal */}
      <AnimatePresence>
        {isDiscountModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900">{t('discount')}</h2>
                <button onClick={() => setIsDiscountModalOpen(false)} className="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-2 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="flex gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    onClick={() => setDiscountInput({ ...discountInput, type: 'percentage' })}
                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${discountInput.type === 'percentage' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Percentage (%)
                  </button>
                  <button
                    onClick={() => setDiscountInput({ ...discountInput, type: 'fixed' })}
                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${discountInput.type === 'fixed' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Fixed Amount (฿)
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Discount Value</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={discountInput.value || ''}
                      onChange={e => setDiscountInput({ ...discountInput, value: parseFloat(e.target.value) || 0 })}
                      className="w-full p-3 pl-10 border border-slate-200 rounded-xl text-lg font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                      autoFocus
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                      {discountInput.type === 'percentage' ? '%' : '฿'}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button 
                    onClick={() => {
                      setDiscount({ type: 'percentage', value: 0 });
                      setIsDiscountModalOpen(false);
                    }}
                    className="flex-1 bg-slate-100 text-slate-700 py-3 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                  >
                    Clear
                  </button>
                  <button 
                    onClick={() => {
                      setDiscount(discountInput);
                      setIsDiscountModalOpen(false);
                    }}
                    className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Hidden Receipt for Printing (Off-screen) */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div 
          ref={receiptRef} 
          className="p-4 font-mono text-black bg-white" 
          style={{ 
            width: receiptWidth, 
            margin: '0 auto',
            fontSize: receiptWidth === '58mm' ? '10px' : '12px'
          }}
        >
          <div className="text-center mb-4">
            <h1 className="font-bold text-xl uppercase">ProStore</h1>
            <p className="text-xs">Vientiane, Laos</p>
            <p className="text-xs">Tel: +856 20 5555 5555</p>
            <p className="text-xs mt-2 font-bold">{transactionId}</p>
            <p className="text-xs">{new Date().toLocaleString()}</p>
          </div>
          
          <div className="border-t border-b border-black border-dashed py-2 mb-2">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left">
                  <th className="pb-1">{t('item')}</th>
                  <th className="pb-1 text-right">{t('qty')}</th>
                  <th className="pb-1 text-right">{t('price')}</th>
                </tr>
              </thead>
              <tbody>
                {cart.map((item, index) => (
                  <tr key={getCartLineKey(item, index)}>
                    <td className={`py-1 pr-2 truncate ${receiptWidth === '58mm' ? 'max-w-[25mm]' : 'max-w-[40mm]'}`}>
                      {item.product.name}
                      {item.variantId && item.product.variants ? (
                        <div className="text-[10px] text-gray-500">
                          {item.product.variants.find((v: any) => v.id === item.variantId)?.name}: {item.product.variants.find((v: any) => v.id === item.variantId)?.value}
                        </div>
                      ) : (item.selectedColor || item.selectedSize) ? (
                        <div className="text-[10px] text-gray-500">
                          {item.selectedColor && <span>{item.selectedColor} </span>}
                          {item.selectedSize && <span>{item.selectedSize}</span>}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-1 text-right align-top">{item.quantity}</td>
                    <td className="py-1 text-right align-top">{(getCartItemUnitPrice(item) * item.quantity).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="space-y-1 mb-4 text-xs">
            <div className="flex justify-between">
              <span>{t('subtotal')}</span>
              <span>฿{subtotal.toLocaleString()}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between">
                <span>{t('discount')}</span>
                <span>-฿{discountAmount.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{t('tax')} ({pricingQuote.taxRate || 7}%)</span>
              <span>฿{tax.toLocaleString()}</span>
            </div>
            {typeof cashTenderedAmount === 'number' && cashTendered !== '' && (
              <div className="flex justify-between">
                <span>Cash</span>
                <span>฿{Number(cashTenderedAmount || 0).toLocaleString()}</span>
              </div>
            )}
            {typeof cashTenderedAmount === 'number' && cashTendered !== '' && (
              <div className="flex justify-between">
                <span>Change</span>
                <span>฿{Number(changeDue || 0).toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm border-t border-black border-dashed pt-1 mt-1">
              <span>{t('total')}</span>
              <span>฿{total.toLocaleString()}</span>
            </div>
          </div>
          
          <div className="text-center text-xs mt-6">
            <div className="flex justify-center mb-2">
              <Barcode 
                value={(transactionId && transactionId.length > 0) ? transactionId : '000000'} 
                width={receiptWidth === '58mm' ? 1 : 1.5} 
                height={30} 
                fontSize={10} 
                displayValue={false} 
              />
            </div>
            <p>{t('thankYouShopping')}</p>
            <p>www.prostore.la</p>
          </div>
        </div>
      </div>

      {/* Hidden Last Receipt for Printing (Off-screen) */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div 
          ref={lastReceiptRef} 
          className="p-4 font-mono text-black bg-white" 
          style={{ 
            width: receiptWidth, 
            margin: '0 auto',
            fontSize: receiptWidth === '58mm' ? '10px' : '12px'
          }}
        >
          {lastOrder && (
            <>
              <div className="text-center mb-4">
                <h1 className="font-bold text-xl uppercase">ProStore</h1>
                <p className="text-xs">Vientiane, Laos</p>
                <p className="text-xs">Tel: +856 20 5555 5555</p>
                <p className="text-xs mt-2 font-bold">{lastOrder.id}</p>
                <p className="text-xs">{new Date(lastOrder.date).toLocaleString()}</p>
                <p className="text-[10px] font-bold mt-1 border border-black inline-block px-2 py-0.5">REPRINT</p>
              </div>
              
              <div className="border-t border-b border-black border-dashed py-2 mb-2">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left">
                      <th className="pb-1">{t('item')}</th>
                      <th className="pb-1 text-right">{t('qty')}</th>
                      <th className="pb-1 text-right">{t('price')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lastOrder.items.map((item: any) => (
                      <tr key={`${item.id}-${item.variantId || item.selectedColor || item.selectedSize || ''}`}>
                        <td className={`py-1 pr-2 truncate ${receiptWidth === '58mm' ? 'max-w-[25mm]' : 'max-w-[40mm]'}`}>
                          {item.name}
                          {item.variantId && item.product?.variants ? (
                            <div className="text-[10px] text-gray-500">
                              {item.product.variants.find((v: any) => v.id === item.variantId)?.name}: {item.product.variants.find((v: any) => v.id === item.variantId)?.value}
                            </div>
                          ) : (item.selectedColor || item.selectedSize) ? (
                            <div className="text-[10px] text-gray-500">
                              {item.selectedColor && <span>{item.selectedColor} </span>}
                              {item.selectedSize && <span>{item.selectedSize}</span>}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-1 text-right align-top">{item.quantity}</td>
                        <td className="py-1 text-right align-top">{(item.price * item.quantity).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="space-y-1 mb-4 text-xs">
                <div className="flex justify-between">
                  <span>{t('subtotal')}</span>
                  <span>฿{lastOrder.subtotal.toLocaleString()}</span>
                </div>
                {lastOrder.discount > 0 && (
                  <div className="flex justify-between">
                    <span>{t('discount')}</span>
                    <span>-฿{lastOrder.discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{t('tax')} ({lastOrder.taxRate || pricingQuote.taxRate || 7}%)</span>
                  <span>฿{lastOrder.tax.toLocaleString()}</span>
                </div>
                {typeof lastOrder.cashTendered === 'number' && (
                  <div className="flex justify-between">
                    <span>Cash</span>
                    <span>฿{Number(lastOrder.cashTendered || 0).toLocaleString()}</span>
                  </div>
                )}
                {typeof lastOrder.changeDue === 'number' && (
                  <div className="flex justify-between">
                    <span>Change</span>
                    <span>฿{Number(lastOrder.changeDue || 0).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm border-t border-black border-dashed pt-1 mt-1">
                  <span>{t('total')}</span>
                  <span>฿{lastOrder.total.toLocaleString()}</span>
                </div>
              </div>
              
              <div className="text-center text-xs mt-6">
                <div className="flex justify-center mb-2">
                  <Barcode 
                    value={(lastOrder.id && lastOrder.id.length > 0) ? lastOrder.id : '000000'} 
                    width={receiptWidth === '58mm' ? 1 : 1.5} 
                    height={30} 
                    fontSize={10} 
                    displayValue={false} 
                  />
                </div>
                <p>{t('thankYouShopping')}</p>
                <p>www.prostore.la</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
