import React, { useMemo } from 'react';
import { 
  TrendingUp, ShoppingBag, Users, BarChart3, Tag, MessageSquare, Zap, Star, Server, ShieldCheck, Lock, CreditCard, FileText, Globe, Settings, Truck, Languages, AlertTriangle, CheckCircle, Database, HardDrive, Cpu, Activity, Info, LayoutGrid
} from 'lucide-react';
import { Order } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewHeader, KpiCard, StatusBadge } from './AdminShared';
import { useOrders } from '../../components/OrderContext';
import { useCustomers } from '../../components/CustomerContext';
import { useProducts } from '../../components/ProductContext';

export function DashboardView() {
  const { t } = useLanguage();
  const { orders } = useOrders();
  const { customers } = useCustomers();
  const { products } = useProducts();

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

  const sortedRecentOrders = useMemo(() => {
    return [...orders].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);
  }, [orders]);
  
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
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <h3 className="text-lg font-bold text-slate-900">{t('recentActivity')}</h3>
            <button className="text-indigo-600 text-xs font-medium hover:underline">{t('viewAll')}</button>
          </div>
          <div className="divide-y divide-slate-50">
            {sortedRecentOrders.map(order => (
              <div key={order.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{t('newOrder')} {order.id}</p>
                    <p className="text-xs text-slate-500">{t('by')} {order.customer} • {order.date}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">฿{order.total.toLocaleString()}</p>
                  <StatusBadge status={order.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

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

