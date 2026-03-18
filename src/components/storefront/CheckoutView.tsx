import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, User, Truck, MapPin, Plus, CheckCircle, CreditCard, QrCode, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import { StripePaymentForm } from './StripePaymentForm';
import { Address, CartItem, CheckoutSuccessPayload, UserProfile } from '../../types';
import { storeOrderAccessToken } from '../../utils/orderAccess';
import { clearApiCache } from '../../utils/apiCache';
import { invalidateCurrentUserProfile } from '../../utils/sessionUser';
import {
  getCheckoutSettingsState,
  getDefaultCheckoutPaymentMethod,
  getShippingFee,
  normalizeSelectedPayment,
} from '../../utils/checkoutSettings';

const STRIPE_KEY = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
const stripePromise = STRIPE_KEY ? loadStripe(STRIPE_KEY) : null;

const buildAddressRecord = ({
  id,
  firstName,
  lastName,
  address,
  apartment,
  city,
  state,
  zipCode,
  country,
  isDefaultShipping = false,
  isDefaultBilling = false,
}: Partial<Address> & { address: string; city: string; state: string; country: string }): Address => ({
  id: id || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  firstName: firstName || '',
  lastName: lastName || '',
  address,
  apartment: apartment || '',
  city,
  state,
  zipCode: zipCode || '',
  country,
  isDefaultShipping,
  isDefaultBilling,
});

const extractFirstErrorMessage = (value: unknown): string | null => {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const nested = extractFirstErrorMessage(item);
      if (nested) return nested;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const nestedValue of Object.values(value as Record<string, unknown>)) {
      const nested = extractFirstErrorMessage(nestedValue);
      if (nested) return nested;
    }
  }
  return null;
};

const parseOrderErrorMessage = async (res: Response): Promise<string> => {
  const fallback = 'Unable to place your order right now. Please try again.';
  const rawText = await res.text();
  if (!rawText) {
    return fallback;
  }

  try {
    const payload = JSON.parse(rawText);
    return extractFirstErrorMessage(payload) || fallback;
  } catch {
    return rawText;
  }
};

