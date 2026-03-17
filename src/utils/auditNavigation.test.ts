import assert from 'node:assert/strict';

import {
  buildAuditNavigationContext,
  formatAuditActionLabel,
  getAuditActionStatus,
  getAuditActionTarget,
  getAuditEmptyState,
  getAuditOrderingParam,
  sortAuditEntries,
} from './auditNavigation.ts';

const testCases: Array<{ name: string; run: () => void }> = [
  {
    name: 'buildAuditNavigationContext maps product actions to pim product search',
    run: () => {
      const result = buildAuditNavigationContext({
        id: '1',
        action: 'products.updated',
        details: 'Updated product "Audit Product".',
        timestamp: '2026-03-17T10:00:00Z',
      });

      assert.deepEqual(result, { tab: 'pim', subTab: 'products', search: 'Audit Product' });
    },
  },
  {
    name: 'buildAuditNavigationContext maps category actions to pim categories search',
    run: () => {
      const result = buildAuditNavigationContext({
        id: '2',
        action: 'categories.created',
        details: 'Created category "Wearables".',
        timestamp: '2026-03-17T10:00:00Z',
      });

      assert.deepEqual(result, { tab: 'pim', subTab: 'categories', search: 'Wearables' });
    },
  },
  {
    name: 'buildAuditNavigationContext maps delivery zone actions to logistics search',
    run: () => {
      const result = buildAuditNavigationContext({
        id: '3',
        action: 'delivery_zones.deleted',
        details: 'Deleted delivery zone "North".',
        timestamp: '2026-03-17T10:00:00Z',
      });

      assert.deepEqual(result, { tab: 'logistics', search: 'North' });
    },
  },
  {
    name: 'getAuditActionTarget and formatting helpers return friendly values',
    run: () => {
      assert.equal(getAuditActionTarget('flash_sales.created'), 'flash-sales');
      assert.equal(formatAuditActionLabel('knowledge_base.updated'), 'Knowledge base entry updated');
      assert.equal(getAuditActionStatus('staff.deleted'), 'Deleted');
      assert.equal(getAuditActionStatus('misc.event'), 'Active');
    },
  },
  {
    name: 'buildAuditNavigationContext returns null for unknown actions',
    run: () => {
      const result = buildAuditNavigationContext({
        id: '4',
        action: 'misc.event',
        details: 'Something happened.',
        timestamp: '2026-03-17T10:00:00Z',
      });

      assert.equal(result, null);
    },
  },
  {
    name: 'getAuditEmptyState returns filter-specific empty state when filters are active',
    run: () => {
      const result = getAuditEmptyState(true, '');

      assert.equal(result.title, 'No activity matches the current filters.');
      assert.equal(result.showClearFilters, true);
    },
  },
  {
    name: 'getAuditEmptyState returns default empty state when no filters are active',
    run: () => {
      const result = getAuditEmptyState(false, '');

      assert.equal(result.title, 'No admin activity logged yet.');
      assert.equal(result.showClearFilters, false);
    },
  },
  {
    name: 'getAuditEmptyState prioritizes explicit activity errors',
    run: () => {
      const result = getAuditEmptyState(true, 'Unable to load recent activity right now.');

      assert.equal(result.title, 'Unable to load recent activity right now.');
      assert.equal(result.showClearFilters, false);
    },
  },
  {
    name: 'sortAuditEntries sorts newest first by default option',
    run: () => {
      const result = sortAuditEntries([
        { id: '1', action: 'settings.updated', details: 'Older', timestamp: '2026-03-17T09:00:00Z' },
        { id: '2', action: 'settings.updated', details: 'Newer', timestamp: '2026-03-17T10:00:00Z' },
      ], 'newest');

      assert.deepEqual(result.map((entry) => entry.id), ['2', '1']);
    },
  },
  {
    name: 'sortAuditEntries sorts oldest first when requested',
    run: () => {
      const result = sortAuditEntries([
        { id: '1', action: 'settings.updated', details: 'Older', timestamp: '2026-03-17T09:00:00Z' },
        { id: '2', action: 'settings.updated', details: 'Newer', timestamp: '2026-03-17T10:00:00Z' },
      ], 'oldest');

      assert.deepEqual(result.map((entry) => entry.id), ['1', '2']);
    },
  },
  {
    name: 'getAuditOrderingParam maps sort order to API ordering',
    run: () => {
      assert.equal(getAuditOrderingParam('newest'), '-timestamp');
      assert.equal(getAuditOrderingParam('oldest'), 'timestamp');
    },
  },
];

let passed = 0;

for (const testCase of testCases) {
  testCase.run();
  passed += 1;
  console.log(`PASS ${testCase.name}`);
}

console.log(`Audit navigation tests passed: ${passed}/${testCases.length}`);
