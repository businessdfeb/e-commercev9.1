import assert from 'node:assert/strict';

import {
  consumeAdminNavigationContext,
  setAdminNavigationContext,
} from './adminNavigation.ts';

class SessionStorageMock {
  private store = new Map<string, string>();

  getItem(key: string) {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  setItem(key: string, value: string) {
    this.store.set(key, value);
  }

  removeItem(key: string) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }
}

const sessionStorageMock = new SessionStorageMock();

Object.defineProperty(globalThis, 'sessionStorage', {
  value: sessionStorageMock,
  configurable: true,
});

const testCases: Array<{ name: string; run: () => void }> = [
  {
    name: 'setAdminNavigationContext stores and consumeAdminNavigationContext returns matching tab data',
    run: () => {
      sessionStorageMock.clear();
      setAdminNavigationContext({ tab: 'pim', subTab: 'products', search: 'Audit Product' });

      const result = consumeAdminNavigationContext('pim');
      assert.deepEqual(result, { tab: 'pim', subTab: 'products', search: 'Audit Product' });
    },
  },
  {
    name: 'consumeAdminNavigationContext removes stored context after a successful read',
    run: () => {
      sessionStorageMock.clear();
      setAdminNavigationContext({ tab: 'staff', search: 'Staff One' });

      assert.deepEqual(consumeAdminNavigationContext('staff'), { tab: 'staff', search: 'Staff One' });
      assert.equal(consumeAdminNavigationContext('staff'), null);
    },
  },
  {
    name: 'consumeAdminNavigationContext leaves context untouched when requested tab does not match',
    run: () => {
      sessionStorageMock.clear();
      setAdminNavigationContext({ tab: 'knowledge-base', search: 'Return policy' });

      assert.equal(consumeAdminNavigationContext('pim'), null);
      assert.deepEqual(consumeAdminNavigationContext('knowledge-base'), { tab: 'knowledge-base', search: 'Return policy' });
    },
  },
];

let passed = 0;

for (const testCase of testCases) {
  testCase.run();
  passed += 1;
  console.log(`PASS ${testCase.name}`);
}

console.log(`Admin navigation tests passed: ${passed}/${testCases.length}`);
