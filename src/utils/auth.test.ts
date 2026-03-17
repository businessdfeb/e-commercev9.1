import assert from 'node:assert/strict';

import {
  ADMIN_ONLY_TABS,
  canAccessAdminConsole,
  canAccessAdminTab,
  isAdminOnlyTab,
} from './auth.ts';

const adminUser = { role: 'admin' };
const staffUser = { role: 'staff' };
const customerUser = { role: 'customer' };

const testCases: Array<{ name: string; run: () => void }> = [
  {
    name: 'canAccessAdminConsole allows only admin and staff roles',
    run: () => {
      assert.equal(canAccessAdminConsole(adminUser), true);
      assert.equal(canAccessAdminConsole(staffUser), true);
      assert.equal(canAccessAdminConsole(customerUser), false);
      assert.equal(canAccessAdminConsole(null), false);
    },
  },
  {
    name: 'isAdminOnlyTab recognizes the protected admin tabs',
    run: () => {
      for (const tab of ADMIN_ONLY_TABS) {
        assert.equal(isAdminOnlyTab(tab), true);
      }
      assert.equal(isAdminOnlyTab('inventory'), false);
      assert.equal(isAdminOnlyTab('oms'), false);
    },
  },
  {
    name: 'canAccessAdminTab blocks staff from admin-only tabs but keeps shared tabs available',
    run: () => {
      assert.equal(canAccessAdminTab(staffUser, 'inventory'), true);
      assert.equal(canAccessAdminTab(staffUser, 'oms'), true);
      assert.equal(canAccessAdminTab(staffUser, 'activity-log'), false);
      assert.equal(canAccessAdminTab(staffUser, 'translations'), false);
    },
  },
  {
    name: 'canAccessAdminTab keeps customer users out of admin tabs entirely',
    run: () => {
      assert.equal(canAccessAdminTab(customerUser, 'inventory'), false);
      assert.equal(canAccessAdminTab(customerUser, 'settings'), false);
      assert.equal(canAccessAdminTab(undefined, 'dashboard'), false);
    },
  },
];

let passed = 0;

for (const testCase of testCases) {
  testCase.run();
  passed += 1;
  console.log(`PASS ${testCase.name}`);
}

console.log(`Auth utility tests passed: ${passed}/${testCases.length}`);
