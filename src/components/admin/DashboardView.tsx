import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { 
  TrendingUp, ShoppingBag, Users, BarChart3, Tag, MessageSquare, Zap, Star, Server, ShieldCheck, Lock, CreditCard, FileText, Globe, Settings, Truck, Languages, AlertTriangle, CheckCircle, Database, HardDrive, Cpu, Activity, Info, LayoutGrid, History, Search
} from 'lucide-react';
import { AuditLogEntry } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewHeader, KpiCard, StatusBadge } from './AdminShared';
import { useOrders } from '../../components/OrderContext';
import { useCustomers } from '../../components/CustomerContext';
import { useProducts } from '../../components/ProductContext';
import { getStoredAuthUser, isAdmin } from '../../utils/auth';
import { setAdminNavigationContext } from '../../utils/adminNavigation';
import { fetchJsonWithCache } from '../../utils/apiCache';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_SCOPE_LABELS,
  buildAuditNavigationContext,
  formatAuditActionLabel,
  getAuditActionStatus,
  getAuditActionTarget,
  getAuditEmptyState,
  getAuditOrderingParam,
  type AuditSortOrder,
} from '../../utils/auditNavigation';

const AUDIT_ACTION_OPTIONS = [
  { value: '', label: 'All actions' },
  ...Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({ value, label })),
];

const AUDIT_SCOPE_OPTIONS = [
  { value: '', label: 'All resources' },
  ...Object.entries(AUDIT_SCOPE_LABELS).map(([value, label]) => ({ value, label })),
];

