import type { Settings } from '../types';
import type { AuthUser } from './auth';

export type DeliveryMethod = 'shipping' | 'pickup';
export type CheckoutPaymentMethod = 'Card' | 'BCELOne' | 'Bank' | 'Cash';

export interface CheckoutSettingsState {
  shippingEnabled: boolean;
  stripeEnabled: boolean;
  codEnabled: boolean;
  shippingRate: number;
  freeShippingThreshold: number;
  taxRate: number;
}

export const getCheckoutSettingsState = (
  settings?: Partial<Settings> & Record<string, unknown>,
  stripeConfigured = false,
): CheckoutSettingsState => ({
  shippingEnabled: Boolean(settings?.enableShipping ?? settings?.enable_shipping ?? true),
  stripeEnabled: Boolean((settings?.enableStripe !== false) && stripeConfigured),
  codEnabled: Boolean(settings?.enableCOD !== false),
  shippingRate: Number(settings?.flatRateShipping ?? 50),
  freeShippingThreshold: Number(settings?.freeShippingThreshold ?? 1000),
  taxRate: Number(settings?.taxRate ?? 7) / 100,
});

export const getDefaultCheckoutPaymentMethod = (
  checkoutSettings: CheckoutSettingsState,
): CheckoutPaymentMethod => {
  if (checkoutSettings.stripeEnabled) {
    return 'Card';
  }

  if (checkoutSettings.codEnabled) {
    return 'Cash';
  }

  return 'Bank';
};

export const normalizeSelectedPayment = (
  selectedPayment: CheckoutPaymentMethod,
  checkoutSettings: CheckoutSettingsState,
): CheckoutPaymentMethod => {
  if (selectedPayment === 'Card' && !checkoutSettings.stripeEnabled) {
    return getDefaultCheckoutPaymentMethod(checkoutSettings);
  }

  if (selectedPayment === 'Cash' && !checkoutSettings.codEnabled) {
    return getDefaultCheckoutPaymentMethod(checkoutSettings);
  }

  return selectedPayment;
};

export const getShippingFee = ({
  deliveryMethod,
  subtotal,
  checkoutSettings,
}: {
  deliveryMethod: DeliveryMethod;
  subtotal: number;
  checkoutSettings: CheckoutSettingsState;
}) => {
  if (deliveryMethod === 'pickup' || !checkoutSettings.shippingEnabled) {
    return 0;
  }

  return subtotal >= checkoutSettings.freeShippingThreshold ? 0 : checkoutSettings.shippingRate;
};

export const isGuestCheckoutBlocked = (
  user?: AuthUser | null,
  settings?: Partial<Settings> | null,
) => !user && settings?.enableGuestCheckout === false;

export const getCheckoutCtaLabel = (
  user: AuthUser | null | undefined,
  settings: Partial<Settings> | null | undefined,
  checkoutLabel: string,
) => (isGuestCheckoutBlocked(user, settings) ? 'Sign in to Checkout' : checkoutLabel);