export function CheckoutView({ cart, subtotal, onBack, onSuccess, user, settings }: { cart: CartItem[], subtotal: number, onBack: () => void, onSuccess: (result: CheckoutSuccessPayload) => void, user?: UserProfile, settings?: any }) {
  const checkoutSettings = getCheckoutSettingsState(settings, Boolean(stripePromise));
  const { shippingEnabled, stripeEnabled, codEnabled, freeShippingThreshold, taxRate } = checkoutSettings;
  const defaultPaymentMethod = getDefaultCheckoutPaymentMethod(checkoutSettings);
  const checkoutFormRef = useRef<HTMLFormElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>(
    shippingEnabled ? 'shipping' : 'pickup'
  );
  const [selectedAddressId, setSelectedAddressId] = useState<string | 'new'>(
    user?.addresses?.find((a: any) => a.isDefaultShipping)?.id || (user?.addresses?.[0]?.id) || 'new'
  );
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [selectedBillingAddressId, setSelectedBillingAddressId] = useState<string | 'new'>(
    user?.addresses?.find((a: any) => a.isDefaultBilling)?.id || (user?.addresses?.[0]?.id) || 'new'
  );
  const [selectedPayment, setSelectedPayment] = useState(defaultPaymentMethod);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState('');
  const [isCheckingCoupon, setIsCheckingCoupon] = useState(false);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [redeemPointsInput, setRedeemPointsInput] = useState('');
  useEffect(() => {
    if (!shippingEnabled && deliveryMethod === 'shipping') {
      setDeliveryMethod('pickup');
    }
  }, [shippingEnabled, deliveryMethod]);

  useEffect(() => {
    if (selectedPayment === 'Card' && (!stripeEnabled || !stripePromise)) {
      setSelectedPayment(getDefaultCheckoutPaymentMethod(checkoutSettings));
      return;
    }

    const normalizedPayment = normalizeSelectedPayment(selectedPayment, checkoutSettings);
    if (normalizedPayment !== selectedPayment) {
      setSelectedPayment(normalizedPayment);
    }
  }, [selectedPayment, stripeEnabled, codEnabled, checkoutSettings]);
  
  // Auto Calculate
  const shippingFee = getShippingFee({ deliveryMethod, subtotal, checkoutSettings });
  const vat = subtotal * taxRate;
  const discount = appliedCoupon ? appliedCoupon.discount : 0;
  const totalBeforePoints = Math.max(0, subtotal + shippingFee + vat - discount);
  const total = Math.max(0, totalBeforePoints - pointsToRedeem);

  useEffect(() => {
    if (selectedPayment === 'Card' && stripePromise && stripeEnabled) {
      const token = localStorage.getItem('prostore_token');
      fetch("/api/create-payment-intent", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ 
          items: cart,
          couponCode: appliedCoupon?.code,
          pointsToRedeem: pointsToRedeem,
          customer_id: user?.id,
          deliveryMethod: deliveryMethod
        }),
      })
        .then((res) => res.json())
        .then((data) => setClientSecret(data.clientSecret))
        .catch(err => console.error("Error creating payment intent:", err));
    } else if (selectedPayment !== 'Card') {
      setClientSecret(null);
    }
  }, [selectedPayment, total, cart, appliedCoupon, pointsToRedeem, user, deliveryMethod, stripeEnabled]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsCheckingCoupon(true);
    setCouponError('');
    
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ code: couponCode, cartTotal: subtotal })
      });

      const data = await res.json();

      if (res.ok && data.valid) {
        setAppliedCoupon({
          code: data.coupon.code,
          discount: data.discount,
          type: data.coupon.type,
          value: data.coupon.value
        });
        setCouponCode('');
      } else {
        setCouponError(data.message || 'Unable to apply this coupon right now.');
        setAppliedCoupon(null);
      }
    } catch (error) {
      console.error('Error validating coupon:', error);
      setCouponError('Unable to validate coupon right now. Please try again.');
      setAppliedCoupon(null);
    } finally {
      setIsCheckingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
  };

  const submitOrder = async (form: HTMLFormElement, paymentMethodOverride?: string, paymentReference?: string) => {
    setIsProcessing(true);
    setCheckoutError('');

    try {
      const formData = new FormData(form);

      const fullName = formData.get('fullName') as string;
      const email = formData.get('email') as string;
      const phone = formData.get('phone') as string;
      let nextAddresses = [...(user?.addresses || [])];

      let finalAddress = 'รับสินค้าที่ร้าน (Store Pickup)';
      let finalBillingAddress = 'รับสินค้าที่ร้าน (Store Pickup)';
      if (deliveryMethod === 'shipping') {
        if (selectedAddressId === 'new' || !user) {
          const fn = formData.get('newAddress_firstName') as string;
          const ln = formData.get('newAddress_lastName') as string;
          const addr = formData.get('newAddress_address') as string;
          const apt = formData.get('newAddress_apartment') as string;
          const city = formData.get('newAddress_city') as string;
          const state = formData.get('newAddress_state') as string;
          const zip = formData.get('newAddress_zipCode') as string;
          const country = formData.get('newAddress_country') as string;
          finalAddress = `${fn ? fn + ' ' : ''}${ln}, ${addr}${apt ? ' ' + apt : ''}, ${city}, ${state} ${zip}, ${country}`;

          if (user && formData.get('saveAddress')) {
            nextAddresses = [
              ...nextAddresses,
              buildAddressRecord({
                firstName: fn,
                lastName: ln,
                address: addr,
                apartment: apt,
                city,
                state,
                zipCode: zip,
                country,
                isDefaultShipping: nextAddresses.length === 0,
                isDefaultBilling: nextAddresses.length === 0,
              }),
            ];
          }
        } else {
          const selectedAddr = user.addresses.find((a: any) => a.id === selectedAddressId);
          if (selectedAddr) {
            finalAddress = `${selectedAddr.firstName ? selectedAddr.firstName + ' ' : ''}${selectedAddr.lastName}, ${selectedAddr.address}${selectedAddr.apartment ? ' ' + selectedAddr.apartment : ''}, ${selectedAddr.city}, ${selectedAddr.state} ${selectedAddr.zipCode}, ${selectedAddr.country}`;
          }
        }

        if (sameAsShipping) {
          finalBillingAddress = finalAddress;
        } else {
          if (selectedBillingAddressId === 'new' || !user) {
            const fn = formData.get('newBillingAddress_firstName') as string;
            const ln = formData.get('newBillingAddress_lastName') as string;
            const addr = formData.get('newBillingAddress_address') as string;
            const apt = formData.get('newBillingAddress_apartment') as string;
            const city = formData.get('newBillingAddress_city') as string;
            const state = formData.get('newBillingAddress_state') as string;
            const zip = formData.get('newBillingAddress_zipCode') as string;
            const country = formData.get('newBillingAddress_country') as string;
            finalBillingAddress = `${fn ? fn + ' ' : ''}${ln}, ${addr}${apt ? ' ' + apt : ''}, ${city}, ${state} ${zip}, ${country}`;

            if (user && formData.get('saveBillingAddress')) {
              nextAddresses = [
                ...nextAddresses,
                buildAddressRecord({
                  firstName: fn,
                  lastName: ln,
                  address: addr,
                  apartment: apt,
                  city,
                  state,
                  zipCode: zip,
                  country,
                  isDefaultShipping: false,
                  isDefaultBilling: nextAddresses.length === 0,
                }),
              ];
            }
          } else {
            const selectedAddr = user.addresses.find((a: any) => a.id === selectedBillingAddressId);
            if (selectedAddr) {
              finalBillingAddress = `${selectedAddr.firstName ? selectedAddr.firstName + ' ' : ''}${selectedAddr.lastName}, ${selectedAddr.address}${selectedAddr.apartment ? ' ' + selectedAddr.apartment : ''}, ${selectedAddr.city}, ${selectedAddr.state} ${selectedAddr.zipCode}, ${selectedAddr.country}`;
            }
          }
        }
      }

      const note = formData.get('note') as string;
      const paymentMethod = paymentMethodOverride || selectedPayment;
      const finalNote = paymentReference
        ? `${note ? `${note}\n` : ''}Payment reference: ${paymentReference}`
        : note;

      const token = localStorage.getItem('prostore_token');

      if (user && JSON.stringify(nextAddresses) !== JSON.stringify(user.addresses || [])) {
        const profileRes = await fetch('/api/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ addresses: nextAddresses })
        });

        if (!profileRes.ok) {
          throw new Error('Unable to save your address details right now.');
        }
        invalidateCurrentUserProfile();
      }

      const orderData = {
        customer_id: user?.id || 'guest',
        customer_name: fullName || 'Guest',
        items: cart,
        status: 'Pending',
        paymentMethod: paymentMethod,
        shippingAddress: finalAddress,
        billingAddress: finalBillingAddress,
        deliveryMethod: deliveryMethod,
        email: email,
        phone: phone,
        note: finalNote,
        couponCode: appliedCoupon ? appliedCoupon.code : null,
        pointsToRedeem: pointsToRedeem
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(orderData)
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || 'Order failed');
      }

      const data = await res.json();
      clearApiCache('/api/orders');
      clearApiCache('/api/orders?scope=mine');
      storeOrderAccessToken(data.id, data.tracking_access_token);

      setTimeout(() => {
        setIsProcessing(false);
        onSuccess({
          orderId: data.id,
          trackingAccessToken: data.tracking_access_token || null,
        });
      }, 1500);
    } catch (error: any) {
      console.error(error);
      setCheckoutError(error?.message || 'Unable to place your order right now. Please try again.');
      setIsProcessing(false);
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitOrder(e.target as HTMLFormElement);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button onClick={onBack} className="flex items-center text-sm text-gray-500 hover:text-indigo-600 mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> กลับไปตะกร้าสินค้า
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Checkout Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded border border-slate-200 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
              <User className="w-5 h-5 text-indigo-600" />
              {user ? 'Customer Information' : 'Guest Checkout'}
              {user && <span className="text-sm font-normal text-slate-500 ml-2">(Member: {user.name})</span>}
            </h2>
            {checkoutError && (
              <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {checkoutError}
              </div>
            )}
            {/* Loyalty Points */}
            {user && user.points > 0 && (
              <div className="bg-indigo-50 p-4 rounded border border-indigo-100 mb-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-indigo-600" />
                    <span className="font-bold text-indigo-900">Loyalty Points</span>
                  </div>
                  <span className="text-sm font-medium text-indigo-700">Available: {user.points.toLocaleString()} pts</span>
                </div>
                <p className="text-xs text-indigo-600 mb-3">Redeem points for instant discount (1 point = ฿1)</p>
                
                {pointsToRedeem > 0 ? (
                  <div className="flex items-center justify-between bg-white p-2 rounded border border-indigo-200">
                    <span className="text-sm font-medium text-slate-700">Redeeming {pointsToRedeem.toLocaleString()} pts</span>
                    <button 
                      type="button" 
                      onClick={() => setPointsToRedeem(0)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      max={Math.min(user.points, totalBeforePoints)}
                      value={redeemPointsInput}
                      onChange={(e) => setRedeemPointsInput(e.target.value)}
                      placeholder="Enter points to redeem"
                      className="flex-1 px-3 py-2 text-sm rounded border border-indigo-200 focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const pts = parseInt(redeemPointsInput);
                        if (pts > 0 && pts <= user.points && pts <= totalBeforePoints) {
                          setPointsToRedeem(pts);
                          setRedeemPointsInput('');
                        } else {
                          alert('Invalid points amount');
                        }
                      }}
                      className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded hover:bg-indigo-700 transition-colors"
                    >
                      Redeem
                    </button>
                  </div>
                )}
              </div>
            )}

            <form id="checkout-form" ref={checkoutFormRef} onSubmit={handlePay} className="space-y-5">
              
              {/* Delivery Method Selection */}
              {shippingEnabled ? (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('shipping')}
                    className={`flex flex-col items-center justify-center gap-2 p-4 rounded border-2 transition-all ${
                      deliveryMethod === 'shipping' 
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <Truck className="w-6 h-6" />
                    <span className="font-bold text-sm">Standard Shipping</span>
                    <span className="text-xs opacity-75">Delivery to your address</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('pickup')}
                    className={`flex flex-col items-center justify-center gap-2 p-4 rounded border-2 transition-all ${
                      deliveryMethod === 'pickup' 
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <MapPin className="w-6 h-6" />
                    <span className="font-bold text-sm">Store Pickup</span>
                    <span className="text-xs opacity-75">Collect at store (Free)</span>
                  </button>
                </div>
              ) : (
                <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4 mb-6 flex items-center gap-4">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-indigo-600 shadow-sm">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-indigo-900">Delivery Method: Store Pickup</p>
                    <p className="text-xs text-indigo-700">Collect your items directly at our store location.</p>
                  </div>
                </div>
              )}

              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">Full Name (ຊື່)</label>
                    <input required name="fullName" type="text" defaultValue={user?.name} className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2.5 text-sm" placeholder="Enter your full name" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">Phone Number (ເບີໂທ)</label>
                  <input required name="phone" type="tel" defaultValue={user?.phone} className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2.5 text-sm" placeholder="020 xxxx xxxx" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">Email Address (ອີເມວ)</label>
                  <input name="email" type="email" defaultValue={user?.email} className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2.5 text-sm" placeholder="email@example.com (Optional)" />
                </div>
              </div>
              
              {/* Address Field - Only show if shipping is selected */}
              {deliveryMethod === 'shipping' && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden space-y-4"
                >
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">Shipping Address (ທີ່ຢູ່)</label>
                  
                  {user && user.addresses && user.addresses.length > 0 ? (
                    <div className="space-y-3">
                      {user.addresses.map((addr: any) => (
                        <label key={addr.id} className={`flex items-start gap-3 p-4 border rounded-xl cursor-pointer transition-all ${selectedAddressId === addr.id ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                          <input type="radio" name="addressSelection" value={addr.id} checked={selectedAddressId === addr.id} onChange={() => setSelectedAddressId(addr.id)} className="mt-1 text-indigo-600 focus:ring-indigo-500" />
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-sm text-slate-900">{addr.firstName} {addr.lastName}</span>
                              {addr.isDefaultShipping && <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Default</span>}
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {addr.address} {addr.apartment && `(${addr.apartment})`}<br/>
                              {addr.city}, {addr.state} {addr.zipCode}<br/>
                              {addr.country}
                            </p>
                          </div>
                        </label>
                      ))}
                      <label className={`flex items-center gap-3 p-4 border rounded-xl cursor-pointer transition-all ${selectedAddressId === 'new' ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                        <input type="radio" name="addressSelection" value="new" checked={selectedAddressId === 'new'} onChange={() => setSelectedAddressId('new')} className="text-indigo-600 focus:ring-indigo-500" />
                        <span className="font-bold text-sm text-slate-900 flex items-center gap-2"><Plus className="w-4 h-4" /> Add a new address</span>
                      </label>
                    </div>
                  ) : null}

                  {(!user || selectedAddressId === 'new') && (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4 mt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">First Name (Optional)</label>
                          <input name="newAddress_firstName" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="First name" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Last Name</label>
                          <input required={selectedAddressId === 'new'} name="newAddress_lastName" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="Last name" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Address</label>
                        <input required={selectedAddressId === 'new'} name="newAddress_address" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="Street address" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Apartment, suite, etc. (Optional)</label>
                        <input name="newAddress_apartment" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="Apartment, suite, etc." />
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-1">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">City</label>
                          <input required={selectedAddressId === 'new'} name="newAddress_city" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="City" />
                        </div>
                        <div className="col-span-1">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">State / Province</label>
                          <input required={selectedAddressId === 'new'} name="newAddress_state" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="State" />
                        </div>
                        <div className="col-span-1">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">ZIP Code</label>
                          <input required={selectedAddressId === 'new'} name="newAddress_zipCode" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="ZIP code" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Country</label>
                        <select required={selectedAddressId === 'new'} name="newAddress_country" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm">
                          <option value="US">United States</option>
                          <option value="TH">Thailand</option>
                          <option value="LA">Laos</option>
                          <option value="VN">Vietnam</option>
                          <option value="SG">Singapore</option>
                        </select>
                      </div>
                      {user && (
                        <div className="flex items-center gap-2 mt-2">
                          <input type="checkbox" id="saveAddress" name="saveAddress" className="rounded text-indigo-600 focus:ring-indigo-500" />
                          <label htmlFor="saveAddress" className="text-sm text-slate-600">Save this information for next time</label>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}

              {/* Billing Address Field */}
              {deliveryMethod === 'shipping' && (
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900">Billing Address (ที่อยู่ใบกำกับภาษี)</h3>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={sameAsShipping} onChange={(e) => setSameAsShipping(e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4" />
                    <span className="text-sm text-slate-700">Same as shipping address</span>
                  </label>
                  
                  {!sameAsShipping && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden space-y-4"
                    >
                      {user && user.addresses && user.addresses.length > 0 ? (
                        <div className="space-y-3">
                          {user.addresses.map((addr: any) => (
                            <label key={addr.id} className={`flex items-start gap-3 p-4 border rounded-xl cursor-pointer transition-all ${selectedBillingAddressId === addr.id ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                              <input type="radio" name="billingAddressSelection" value={addr.id} checked={selectedBillingAddressId === addr.id} onChange={() => setSelectedBillingAddressId(addr.id)} className="mt-1 text-indigo-600 focus:ring-indigo-500" />
                              <div className="flex-1">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-bold text-sm text-slate-900">{addr.firstName} {addr.lastName}</span>
                                  {addr.isDefaultBilling && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Default Billing</span>}
                                </div>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {addr.address} {addr.apartment && `(${addr.apartment})`}<br/>
                                  {addr.city}, {addr.state} {addr.zipCode}<br/>
                                  {addr.country}
                                </p>
                              </div>
                            </label>
                          ))}
                          <label className={`flex items-center gap-3 p-4 border rounded-xl cursor-pointer transition-all ${selectedBillingAddressId === 'new' ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                            <input type="radio" name="billingAddressSelection" value="new" checked={selectedBillingAddressId === 'new'} onChange={() => setSelectedBillingAddressId('new')} className="text-indigo-600 focus:ring-indigo-500" />
                            <span className="font-bold text-sm text-slate-900 flex items-center gap-2"><Plus className="w-4 h-4" /> Add a new billing address</span>
                          </label>
                        </div>
                      ) : null}

                      {(!user || selectedBillingAddressId === 'new') && (
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4 mt-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">First Name (Optional)</label>
                              <input name="newBillingAddress_firstName" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="First name" />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Last Name</label>
                              <input required={selectedBillingAddressId === 'new' && !sameAsShipping} name="newBillingAddress_lastName" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="Last name" />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Address</label>
                            <input required={selectedBillingAddressId === 'new' && !sameAsShipping} name="newBillingAddress_address" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="Street address" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Apartment, suite, etc. (Optional)</label>
                            <input name="newBillingAddress_apartment" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="Apartment, suite, etc." />
                          </div>
                          <div className="grid grid-cols-3 gap-4">
                            <div className="col-span-1">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">City</label>
                              <input required={selectedBillingAddressId === 'new' && !sameAsShipping} name="newBillingAddress_city" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="City" />
                            </div>
                            <div className="col-span-1">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">State / Province</label>
                              <input required={selectedBillingAddressId === 'new' && !sameAsShipping} name="newBillingAddress_state" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="State" />
                            </div>
                            <div className="col-span-1">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">ZIP Code</label>
                              <input required={selectedBillingAddressId === 'new' && !sameAsShipping} name="newBillingAddress_zipCode" type="text" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm" placeholder="ZIP code" />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Country</label>
                            <select required={selectedBillingAddressId === 'new' && !sameAsShipping} name="newBillingAddress_country" className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm">
                              <option value="US">United States</option>
                              <option value="TH">Thailand</option>
                              <option value="LA">Laos</option>
                              <option value="VN">Vietnam</option>
                              <option value="SG">Singapore</option>
                            </select>
                          </div>
                          {user && (
                            <div className="flex items-center gap-2 mt-2">
                              <input type="checkbox" id="saveBillingAddress" name="saveBillingAddress" className="rounded text-indigo-600 focus:ring-indigo-500" />
                              <label htmlFor="saveBillingAddress" className="text-sm text-slate-600">Save this information for next time</label>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">Note (ໝາຍເຫດ)</label>
                <textarea name="note" rows={2} className="w-full border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2.5 text-sm" placeholder="Additional instructions..."></textarea>
              </div>

              {/* Coupon Section */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">Discount Code</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter code"
                    disabled={!!appliedCoupon}
                    className="flex-1 border-slate-300 rounded shadow-sm focus:ring-indigo-500 focus:border-indigo-500 border p-2 text-sm uppercase"
                  />
                  {!appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={isCheckingCoupon || !couponCode}
                      className="bg-slate-800 text-white px-4 py-2 rounded text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
                    >
                      {isCheckingCoupon ? 'Checking...' : 'Apply'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="bg-rose-100 text-rose-600 px-4 py-2 rounded text-sm font-medium hover:bg-rose-200"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {couponError && <p className="text-rose-500 text-xs mt-1">{couponError}</p>}
                {appliedCoupon && (
                  <div className="mt-2 text-emerald-600 text-sm flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" />
                    Coupon applied: {appliedCoupon.code} (-฿{appliedCoupon.discount.toLocaleString()})
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-indigo-600" /> Payment Method
                  </h3>
                </div>
                
                <div className="space-y-3">
                  {/* Credit/Debit Card */}
                  <label className={`flex items-start gap-4 p-4 border rounded-xl cursor-pointer transition-all ${selectedPayment === 'Card' ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                    <input 
                      type="radio" 
                      name="paymentMethod" 
                      value="Card" 
                      checked={selectedPayment === 'Card'} 
                      onChange={() => setSelectedPayment('Card')}
                      className="mt-1 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">Credit / Debit Card</span>
                        <div className="flex gap-1">
                          <img src="https://upload.wikimedia.org/wikipedia/commons/5/5e/Visa_Inc._logo.svg" alt="Visa" className="h-4" referrerPolicy="no-referrer" />
                          <img src="https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg" alt="Mastercard" className="h-4" referrerPolicy="no-referrer" />
                        </div>
                      </div>
                      <p className="text-xs text-slate-500">Secure payment via Stripe</p>
                      
                      {selectedPayment === 'Card' && stripeEnabled && clientSecret && stripePromise && (
                        <div className="mt-4 p-4 border border-indigo-100 rounded-xl bg-white shadow-sm" onClick={(e) => e.stopPropagation()}>
                          <Elements stripe={stripePromise} options={{ clientSecret }}>
                            <StripePaymentForm amount={total} onSuccess={(paymentIntent) => {
                              if (!checkoutFormRef.current) {
                                setCheckoutError('Checkout form is unavailable. Please refresh and try again.');
                                return;
                              }
                              void submitOrder(checkoutFormRef.current, 'Card', paymentIntent.id);
                            }} />
                          </Elements>
                        </div>
                      )}
                      {selectedPayment === 'Card' && (!stripeEnabled || !stripePromise) && (
                        <div className="mt-4 p-4 border border-amber-200 rounded-xl bg-amber-50 text-sm text-amber-800">
                          Card payments are unavailable until Stripe is enabled and `VITE_STRIPE_PUBLIC_KEY` is configured.
                        </div>
                      )}
                    </div>
                  </label>

                  {/* BCELOne QR */}
                  <label className={`flex items-start gap-4 p-4 border rounded-xl cursor-pointer transition-all ${selectedPayment === 'BCELOne' ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                    <input 
                      type="radio" 
                      name="paymentMethod" 
                      value="BCELOne" 
                      checked={selectedPayment === 'BCELOne'} 
                      onChange={() => setSelectedPayment('BCELOne')}
                      className="mt-1 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">BCELOne QR</span>
                        <QrCode className="w-5 h-5 text-indigo-600" />
                      </div>
                      <p className="text-xs text-slate-500">Scan to pay with BCELOne app</p>
                    </div>
                  </label>

                  {/* Bank Transfer */}
                  <label className={`flex items-start gap-4 p-4 border rounded-xl cursor-pointer transition-all ${selectedPayment === 'Bank' ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                    <input 
                      type="radio" 
                      name="paymentMethod" 
                      value="Bank" 
                      checked={selectedPayment === 'Bank'} 
                      onChange={() => setSelectedPayment('Bank')}
                      className="mt-1 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">Bank Transfer</span>
                        <Building2 className="w-5 h-5 text-slate-400" />
                      </div>
                      <p className="text-xs text-slate-500">Transfer directly to our bank account</p>
                    </div>
                  </label>

                  {/* Cash on Delivery */}
                  {codEnabled && (
                    <label className={`flex items-start gap-4 p-4 border rounded-xl cursor-pointer transition-all ${selectedPayment === 'Cash' ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
                      <input 
                        type="radio" 
                        name="paymentMethod" 
                        value="Cash" 
                        checked={selectedPayment === 'Cash'} 
                        onChange={() => setSelectedPayment('Cash')}
                        className="mt-1 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-slate-900">Cash on Delivery (COD)</span>
                          <CreditCard className="w-5 h-5 text-slate-400" />
                        </div>
                        <p className="text-xs text-slate-500">Pay when you receive your items</p>
                      </div>
                    </label>
                  )}
                </div>

                <input type="hidden" name="payment" value={selectedPayment} />
              </div>
            </form>
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-5">
          <div className="bg-white p-6 sm:p-8 rounded border border-slate-200 shadow-sm sticky top-24">
            <h2 className="text-xl font-bold text-slate-900 mb-6">Order Summary</h2>
            
            <div className="space-y-4 mb-6 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
              {cart.map((item: any, i: number) => (
                <div key={i} className="flex gap-4 items-center">
                  <div className="text-slate-400 font-mono text-xs w-5 text-center shrink-0">{i + 1}.</div>
                  <img src={item.image} className="w-12 h-12 rounded object-cover bg-slate-100 border border-slate-200" />
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-slate-900 line-clamp-1">{item.name}</h4>
                    {item.variantId && item.variants ? (
                      <p className="text-[10px] text-slate-500">
                        {item.variants.find((v: any) => v.id === item.variantId)?.name}: {item.variants.find((v: any) => v.id === item.variantId)?.value}
                      </p>
                    ) : (item.selectedColor || item.selectedSize) ? (
                      <p className="text-[10px] text-slate-500">
                        {item.selectedColor && <span>{item.selectedColor} </span>}
                        {item.selectedSize && <span>{item.selectedSize}</span>}
                      </p>
                    ) : null}
                    <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                  </div>
                  <p className="text-sm font-bold text-slate-900 font-mono">฿{(item.price * item.quantity).toLocaleString()}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3 py-4 border-y border-gray-100 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>ยอดรวมสินค้า</span>
                <span>฿{subtotal.toLocaleString()}</span>
              </div>
              {(shippingEnabled || deliveryMethod !== 'pickup') && (
                <div className="flex justify-between text-gray-600">
                  <span>ค่าจัดส่ง {deliveryMethod === 'pickup' ? '(รับที่ร้าน)' : (shippingFee === 0 && <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full ml-1">ฟรีเมื่อซื้อครบ {freeShippingThreshold.toLocaleString()}฿</span>)}</span>
                  <span>{shippingFee === 0 ? 'ฟรี' : `฿${shippingFee}`}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600">
                <span>ภาษีมูลค่าเพิ่ม (VAT {(taxRate * 100).toLocaleString()}%)</span>
                <span>฿{vat.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>ส่วนลด (Discount)</span>
                  <span>-฿{discount.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
                </div>
              )}
              {pointsToRedeem > 0 && (
                <div className="flex justify-between text-indigo-600 font-medium">
                  <span>คะแนนสะสม (Points)</span>
                  <span>-฿{pointsToRedeem.toLocaleString()}</span>
                </div>
              )}
            </div>

            <div className="flex justify-between items-end py-6">
              <span className="text-base font-bold text-gray-900">ยอดชำระสุทธิ</span>
              <span className="text-3xl font-extrabold text-indigo-600">฿{total.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
            </div>

            {selectedPayment !== 'Card' && (
              <button 
                type="submit"
                form="checkout-form"
                disabled={isProcessing}
                className="w-full bg-indigo-600 text-white py-4 px-4 rounded-xl font-bold text-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 disabled:opacity-70"
              >
                {isProcessing ? (
                  <span className="animate-pulse">กำลังประมวลผล...</span>
                ) : (
                  <>ยืนยันการชำระเงิน <CheckCircle className="w-5 h-5" /></>
                )}
              </button>
            )}
            <p className="text-xs text-center text-gray-400 mt-4 flex items-center justify-center gap-1">
              <CheckCircle className="w-3 h-3" /> ข้อมูลของคุณถูกเข้ารหัสอย่างปลอดภัย
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