const AUDIT_RANGE_OPTIONS = [
  { value: '', label: 'All time' },
  { value: '1', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
];

const AUDIT_DATE_PRESET_OPTIONS = [
  { value: 'this-week', label: 'This week' },
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
];

const AUDIT_SORT_OPTIONS: Array<{ value: AuditSortOrder, label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];

const AUDIT_LOADING_ROW_COUNT = 5;
const AUDIT_PAGE_SIZE_OPTIONS = [5, 25, 50, 100];
const AUDIT_CACHE_TTL_MS = 750;

function ActivityLogPanel({ fullPage = false, onNavigate }: { fullPage?: boolean, onNavigate?: (tab: string) => void }) {
  const { t } = useLanguage();
  const currentUser = getStoredAuthUser();
  const adminUser = isAdmin(currentUser);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [activityError, setActivityError] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityActor, setActivityActor] = useState('');
  const [activityScope, setActivityScope] = useState('');
  const [activityAction, setActivityAction] = useState('');
  const [activityDays, setActivityDays] = useState('');
  const [activityDateFrom, setActivityDateFrom] = useState('');
  const [activityDateTo, setActivityDateTo] = useState('');
  const [activitySortOrder, setActivitySortOrder] = useState<AuditSortOrder>('newest');
  const [activityPageSize, setActivityPageSize] = useState(5);
  const deferredActivitySearch = useDeferredValue(activitySearch);
  const deferredActivityActor = useDeferredValue(activityActor);
  const [activityPage, setActivityPage] = useState(1);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityHasNext, setActivityHasNext] = useState(false);
  const [activityHasPrevious, setActivityHasPrevious] = useState(false);

  useEffect(() => {
    const fetchAuditLogs = async () => {
      const token = localStorage.getItem('prostore_token');
      if (!token || !adminUser) {
        setAuditLogs([]);
        setActivityTotal(0);
        setActivityHasNext(false);
        setActivityHasPrevious(false);
        if (token && !adminUser) {
          setActivityError('Activity logs are only available to admin accounts.');
        }
        return;
      }

      try {
        setActivityLoading(true);
        setActivityError('');
        const params = new URLSearchParams();
        if (activityAction) {
          params.set('action', activityAction);
        }
        if (deferredActivitySearch.trim()) {
          params.set('search', deferredActivitySearch.trim());
        }
        if (deferredActivityActor.trim()) {
          params.set('actor', deferredActivityActor.trim());
        }
        if (activityScope) {
          params.set('scope', activityScope);
        }
        if (activityDays) {
          params.set('days', activityDays);
        }
        if (activityDateFrom) {
          params.set('date_from', activityDateFrom);
        }
        if (activityDateTo) {
          params.set('date_to', activityDateTo);
        }
        params.set('ordering', getAuditOrderingParam(activitySortOrder));
        params.set('page', String(activityPage));
        params.set('page_size', String(activityPageSize));
        const query = params.toString();
        const payload = await fetchJsonWithCache<any>(
          `/api/audit-logs${query ? `?${query}` : ''}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          },
          AUDIT_CACHE_TTL_MS,
        );
        if (payload && typeof payload === 'object' && 'detail' in payload && !('results' in payload)) {
          setAuditLogs([]);
          setActivityTotal(0);
          setActivityHasNext(false);
          setActivityHasPrevious(false);
          return;
        }
        const rows = Array.isArray(payload) ? payload : payload?.results || [];
        setAuditLogs(rows);
        setActivityTotal(typeof payload?.count === 'number' ? payload.count : rows.length);
        setActivityHasNext(Boolean(payload?.next));
        setActivityHasPrevious(Boolean(payload?.previous));
      } catch (error) {
        console.error('Error fetching audit logs:', error);
        setActivityError('Unable to load recent activity right now.');
      } finally {
        setActivityLoading(false);
      }
    };

    fetchAuditLogs();
  }, [adminUser, activityAction, deferredActivitySearch, deferredActivityActor, activityScope, activityDays, activityDateFrom, activityDateTo, activityPage, activityPageSize, showAllActivity, activitySortOrder]);

  useEffect(() => {
    setActivityPage(1);
  }, [activityAction, deferredActivitySearch, deferredActivityActor, activityScope, activityDays, activityDateFrom, activityDateTo, activityPageSize, showAllActivity, activitySortOrder]);

  const visibleActivity = auditLogs;
  const hasActiveFilters = Boolean(
    activitySearch.trim()
    || activityActor.trim()
    || activityScope
    || activityAction
    || activityDays
    || activityDateFrom
    || activityDateTo
  );
  const emptyState = getAuditEmptyState(hasActiveFilters, activityError);
  const activeAuditFilters = [
    activityScope ? {
      key: 'scope',
      label: AUDIT_SCOPE_OPTIONS.find((option) => option.value === activityScope)?.label || activityScope,
      clear: () => setActivityScope(''),
    } : null,
    activityAction ? {
      key: 'action',
      label: AUDIT_ACTION_OPTIONS.find((option) => option.value === activityAction)?.label || activityAction,
      clear: () => setActivityAction(''),
    } : null,
    activityActor.trim() ? {
      key: 'actor',
      label: `Actor: ${activityActor.trim()}`,
      clear: () => setActivityActor(''),
    } : null,
    activitySearch.trim() ? {
      key: 'search',
      label: `Search: ${activitySearch.trim()}`,
      clear: () => setActivitySearch(''),
    } : null,
    activityDays ? {
      key: 'days',
      label: AUDIT_RANGE_OPTIONS.find((option) => option.value === activityDays)?.label || activityDays,
      clear: () => setActivityDays(''),
    } : null,
    activityDateFrom ? {
      key: 'date-from',
      label: `From: ${activityDateFrom}`,
      clear: () => setActivityDateFrom(''),
    } : null,
    activityDateTo ? {
      key: 'date-to',
      label: `To: ${activityDateTo}`,
      clear: () => setActivityDateTo(''),
    } : null,
    activitySortOrder !== 'newest' ? {
      key: 'sort',
      label: AUDIT_SORT_OPTIONS.find((option) => option.value === activitySortOrder)?.label || activitySortOrder,
      clear: () => setActivitySortOrder('newest'),
    } : null,
  ].filter(Boolean) as Array<{ key: string; label: string; clear: () => void }>;

  const formatActivityTime = (timestamp: string) => {
    const parsed = new Date(timestamp);
    if (Number.isNaN(parsed.getTime())) {
      return timestamp;
    }
    return parsed.toLocaleString();
  };

  const toDateInputValue = (value: Date) => {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const applyDatePreset = (preset: 'this-week' | 'this-month' | 'last-month') => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let fromDate = today;
    let toDate = today;

    if (preset === 'this-week') {
      const dayOfWeek = today.getDay();
      const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      fromDate = new Date(today);
      fromDate.setDate(today.getDate() + mondayOffset);
    } else if (preset === 'this-month') {
      fromDate = new Date(today.getFullYear(), today.getMonth(), 1);
    } else {
      fromDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      toDate = new Date(today.getFullYear(), today.getMonth(), 0);
    }

    setActivityDays('');
    setActivityDateFrom(toDateInputValue(fromDate));
    setActivityDateTo(toDateInputValue(toDate));
  };

  const downloadFile = (content: BlobPart, type: string, filename: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const getAuditExportStamp = () => new Date().toISOString().slice(0, 10);

  const exportAuditLogsJson = () => {
    void exportAllAuditLogs('json');
  };

  const exportAuditLogsCsv = () => {
    void exportAllAuditLogs('csv');
  };

  const getDownloadFilename = (response: Response, fallbackExtension: 'json' | 'csv') => {
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/i);
    return match?.[1] || `prostore-audit-logs-${getAuditExportStamp()}.${fallbackExtension}`;
  };

  const buildAuditParams = (page: number, pageSize: number) => {
    const params = new URLSearchParams();
    if (activityAction) {
      params.set('action', activityAction);
    }
    if (deferredActivitySearch.trim()) {
      params.set('search', deferredActivitySearch.trim());
    }
    if (deferredActivityActor.trim()) {
      params.set('actor', deferredActivityActor.trim());
    }
    if (activityScope) {
      params.set('scope', activityScope);
    }
    if (activityDays) {
      params.set('days', activityDays);
    }
    if (activityDateFrom) {
      params.set('date_from', activityDateFrom);
    }
    if (activityDateTo) {
      params.set('date_to', activityDateTo);
    }
    params.set('ordering', getAuditOrderingParam(activitySortOrder));
    params.set('page', String(page));
    params.set('page_size', String(pageSize));
    return params;
  };

  const exportAllAuditLogs = async (format: 'json' | 'csv') => {
    const token = localStorage.getItem('prostore_token');
    if (!token || !adminUser) {
      return;
    }

    try {
      const params = buildAuditParams(1, activityPageSize);
      params.delete('page');
      params.delete('page_size');
      params.set('export_format', format);
      const res = await fetch(`/api/audit-logs/export?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!res.ok) {
        throw new Error('Failed to export audit logs');
      }

      const blob = await res.blob();
      const filename = getDownloadFilename(res, format);
      downloadFile(blob, blob.type || (format === 'json' ? 'application/json' : 'text/csv;charset=utf-8;'), filename);
    } catch (error) {
      console.error('Error exporting audit logs:', error);
      setActivityError('Unable to export audit logs right now.');
    }
  };
 
  return (
    <div className={`${fullPage ? 'bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden' : 'lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden'}`}>
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <div>
              <h3 className="text-lg font-bold text-slate-900">{fullPage ? 'Activity Log' : 'Recent Activity'}</h3>
              <p className="text-xs text-slate-500 mt-1">
                Showing {visibleActivity.length} of {activityTotal || visibleActivity.length} matching events
              </p>
              {activityLoading && (
                <p className="text-xs text-indigo-600 mt-1">Updating results...</p>
              )}
            </div>
            <div className="flex flex-col md:flex-row gap-2 items-stretch md:items-center">
              <button
                onClick={exportAuditLogsJson}
                disabled={!adminUser || !visibleActivity.length || activityLoading}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Export JSON
              </button>
              <button
                onClick={exportAuditLogsCsv}
                disabled={!adminUser || !visibleActivity.length || activityLoading}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Export CSV
              </button>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder={t('search')}
                  className="pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
                />
              </div>
              <input
                type="text"
                value={activityActor}
                onChange={(e) => setActivityActor(e.target.value)}
                placeholder="Actor or email"
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              />
              <select
                value={activityScope}
                onChange={(e) => setActivityScope(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              >
                {AUDIT_SCOPE_OPTIONS.map((option) => (
                  <option key={option.value || 'all-resources'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                value={activityAction}
                onChange={(e) => setActivityAction(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              >
                {AUDIT_ACTION_OPTIONS.map((option) => (
                  <option key={option.value || 'all'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                value={activityDays}
                onChange={(e) => {
                  setActivityDays(e.target.value);
                  if (e.target.value) {
                    setActivityDateFrom('');
                    setActivityDateTo('');
                  }
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              >
                {AUDIT_RANGE_OPTIONS.map((option) => (
                  <option key={option.value || 'all-time'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                {AUDIT_DATE_PRESET_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => applyDatePreset(option.value as 'this-week' | 'this-month' | 'last-month')}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700 hover:bg-slate-50"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={activityDateFrom}
                onChange={(e) => {
                  setActivityDays('');
                  setActivityDateFrom(e.target.value);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
                aria-label="Date from"
              />
              <input
                type="date"
                value={activityDateTo}
                onChange={(e) => {
                  setActivityDays('');
                  setActivityDateTo(e.target.value);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
                aria-label="Date to"
              />
              <select
                value={activitySortOrder}
                onChange={(e) => setActivitySortOrder(e.target.value as AuditSortOrder)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              >
                {AUDIT_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                value={String(activityPageSize)}
                onChange={(e) => {
                  const nextPageSize = Number(e.target.value) || 5;
                  setActivityPageSize(nextPageSize);
                  setShowAllActivity(nextPageSize > 5);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              >
                {AUDIT_PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option} / page
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  if (showAllActivity) {
                    setActivityPageSize(5);
                    setShowAllActivity(false);
                    return;
                  }
                  setActivityPageSize(25);
                  setShowAllActivity(true);
                }}
                disabled={activityLoading}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700"
              >
                {showAllActivity ? 'Show less' : 'View all'}
              </button>
            </div>
          </div>
          <div className="divide-y divide-slate-50">
            {activeAuditFilters.length > 0 && (
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-2">
                {activeAuditFilters.map((filterItem) => (
                  <button
                    key={filterItem.key}
                    onClick={filterItem.clear}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <span>{filterItem.label}</span>
                    <span className="text-slate-400">x</span>
                  </button>
                ))}
              </div>
            )}
            {activityLoading && visibleActivity.length === 0 && Array.from({ length: AUDIT_LOADING_ROW_COUNT }).map((_, index) => (
              <div key={`audit-skeleton-${index}`} className="p-4 flex items-center justify-between animate-pulse">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-slate-200" />
                  <div>
                    <div className="h-4 w-48 bg-slate-200 rounded" />
                    <div className="h-3 w-32 bg-slate-100 rounded mt-2" />
                  </div>
                </div>
                <div className="text-right">
                  <div className="h-3 w-24 bg-slate-200 rounded ml-auto" />
                  <div className="h-5 w-16 bg-slate-100 rounded mt-2 ml-auto" />
                </div>
              </div>
            ))}
            {visibleActivity.map((entry) => (
              <div
                key={entry.id}
                className={`p-4 flex items-center justify-between hover:bg-slate-50 transition-colors ${getAuditActionTarget(entry.action) && onNavigate ? 'cursor-pointer' : ''}`}
                onClick={() => {
                  const target = getAuditActionTarget(entry.action);
                  if (target && onNavigate) {
                    const context = buildAuditNavigationContext(entry);
                    if (context) {
                      setAdminNavigationContext(context);
                    }
                    onNavigate(target);
                  }
                }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{entry.details || entry.action}</p>
                    <p className="text-xs text-slate-500">{t('by')} {entry.userName || 'System'} • {formatActivityTime(entry.timestamp)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold tracking-wide text-slate-500">{formatAuditActionLabel(entry.action)}</p>
                  <StatusBadge status={getAuditActionStatus(entry.action)} />
                  {getAuditActionTarget(entry.action) && onNavigate && (
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        const target = getAuditActionTarget(entry.action);
                        if (target) {
                          const context = buildAuditNavigationContext(entry);
                          if (context) {
                            setAdminNavigationContext(context);
                          }
                          onNavigate(target);
                        }
                      }}
                      className="mt-2 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Open
                    </button>
                  )}
                </div>
              </div>
            ))}
            {visibleActivity.length === 0 && (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700">{emptyState.title}</p>
                <p className="mt-2 text-xs text-slate-500">{emptyState.description}</p>
                {emptyState.showClearFilters && (
                  <button
                    onClick={() => {
                      setActivitySearch('');
                      setActivityActor('');
                      setActivityScope('');
                      setActivityAction('');
                      setActivityDays('');
                      setActivityDateFrom('');
                      setActivityDateTo('');
                      setActivitySortOrder('newest');
                    }}
                    className="mt-4 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700 hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
          {showAllActivity && visibleActivity.length > 0 && (
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2">
              <button
                onClick={() => setActivityPage((page) => Math.max(1, page - 1))}
                disabled={!activityHasPrevious || activityLoading}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setActivityPage((page) => page + 1)}
                disabled={!activityHasNext || activityLoading}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          )}
    </div>
  );
}

export function ActivityLogView({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  return (
    <div id="activity-log-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader
        title="Activity Log"
        description="Review admin actions, filter events, and export audit history."
        icon={History}
      />
      <ActivityLogPanel fullPage onNavigate={onNavigate} />
    </div>
  );
}

export function DashboardView({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const { t } = useLanguage();
  const { orders } = useOrders();
  const { customers, customerError, customerAccessDenied } = useCustomers();
  const { products, productsError } = useProducts();

  const stats = useMemo(() => {
    const totalSales = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;
    const totalCustomers = customers.length;
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
    
    // Low stock logic (threshold < 20)
    const lowStockProducts = products.filter(p => p.stock < 20);

    return {
      totalSales,
      totalOrders,
      totalCustomers,
      avgOrderValue,
      lowStockProducts
    };
  }, [orders, customers, products]);
  
  return (
    <div id="dashboard-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('dashboard')} 
        description={t('dashboardDesc')}
        icon={LayoutGrid}
        actions={
          <div className="flex gap-2">
            <button className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-50 transition-all flex items-center gap-2">
              <FileText className="w-4 h-4" /> {t('exportReport')}
            </button>
            <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
              <Activity className="w-4 h-4" /> {t('liveView')}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard title={t('totalSales')} value={`฿${stats.totalSales.toLocaleString()}`} trend="+12.5%" isPositive={true} />
        <KpiCard title={t('totalOrders')} value={stats.totalOrders.toString()} trend="+5.2%" isPositive={true} />
        <KpiCard title={t('totalCustomers')} value={stats.totalCustomers.toLocaleString()} trend="+8.1%" isPositive={true} />
        <KpiCard title={t('avgOrderValue')} value={`฿${Math.round(stats.avgOrderValue).toLocaleString()}`} trend="-2.4%" isPositive={false} />
      </div>

      {productsError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-900">
          {productsError}
        </div>
      )}

      {customerError && (
        <div className={`rounded-2xl px-5 py-4 text-sm font-medium ${
          customerAccessDenied
            ? 'border border-amber-200 bg-amber-50 text-amber-900'
            : 'border border-rose-200 bg-rose-50 text-rose-700'
        }`}>
          {customerError}
        </div>
      )}

      {stats.lowStockProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-amber-900">{t('lowStockAlert')}</p>
            <p className="text-xs text-amber-700">{stats.lowStockProducts.length} {t('productsReachingLowStock')}</p>
          </div>
          <button className="text-amber-900 text-xs font-bold hover:underline">{t('viewInventory')}</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ActivityLogPanel onNavigate={onNavigate} />

        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">{t('systemHealth')}</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">{t('apiStatus')}</span>
              <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded">{t('operational')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">{t('database')}</span>
              <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded">{t('healthy')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">{t('storage')}</span>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded">42% {t('used') || 'Used'}</span>
            </div>
            <div className="pt-4 border-t border-slate-100">
              <p className="text-[10px] text-slate-400 uppercase font-bold mb-2">{t('activeSessions')}</p>
              <div className="flex -space-x-2">
                {[1,2,3,4].map(i => (
                  <div key={i} className="w-8 h-8 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center text-[10px] font-bold text-indigo-600">
                    U{i}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

