import assert from 'node:assert/strict';

import {
  getCheckoutCtaLabel,
  getCheckoutSettingsState,
  getDefaultCheckoutPaymentMethod,
  getShippingFee,
  isGuestCheckoutBlocked,
  normalizeSelectedPayment,
} from './checkoutSettings.ts';

const testCases: Array<{ name: string; run: () => void }> = [
  {
    name: 'guest checkout is blocked only when the setting is disabled for guests',
    run: () => {
      assert.equal(isGuestCheckoutBlocked(undefined, { enableGuestCheckout: false }), true);
      assert.equal(isGuestCheckoutBlocked(undefined, { enableGuestCheckout: true }), false);
      assert.equal(isGuestCheckoutBlocked({ role: 'customer' }, { enableGuestCheckout: false }), false);
    },
  },
  {
    name: 'checkout CTA label switches to sign-in prompt when guest checkout is blocked',
    run: () => {
      assert.equal(
        getCheckoutCtaLabel(undefined, { enableGuestCheckout: false }, 'Checkout'),
        'Sign in to Checkout',
      );
      assert.equal(
        getCheckoutCtaLabel({ role: 'customer' }, { enableGuestCheckout: false }, 'Checkout'),
        'Checkout',
      );
    },
  },
  {
    name: 'default payment falls back from card to cash or bank based on settings',
    run: () => {
      const cardEnabled = getCheckoutSettingsState({ enableStripe: true, enableCOD: true }, true);
      const cashOnly = getCheckoutSettingsState({ enableStripe: true, enableCOD: true }, false);
      const bankOnly = getCheckoutSettingsState({ enableStripe: false, enableCOD: false }, false);

      assert.equal(getDefaultCheckoutPaymentMethod(cardEnabled), 'Card');
      assert.equal(getDefaultCheckoutPaymentMethod(cashOnly), 'Cash');
      assert.equal(getDefaultCheckoutPaymentMethod(bankOnly), 'Bank');
    },
  },
  {
    name: 'selected payment is normalized when COD is disabled',
    run: () => {
      const checkoutSettings = getCheckoutSettingsState({ enableStripe: false, enableCOD: false }, false);
      assert.equal(normalizeSelectedPayment('Cash', checkoutSettings), 'Bank');
      assert.equal(normalizeSelectedPayment('BCELOne', checkoutSettings), 'BCELOne');
    },
  },
  {
    name: 'shipping fee honors pickup and free-shipping threshold settings',
    run: () => {
      const checkoutSettings = getCheckoutSettingsState({
        flatRateShipping: 50,
        freeShippingThreshold: 100,
      }, false);

      assert.equal(getShippingFee({ deliveryMethod: 'pickup', subtotal: 199, checkoutSettings }), 0);
      assert.equal(getShippingFee({ deliveryMethod: 'shipping', subtotal: 99, checkoutSettings }), 50);
      assert.equal(getShippingFee({ deliveryMethod: 'shipping', subtotal: 199, checkoutSettings }), 0);
    },
  },
];

let passed = 0;

for (const testCase of testCases) {
  testCase.run();
  passed += 1;
  console.log(`PASS ${testCase.name}`);
}

console.log(`Frontend checkout settings tests passed: ${passed}/${testCases.length}`);
