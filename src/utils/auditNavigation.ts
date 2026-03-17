import type { AuditLogEntry } from '../types.ts';
import type { AdminNavigationContext } from './adminNavigation.ts';

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'products.created': 'Product created',
  'products.updated': 'Product updated',
  'products.deleted': 'Product deleted',
  'categories.created': 'Category created',
  'categories.updated': 'Category updated',
  'categories.deleted': 'Category deleted',
  'flash_sales.created': 'Flash sale created',
  'flash_sales.updated': 'Flash sale updated',
  'flash_sales.deleted': 'Flash sale deleted',
  'knowledge_base.created': 'Knowledge base entry created',
  'knowledge_base.updated': 'Knowledge base entry updated',
  'knowledge_base.deleted': 'Knowledge base entry deleted',
  'settings.updated': 'Setting updated',
  'settings.created': 'Setting created',
  'staff.created': 'Staff account created',
  'staff.updated': 'Staff account updated',
  'staff.deleted': 'Staff account deleted',
  'coupons.created': 'Coupon created',
  'coupons.updated': 'Coupon updated',
  'coupons.deleted': 'Coupon deleted',
  'delivery_zones.created': 'Delivery zone created',
  'delivery_zones.updated': 'Delivery zone updated',
  'delivery_zones.deleted': 'Delivery zone deleted',
};

export const AUDIT_ACTION_TARGETS: Record<string, string> = {
  products: 'pim',
  categories: 'pim',
  flash_sales: 'flash-sales',
  knowledge_base: 'knowledge-base',
  settings: 'settings',
  staff: 'staff',
  coupons: 'marketing',
  delivery_zones: 'logistics',
};

export const AUDIT_SCOPE_LABELS: Record<string, string> = {
  products: 'Products',
  categories: 'Categories',
  flash_sales: 'Flash sales',
  knowledge_base: 'Knowledge base',
  settings: 'Settings',
  staff: 'Staff',
  coupons: 'Coupons',
  delivery_zones: 'Delivery zones',
};

export function formatAuditActionLabel(action: string) {
  return AUDIT_ACTION_LABELS[action] || action.replaceAll('.', ' ');
}

export function getAuditActionStatus(action: string) {
  if (action.endsWith('.created')) {
    return 'Created';
  }
  if (action.endsWith('.updated')) {
    return 'Updated';
  }
  if (action.endsWith('.deleted')) {
    return 'Deleted';
  }
  return 'Active';
}

export function getAuditActionTarget(action: string) {
  const [scope] = action.split('.');
  return AUDIT_ACTION_TARGETS[scope] || null;
}

export function buildAuditNavigationContext(entry: AuditLogEntry): AdminNavigationContext | null {
  const target = getAuditActionTarget(entry.action);
  if (!target) {
    return null;
  }

  const match = entry.details?.match(/"([^"]+)"/);
  const quotedValue = match?.[1]?.trim() || '';

  if (entry.action.startsWith('products.')) {
    return { tab: target, subTab: 'products', search: quotedValue };
  }
  if (entry.action.startsWith('categories.')) {
    return { tab: target, subTab: 'categories', search: quotedValue };
  }
  if (entry.action.startsWith('staff.')) {
    return { tab: target, search: quotedValue };
  }
  if (entry.action.startsWith('knowledge_base.')) {
    return { tab: target, search: quotedValue };
  }
  if (entry.action.startsWith('coupons.')) {
    return { tab: target, search: quotedValue };
  }
  if (entry.action.startsWith('delivery_zones.')) {
    return { tab: target, search: quotedValue };
  }
  if (entry.action.startsWith('flash_sales.')) {
    return { tab: target, search: quotedValue };
  }

  return { tab: target, search: quotedValue };
}

export function getAuditEmptyState(hasActiveFilters: boolean, activityError = '') {
  if (activityError) {
    return {
      title: activityError,
      description: hasActiveFilters
        ? 'Try a different search, action, or time range.'
        : 'New admin actions will appear here as your team works.',
      showClearFilters: false,
    };
  }

  if (hasActiveFilters) {
    return {
      title: 'No activity matches the current filters.',
      description: 'Try a different search, action, or time range.',
      showClearFilters: true,
    };
  }

  return {
    title: 'No admin activity logged yet.',
    description: 'New admin actions will appear here as your team works.',
    showClearFilters: false,
  };
}

export type AuditSortOrder = 'newest' | 'oldest';

export function sortAuditEntries(entries: AuditLogEntry[], sortOrder: AuditSortOrder) {
  return [...entries].sort((left, right) => {
    const leftTime = new Date(left.timestamp).getTime();
    const rightTime = new Date(right.timestamp).getTime();
    const safeLeftTime = Number.isNaN(leftTime) ? 0 : leftTime;
    const safeRightTime = Number.isNaN(rightTime) ? 0 : rightTime;

    return sortOrder === 'oldest'
      ? safeLeftTime - safeRightTime
      : safeRightTime - safeLeftTime;
  });
}

export function getAuditOrderingParam(sortOrder: AuditSortOrder) {
  return sortOrder === 'oldest' ? 'timestamp' : '-timestamp';
}
