import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';

export function NavItem({ id, icon, label, active, onClick }: { id?: string, icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      id={id}
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
        active 
          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 translate-x-1' 
          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

export function ViewHeader({ title, description, icon: Icon, actions }: { title: string, description: string, icon: any, actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-100">
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{title}</h1>
          <p className="text-slate-500 text-sm font-medium">{description}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {actions}
      </div>
    </div>
  );
}

export function KpiCard({ id, title, value, trend, isPositive }: { id?: string, title: string, value: string, trend: string, isPositive: boolean }) {
  return (
    <div id={id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
      <div className="flex justify-between items-start mb-4">
        <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">{title}</p>
        <div className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${isPositive ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
          {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {trend}
        </div>
      </div>
      <p className="text-3xl font-black text-slate-900 group-hover:text-indigo-600 transition-colors">{value}</p>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const getStyles = () => {
    switch (status) {
      case 'Delivered':
      case 'Completed':
      case 'Active':
      case 'Healthy':
      case 'Operational':
        return 'bg-emerald-50 text-emerald-700 border-emerald-100';
      case 'Processing':
      case 'Shipped':
      case 'Pending':
        return 'bg-amber-50 text-amber-700 border-amber-100';
      case 'Cancelled':
      case 'Low Stock':
      case 'Critical':
        return 'bg-rose-50 text-rose-700 border-rose-100';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-100';
    }
  };

  return (
    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${getStyles()}`}>
      {status}
    </span>
  );
}

export function ProgressBar({ label, value, color }: { label: string, value: number, color: string }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-bold">
        <span className="text-slate-600">{label}</span>
        <span className="text-slate-900">{value}%</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${value}%` }}
        ></div>
      </div>
    </div>
  );
}
