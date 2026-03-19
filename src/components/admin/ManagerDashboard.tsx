import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import { TrendingUp, PieChart, BarChart3, ArrowUpRight, ArrowDownRight, RefreshCcw, Search, History } from 'lucide-react';
import jsPDF from 'jspdf';
import { fetchJsonWithCache, clearApiCache } from '../../utils/apiCache';
import { subscribeOfflineConflictInvalidated } from '../../utils/offlineConflictEvents';

interface AnalyticsData {
  margins: {
    category: string;
    total_profit: number;
    total_revenue: number;
  }[];
  turnover: {
    name: string;
    units_sold: number;
    current_stock: number;
  }[];
  dailySales: {
    date: string;
    revenue: number;
    order_count: number;
  }[];
}

interface OfflineConflictAnalyticsData {
  total: number;
  retryCount: number;
  remapCount: number;
  cancelCount: number;
  remapRate: number;
  topRegister: { label: string; count: number } | null;
  topActor: { label: string; count: number } | null;
  trend: Array<{ date: string; retry: number; remap: number; cancel: number; total: number }>;
}

export function ManagerDashboard() {
  const CONFLICT_CACHE_TTL_MS = 750;
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [shiftSummary, setShiftSummary] = useState<any[]>([]);
  const [conflictHistory, setConflictHistory] = useState<any[]>([]);
  const [conflictAnalytics, setConflictAnalytics] = useState<OfflineConflictAnalyticsData | null>(null);
  const [conflictSearch, setConflictSearch] = useState('');
  const [conflictActor, setConflictActor] = useState('');
  const [conflictActionType, setConflictActionType] = useState('');
  const [conflictDateFrom, setConflictDateFrom] = useState('');
  const [conflictDateTo, setConflictDateTo] = useState('');
  const [conflictPage, setConflictPage] = useState(1);
  const [conflictPageSize, setConflictPageSize] = useState(10);
  const [conflictTotal, setConflictTotal] = useState(0);
  const [conflictHasNext, setConflictHasNext] = useState(false);
  const [conflictHasPrevious, setConflictHasPrevious] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const marginChartRef = useRef<SVGSVGElement>(null);
  const turnoverChartRef = useRef<SVGSVGElement>(null);
  const salesChartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  useEffect(() => {
    const handleConflictCacheInvalidation = () => {
      clearApiCache('/api/offline-conflicts/history');
      clearApiCache('/api/analytics/offline-conflicts');
      void fetchConflictHistory();
    };

    const unsubscribe = subscribeOfflineConflictInvalidated(handleConflictCacheInvalidation);
    return () => {
      unsubscribe();
    };
  }, [conflictSearch, conflictActor, conflictActionType, conflictDateFrom, conflictDateTo, conflictPage, conflictPageSize]);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('prostore_token');
      const [res, shiftRes, conflictRes, conflictAnalyticsRes] = await Promise.all([
        fetch('/api/analytics/manager', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }),
        fetch('/api/shifts', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }),
        fetch('/api/offline-conflicts/history', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }),
        fetch('/api/analytics/offline-conflicts', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }),
      ]);
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setData(null);
          setError('Manager analytics are available only to signed-in staff and admin accounts.');
          return;
        }
        throw new Error('Failed to fetch analytics');
      }
      if (!shiftRes.ok) {
        throw new Error('Failed to fetch shift summary.');
      }
      if (!conflictRes.ok) {
        throw new Error('Failed to fetch offline conflict history.');
      }
      if (!conflictAnalyticsRes.ok) {
        throw new Error('Failed to fetch offline conflict analytics.');
      }
      const result = await res.json();
      const shiftRows = await shiftRes.json();
      const conflictRows = await conflictRes.json();
      const conflictAnalyticsPayload = await conflictAnalyticsRes.json();
      setData(result.data);
      setShiftSummary(Array.isArray(shiftRows) ? shiftRows : (shiftRows?.results || []));
      setConflictHistory(Array.isArray(conflictRows) ? conflictRows : []);
      setConflictAnalytics(conflictAnalyticsPayload?.data || null);
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setError('Unable to load analytics right now.');
    } finally {
      setLoading(false);
    }
  };

  const fetchConflictHistory = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      const params = new URLSearchParams();
      if (conflictSearch.trim()) params.set('search', conflictSearch.trim());
      if (conflictActor.trim()) params.set('actor', conflictActor.trim());
      if (conflictActionType) params.set('action_type', conflictActionType);
      if (conflictDateFrom) params.set('date_from', conflictDateFrom);
      if (conflictDateTo) params.set('date_to', conflictDateTo);
      params.set('page', String(conflictPage));
      params.set('page_size', String(conflictPageSize));
      const query = params.toString();
      const [rowsPayload, analyticsPayload] = await Promise.all([
        fetchJsonWithCache<any>(`/api/offline-conflicts/history?${query}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }, CONFLICT_CACHE_TTL_MS),
        fetchJsonWithCache<any>(`/api/analytics/offline-conflicts?${query}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }, CONFLICT_CACHE_TTL_MS),
      ]);
      const rows = Array.isArray(rowsPayload) ? rowsPayload : (rowsPayload?.results || []);
      setConflictHistory(rows);
      setConflictTotal(typeof rowsPayload?.count === 'number' ? rowsPayload.count : rows.length);
      setConflictHasNext(Boolean(rowsPayload?.next));
      setConflictHasPrevious(Boolean(rowsPayload?.previous));
      setConflictAnalytics(analyticsPayload?.data || null);
    } catch (err) {
      console.error('Error fetching offline conflict history:', err);
    }
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const exportConflictHistory = async (format: 'json' | 'csv') => {
    try {
      const token = localStorage.getItem('prostore_token');
      const params = new URLSearchParams();
      if (conflictSearch.trim()) params.set('search', conflictSearch.trim());
      if (conflictActor.trim()) params.set('actor', conflictActor.trim());
      if (conflictActionType) params.set('action_type', conflictActionType);
      if (conflictDateFrom) params.set('date_from', conflictDateFrom);
      if (conflictDateTo) params.set('date_to', conflictDateTo);
      params.set('export_format', format);
      const res = await fetch(`/api/offline-conflicts/history?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) {
        throw new Error('Failed to export offline conflict history.');
      }
      const blob = await res.blob();
      const extension = format === 'json' ? 'json' : 'csv';
      const filename = `offline-conflict-history-${new Date().toISOString().split('T')[0]}.${extension}`;
      downloadBlob(blob, filename);
    } catch (err) {
      console.error('Error exporting offline conflict history:', err);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchConflictHistory();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [conflictSearch, conflictActor, conflictActionType, conflictDateFrom, conflictDateTo, conflictPage, conflictPageSize]);

  useEffect(() => {
    setConflictPage(1);
  }, [conflictSearch, conflictActor, conflictActionType, conflictDateFrom, conflictDateTo, conflictPageSize]);

  const conflictMetrics = React.useMemo(() => ({
    total: conflictAnalytics?.total || 0,
    remapCount: conflictAnalytics?.remapCount || 0,
    retryCount: conflictAnalytics?.retryCount || 0,
    cancelCount: conflictAnalytics?.cancelCount || 0,
    remapRate: conflictAnalytics?.remapRate || 0,
    topRegisterLabel: conflictAnalytics?.topRegister?.label || '',
    topRegister: conflictAnalytics?.topRegister
      ? `${conflictAnalytics.topRegister.label} (${conflictAnalytics.topRegister.count})`
      : 'No data',
    topActorLabel: conflictAnalytics?.topActor?.label || '',
    topActor: conflictAnalytics?.topActor
      ? `${conflictAnalytics.topActor.label} (${conflictAnalytics.topActor.count})`
      : 'No data',
  }), [conflictAnalytics]);

  const conflictTrend = conflictAnalytics?.trend || [];

  const trendMax = React.useMemo(
    () => Math.max(1, ...conflictTrend.map((entry) => entry.total)),
    [conflictTrend]
  );

  const resetConflictFilters = () => {
    setConflictSearch('');
    setConflictActor('');
    setConflictActionType('');
    setConflictDateFrom('');
    setConflictDateTo('');
    setConflictPage(1);
  };

  const applyConflictActionFilter = (action: '' | 'retry' | 'remap' | 'cancel') => {
    setConflictActionType(action);
  };

  const applyConflictRegisterFilter = (registerLabel: string) => {
    setConflictSearch(registerLabel);
  };

  const applyConflictActorFilter = (actorLabel: string) => {
    setConflictActor(actorLabel === 'System' ? '' : actorLabel);
  };

  const applyConflictDayFilter = (date: string) => {
    setConflictDateFrom(date);
    setConflictDateTo(date);
  };

  const exportShiftSummaryCsv = () => {
    const headers = ['Shift ID', 'Register', 'Cashier', 'Status', 'Orders', 'Sales', 'Starting Cash', 'Expected Cash', 'Actual Cash', 'Variance', 'Start Time', 'End Time'];
    const rows = shiftSummary.map((shift) => [
      shift.id,
      shift.register_label || 'Register 1',
      shift.userName || 'Unassigned',
      shift.status,
      shift.orderCount || 0,
      shift.salesTotal || 0,
      shift.starting_cash || 0,
      shift.expectedCash || 0,
      shift.actual_cash ?? '',
      shift.cashVariance ?? '',
      shift.start_time || '',
      shift.end_time || '',
    ]);
    const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `shift-summary-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const exportShiftSummaryPdf = () => {
    const pdf = new jsPDF('p', 'mm', 'a4');
    pdf.setFontSize(16);
    pdf.text("Shift Summary Report", 14, 18);
    pdf.setFontSize(9);
    let y = 28;
    shiftSummary.slice(0, 18).forEach((shift) => {
      const line = [
        shift.register_label || 'Register 1',
        shift.userName || 'Unassigned',
        `Orders: ${shift.orderCount || 0}`,
        `Sales: ฿${Number(shift.salesTotal || 0).toLocaleString()}`,
        `Variance: ฿${Number(shift.cashVariance || 0).toLocaleString()}`,
      ].join(' | ');
      pdf.text(line, 14, y);
      y += 8;
    });
    pdf.save(`shift-summary-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  useEffect(() => {
    if (!data) return;
    renderMarginChart();
    renderTurnoverChart();
    renderSalesChart();
  }, [data]);

  const renderMarginChart = () => {
    if (!marginChartRef.current || !data) return;
    const svg = d3.select(marginChartRef.current);
    svg.selectAll("*").remove();

    const width = 400;
    const height = 300;
    const margin = { top: 20, right: 20, bottom: 40, left: 60 };

    const x = d3.scaleBand()
      .domain(data.margins.map(d => d.category))
      .range([margin.left, width - margin.right])
      .padding(0.2);

    const y = d3.scaleLinear()
      .domain([0, d3.max(data.margins, (d: any) => d.total_revenue) as any || 0])
      .nice()
      .range([height - margin.bottom, margin.top]);

    // Revenue bars
    svg.append("g")
      .selectAll("rect")
      .data(data.margins)
      .join("rect")
      .attr("x", (d: any) => x(d.category)!)
      .attr("y", (d: any) => y(d.total_revenue))
      .attr("height", (d: any) => y(0) - y(d.total_revenue))
      .attr("width", x.bandwidth())
      .attr("fill", "#e2e8f0");

    // Profit bars (overlay)
    svg.append("g")
      .selectAll("rect")
      .data(data.margins)
      .join("rect")
      .attr("x", (d: any) => x(d.category)!)
      .attr("y", (d: any) => y(d.total_profit))
      .attr("height", (d: any) => y(0) - y(d.total_profit))
      .attr("width", x.bandwidth())
      .attr("fill", "#6366f1");

    svg.append("g")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x));

    svg.append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(d => `฿${d3.format(".0s")(d)}`));
  };

  const renderTurnoverChart = () => {
    if (!turnoverChartRef.current || !data) return;
    const svg = d3.select(turnoverChartRef.current);
    svg.selectAll("*").remove();

    const width = 400;
    const height = 300;
    const margin = { top: 20, right: 20, bottom: 60, left: 40 };

    const x = d3.scaleBand()
      .domain(data.turnover.map(d => d.name))
      .range([margin.left, width - margin.right])
      .padding(0.3);

    const y = d3.scaleLinear()
      .domain([0, d3.max(data.turnover, (d: any) => d.units_sold / (d.current_stock || 1)) as number || 1])
      .nice()
      .range([height - margin.bottom, margin.top]);

    svg.append("g")
      .selectAll("rect")
      .data(data.turnover)
      .join("rect")
      .attr("x", (d: any) => x(d.name)!)
      .attr("y", (d: any) => y(d.units_sold / (d.current_stock || 1)))
      .attr("height", (d: any) => y(0) - y(d.units_sold / (d.current_stock || 1)))
      .attr("width", x.bandwidth())
      .attr("fill", "#10b981")
      .attr("rx", 4);

    svg.append("g")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "end")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .style("font-size", "10px");

    svg.append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5));
  };

  const renderSalesChart = () => {
    if (!salesChartRef.current || !data) return;
    const svg = d3.select(salesChartRef.current);
    svg.selectAll("*").remove();

    const width = 800;
    const height = 300;
    const margin = { top: 20, right: 30, bottom: 40, left: 60 };

    const x = d3.scaleTime()
      .domain(d3.extent(data.dailySales, (d: any) => new Date(d.date)) as [Date, Date])
      .range([margin.left, width - margin.right]);

    const y = d3.scaleLinear()
      .domain([0, d3.max(data.dailySales, (d: any) => d.revenue) as any || 0])
      .nice()
      .range([height - margin.bottom, margin.top]);

    const line = d3.line<any>()
      .x(d => x(new Date(d.date)))
      .y(d => y(d.revenue))
      .curve(d3.curveMonotoneX);

    svg.append("path")
      .datum(data.dailySales)
      .attr("fill", "none")
      .attr("stroke", "#6366f1")
      .attr("stroke-width", 3)
      .attr("d", line);

    svg.append("g")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(7).tickFormat(d3.timeFormat("%b %d") as any));

    svg.append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(d => `฿${d3.format(".0s")(d)}`));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCcw className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manager's Analytics</h1>
          <p className="text-slate-500">Advanced business insights and performance metrics</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            id="manager-export-shift-csv-btn"
            onClick={exportShiftSummaryCsv}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            Export Shift CSV
          </button>
          <button 
            id="manager-export-shift-pdf-btn"
            onClick={exportShiftSummaryPdf}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            Export Shift PDF
          </button>
          <button 
            onClick={fetchAnalytics}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <RefreshCcw className="w-4 h-4" /> Refresh Data
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-indigo-50 rounded-lg">
              <TrendingUp className="w-6 h-6 text-indigo-600" />
            </div>
            <span className="flex items-center text-emerald-600 text-sm font-medium">
              <ArrowUpRight className="w-4 h-4" /> 12.5%
            </span>
          </div>
          <h3 className="text-slate-500 text-sm font-medium">Total Revenue</h3>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ฿{data?.dailySales.reduce((acc, curr) => acc + curr.revenue, 0).toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 mt-2">Last 30 days performance</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <PieChart className="w-6 h-6 text-emerald-600" />
            </div>
            <span className="flex items-center text-emerald-600 text-sm font-medium">
              <ArrowUpRight className="w-4 h-4" /> 8.2%
            </span>
          </div>
          <h3 className="text-slate-500 text-sm font-medium">Average Profit Margin</h3>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {data && data.margins.length > 0 
              ? (data.margins.reduce((acc, curr) => acc + (curr.total_profit / (curr.total_revenue || 1)), 0) / data.margins.length * 100).toFixed(1)
              : 0}%
          </p>
          <p className="text-xs text-slate-400 mt-2">Across all product categories</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-amber-50 rounded-lg">
              <BarChart3 className="w-6 h-6 text-amber-600" />
            </div>
            <span className="flex items-center text-red-600 text-sm font-medium">
              <ArrowDownRight className="w-4 h-4" /> 2.1%
            </span>
          </div>
          <h3 className="text-slate-500 text-sm font-medium">Inventory Health</h3>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {data && data.turnover.length > 0 
              ? (data.turnover.reduce((acc, curr) => acc + (curr.units_sold / (curr.current_stock || 1)), 0) / data.turnover.length).toFixed(2)
              : 0}x
          </p>
          <p className="text-xs text-slate-400 mt-2">Average turnover rate (Sales/Stock)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Margin Chart */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-indigo-600" /> Profit vs Revenue by Category
          </h3>
          <div className="flex justify-center">
            <svg ref={marginChartRef} width="400" height="300"></svg>
          </div>
          <div className="mt-4 flex justify-center gap-6 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-slate-200 rounded"></div>
              <span>Revenue</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-indigo-500 rounded"></div>
              <span>Profit</span>
            </div>
          </div>
        </div>

        {/* Turnover Chart */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-600" /> Inventory Turnover Rate (Top 10)
          </h3>
          <div className="flex justify-center">
            <svg ref={turnoverChartRef} width="400" height="300"></svg>
          </div>
          <p className="text-xs text-slate-400 text-center mt-4 italic">Higher value indicates faster moving inventory</p>
        </div>
      </div>

      {/* Sales Trend */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-600" /> 30-Day Revenue Trend
        </h3>
        <div className="flex justify-center overflow-x-auto">
          <svg ref={salesChartRef} width="800" height="300"></svg>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-amber-600" /> Offline Conflict History
            </h3>
            <p className="text-sm text-slate-500 mt-1">Review who retried, cancelled, or remapped offline POS conflicts.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              id="manager-clear-conflict-filters-btn"
              onClick={resetConflictFilters}
              className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Clear Conflict Filters
            </button>
            <button
              id="manager-export-conflict-json-btn"
              onClick={() => void exportConflictHistory('json')}
              className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Export Conflict JSON
            </button>
            <button
              id="manager-export-conflict-csv-btn"
              onClick={() => void exportConflictHistory('csv')}
              className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Export Conflict CSV
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            id="manager-conflict-total-card"
            onClick={resetConflictFilters}
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-slate-300 hover:bg-white"
          >
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Total events</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{conflictMetrics.total}</div>
            <div className="mt-1 text-sm text-slate-500">Retry, cancel, and remap actions in the current filter set.</div>
          </button>
          <button
            type="button"
            id="manager-conflict-remap-card"
            onClick={() => applyConflictActionFilter('remap')}
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-left transition hover:border-amber-300 hover:bg-amber-100"
          >
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-500">Remap rate</div>
            <div className="mt-2 text-2xl font-bold text-amber-900">{conflictMetrics.remapRate}%</div>
            <div className="mt-1 text-sm text-amber-700">
              {conflictMetrics.remapCount} remaps, {conflictMetrics.retryCount} retries, {conflictMetrics.cancelCount} cancellations
            </div>
          </button>
          <button
            type="button"
            id="manager-conflict-register-card"
            onClick={() => applyConflictRegisterFilter(conflictMetrics.topRegisterLabel)}
            disabled={!conflictMetrics.topRegisterLabel}
            className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-500">Top register</div>
            <div className="mt-2 text-lg font-bold text-indigo-900">{conflictMetrics.topRegister}</div>
            <div className="mt-1 text-sm text-indigo-700">Register appearing most often in the filtered conflict log.</div>
          </button>
          <button
            type="button"
            id="manager-conflict-actor-card"
            onClick={() => applyConflictActorFilter(conflictMetrics.topActorLabel)}
            disabled={!conflictMetrics.topActorLabel}
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left transition hover:border-emerald-300 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-500">Top actor</div>
            <div className="mt-2 text-lg font-bold text-emerald-900">{conflictMetrics.topActor}</div>
            <div className="mt-1 text-sm text-emerald-700">Staff/admin account handling the most conflict events.</div>
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <label className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="manager-conflict-search-input"
              value={conflictSearch}
              onChange={(event) => setConflictSearch(event.target.value)}
              placeholder="Search order, register, serial"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-indigo-500"
            />
          </label>
          <input
            id="manager-conflict-actor-input"
            value={conflictActor}
            onChange={(event) => setConflictActor(event.target.value)}
            placeholder="Filter by actor"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          />
          <select
            id="manager-conflict-action-select"
            value={conflictActionType}
            onChange={(event) => setConflictActionType(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="">All actions</option>
            <option value="retry">Retry</option>
            <option value="cancel">Cancel</option>
            <option value="remap">Remap</option>
          </select>
          <input
            id="manager-conflict-date-from"
            type="date"
            value={conflictDateFrom}
            onChange={(event) => setConflictDateFrom(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          />
          <input
            id="manager-conflict-date-to"
            type="date"
            value={conflictDateTo}
            onChange={(event) => setConflictDateTo(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">7-day Conflict Trend</h4>
              <p className="text-xs text-slate-500">Daily conflict actions after the current filters are applied.</p>
            </div>
          </div>
          {conflictTrend.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No trend data available for the selected range.</p>
          ) : (
            <div className="mt-4 grid gap-3 md:grid-cols-7">
              {conflictTrend.map((entry) => (
                <button
                  key={entry.date}
                  type="button"
                  data-testid="manager-conflict-trend-day"
                  onClick={() => applyConflictDayFilter(entry.date)}
                  className="rounded-lg border border-slate-200 bg-white p-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{entry.date.slice(5)}</div>
                  <div className="mt-3 h-24 flex items-end gap-1">
                    <div
                      className="w-full rounded-t bg-indigo-500"
                      style={{ height: `${(entry.retry / trendMax) * 100}%` }}
                      title={`Retry ${entry.retry}`}
                    />
                    <div
                      className="w-full rounded-t bg-amber-500"
                      style={{ height: `${(entry.remap / trendMax) * 100}%` }}
                      title={`Remap ${entry.remap}`}
                    />
                    <div
                      className="w-full rounded-t bg-rose-500"
                      style={{ height: `${(entry.cancel / trendMax) * 100}%` }}
                      title={`Cancel ${entry.cancel}`}
                    />
                  </div>
                  <div className="mt-3 text-xs text-slate-500">
                    <div>Retry {entry.retry}</div>
                    <div>Remap {entry.remap}</div>
                    <div>Cancel {entry.cancel}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">Time</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">Actor</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">Action</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {conflictHistory.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    No offline conflict history found for the current filters.
                  </td>
                </tr>
              ) : (
                conflictHistory.map((entry) => (
                  <tr key={entry.id} data-testid="manager-conflict-history-row" className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600">{new Date(entry.timestamp).toLocaleString()}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{entry.userName || 'System'}</td>
                    <td className="px-4 py-3 uppercase tracking-[0.2em] text-xs text-slate-500">
                      {String(entry.action || '').replace('pos.offline_conflicts.', '')}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{entry.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="text-sm text-slate-500">
            Showing {conflictHistory.length} of {conflictTotal || conflictHistory.length} conflict events
          </div>
          <div className="flex items-center gap-2">
            <select
              id="manager-conflict-page-size"
              value={conflictPageSize}
              onChange={(event) => setConflictPageSize(Number(event.target.value))}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value={10}>10 rows</option>
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
            </select>
            <button
              id="manager-conflict-prev-page"
              onClick={() => setConflictPage((current) => Math.max(1, current - 1))}
              disabled={!conflictHasPrevious}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <div className="min-w-16 text-center text-sm font-medium text-slate-700">Page {conflictPage}</div>
            <button
              id="manager-conflict-next-page"
              onClick={() => setConflictPage((current) => current + 1)}
              disabled={!conflictHasNext}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
