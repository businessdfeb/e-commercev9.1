import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import { TrendingUp, PieChart, BarChart3, ArrowUpRight, ArrowDownRight, RefreshCcw } from 'lucide-react';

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

export function ManagerDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const marginChartRef = useRef<SVGSVGElement>(null);
  const turnoverChartRef = useRef<SVGSVGElement>(null);
  const salesChartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/analytics/manager', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setData(null);
          setError('Manager analytics are available only to signed-in staff and admin accounts.');
          return;
        }
        throw new Error('Failed to fetch analytics');
      }
      const result = await res.json();
      setData(result.data);
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setError('Unable to load analytics right now.');
    } finally {
      setLoading(false);
    }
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
        <button 
          onClick={fetchAnalytics}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
        >
          <RefreshCcw className="w-4 h-4" /> Refresh Data
        </button>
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
    </div>
  );
}
