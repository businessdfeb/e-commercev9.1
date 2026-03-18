import React, { useState, useEffect } from 'react';
import { 
  BarChart3, TrendingUp, ShoppingBag, Users, Globe, Server, ShieldCheck, Lock, CreditCard, FileText, Languages, Search, Filter, Save, CheckCircle, AlertTriangle, Database, HardDrive, Cpu, Activity, Info, MessageSquare, Mail, Star, Fingerprint, Linkedin, Facebook, Instagram, Youtube, Twitter,
  Plus, Edit, Trash2, RotateCcw, Download, Upload
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell
} from 'recharts';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewHeader, KpiCard, StatusBadge, ProgressBar } from './AdminShared';
import { translations, Language } from '../../i18n/translations';
import { GoogleGenAI } from '@google/genai';
import { useSettings } from '../../components/SettingsContext';
import { useOrders } from '../../components/OrderContext';
import { useCustomers } from '../../components/CustomerContext';
import { isAdmin } from '../../utils/auth';
import { validateSettingsImport } from '../../utils/settingsImport';
import { consumeAdminNavigationContext } from '../../utils/adminNavigation';

export function AnalyticsView() {
  const { t } = useLanguage();
  const { orders } = useOrders();
  const { customers, customerError, customerAccessDenied } = useCustomers();
  
  const analyticsData = React.useMemo(() => {
    // KPI Calculations
    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;
    const activeUsers = customers.length;
    const conversionRate = (totalOrders / (activeUsers * 5)) * 100; // Mock calculation

    // Sales Trend Data (Group by Date)
    const salesByDate: Record<string, { sales: number, orders: number }> = {};
    orders.forEach(order => {
      const parsed = new Date(order.date);
      const date = Number.isNaN(parsed.getTime())
        ? 'Unknown'
        : parsed.toLocaleDateString('en-US', { weekday: 'short' });
      if (!salesByDate[date]) {
        salesByDate[date] = { sales: 0, orders: 0 };
      }
      salesByDate[date].sales += order.total;
      salesByDate[date].orders += 1;
    });

    const salesData = Object.keys(salesByDate).map(date => ({
      name: date,
      sales: salesByDate[date].sales,
      orders: salesByDate[date].orders
    }));

    // If no data, provide some empty placeholders or keep the mock structure if preferred
    // For now, let's ensure we have at least some data points if orders is empty
    if (salesData.length === 0) {
      salesData.push({ name: 'Mon', sales: 0, orders: 0 });
    }

    // Category Data
    const categorySales: Record<string, number> = {};
    orders.forEach(order => {
      if (order.items) {
        order.items.forEach(item => {
          const category = item.category || 'Uncategorized';
          if (!categorySales[category]) {
            categorySales[category] = 0;
          }
          categorySales[category] += item.price * item.quantity;
        });
      }
    });

    const categoryData = Object.keys(categorySales).map(cat => ({
      name: cat,
      value: categorySales[cat]
    }));

    return {
      totalRevenue,
      totalOrders,
      activeUsers,
      conversionRate,
      salesData,
      categoryData
    };
  }, [orders, customers]);

  const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div id="analytics-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('analytics')} 
        description={t('analyticsDesc')}
        icon={BarChart3}
      />

      {customerError && (
        <div className={`rounded-2xl px-5 py-4 text-sm font-medium ${
          customerAccessDenied
            ? 'border border-amber-200 bg-amber-50 text-amber-900'
            : 'border border-rose-200 bg-rose-50 text-rose-700'
        }`}>
          {customerError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <KpiCard title={t('totalRevenue')} value={`฿${analyticsData.totalRevenue.toLocaleString()}`} trend="+15%" isPositive={true} />
        <KpiCard title={t('totalOrders')} value={analyticsData.totalOrders.toString()} trend="+8%" isPositive={true} />
        <KpiCard title={t('conversionRate')} value={`${analyticsData.conversionRate.toFixed(1)}%`} trend="+0.5%" isPositive={true} />
        <KpiCard title={t('activeUsers')} value={analyticsData.activeUsers.toLocaleString()} trend="+12%" isPositive={true} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">{t('salesTrend')}</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analyticsData.salesData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip 
                  contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                  formatter={(value: number) => [`฿${value.toLocaleString()}`, 'Sales']}
                />
                <Area type="monotone" dataKey="sales" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">{t('salesByCategory')}</h3>
          <div className="h-80 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analyticsData.categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {analyticsData.categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => [`฿${value.toLocaleString()}`, 'Sales']} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-4 pr-8">
              {analyticsData.categoryData.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: COLORS[index % COLORS.length]}}></div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{entry.name}</p>
                    <p className="text-[10px] text-slate-500">฿{entry.value.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function IntegrationsView() {
  const { t } = useLanguage();
  const [activeCategory, setActiveCategory] = useState('All');

  const integrations = [
    { id: '1', name: 'Stripe', category: 'Payment', status: 'Connected', icon: CreditCard, desc: 'Accept credit card payments globally.' },
    { id: '2', name: 'Twilio', category: 'SMS', status: 'Disconnected', icon: MessageSquare, desc: 'Send order updates via SMS.' },
    { id: '3', name: 'Google Analytics', category: 'Analytics', status: 'Connected', icon: BarChart3, desc: 'Track visitor behavior and sales.' },
    { id: '4', name: 'Mailchimp', category: 'Marketing', status: 'Connected', icon: Mail, desc: 'Automate email marketing campaigns.' }
  ];

  const categories = ['All', 'Payment', 'SMS', 'Analytics', 'Marketing'];

  return (
    <div id="integrations-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('integrations')} 
        description={t('integrationsDesc')}
        icon={Globe}
      />

      <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              activeCategory === cat ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t(cat.toLowerCase()) || cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {integrations.filter(i => activeCategory === 'All' || i.category === activeCategory).map(item => (
          <div key={item.id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                <item.icon className="w-6 h-6" />
              </div>
              <StatusBadge status={item.status} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">{item.name}</h3>
            <p className="text-sm text-slate-500 mb-6">{item.desc}</p>
            <button className={`w-full py-2 rounded-lg text-sm font-bold transition-all ${
              item.status === 'Connected' ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}>
              {item.status === 'Connected' ? t('configure') : t('connect')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InfrastructureView() {
  const { t } = useLanguage();
  
  return (
    <div id="infrastructure-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('infrastructure')} 
        description={t('infrastructureDesc')}
        icon={Server}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{t('serverStatus')}</h3>
              <p className="text-xs text-emerald-600 font-bold">{t('operational')}</p>
            </div>
          </div>
          <div className="space-y-4">
            <ProgressBar label={t('cpuUsage')} value={24} color="bg-emerald-500" />
            <ProgressBar label={t('memoryUsage')} value={42} color="bg-blue-500" />
            <ProgressBar label={t('diskUsage')} value={15} color="bg-amber-500" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{t('securityCompliance')}</h3>
              <p className="text-xs text-indigo-600 font-bold">{t('secure')}</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('sslCertificate')}</span>
              <span className="text-emerald-600 font-bold">{t('valid')}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('firewall')}</span>
              <span className="text-emerald-600 font-bold">{t('active')}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('ddosProtection')}</span>
              <span className="text-emerald-600 font-bold">{t('enabled')}</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{t('databaseHealth')}</h3>
              <p className="text-xs text-blue-600 font-bold">{t('healthy')}</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('uptime')}</span>
              <span className="text-slate-900 font-bold">99.99%</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('lastBackup')}</span>
              <span className="text-slate-900 font-bold">2 {t('hoursAgo')}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t('responseTime')}</span>
              <span className="text-slate-900 font-bold">45ms</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaffManagementView() {
  const { t } = useLanguage();
  const [navigationContext] = useState(() => consumeAdminNavigationContext('staff'));
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState(navigationContext?.search || '');
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', role: 'staff', phone: '',
    salary: 0, join_date: new Date().toISOString().split('T')[0],
    status: 'Active', position: '', department: ''
  });
  const adminUser = isAdmin(currentUser);
  const filteredStaff = staff.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    fetchCurrentUser();
    fetchStaff();
  }, []);

  const fetchCurrentUser = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      if (!token) return;
      const res = await fetch('/api/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) return;
      const data = await res.json();
      setCurrentUser(data.user);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchStaff = async () => {
    try {
      setError('');
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/staff', {
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (!res.ok) {
        if (res.status === 403) {
          setError('Only admins can manage staff accounts.');
          setStaff([]);
          return;
        }
        throw new Error('Failed to fetch staff');
      }
      const data = await res.json();
      setStaff(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;
    const token = localStorage.getItem('prostore_token');
    const url = editingStaff ? `/api/staff/${editingStaff.id}` : '/api/staff';
    const method = editingStaff ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        fetchStaff();
        setIsModalOpen(false);
        setEditingStaff(null);
        setFormData({
          name: '', email: '', password: '', role: 'staff', phone: '',
          salary: 0, join_date: new Date().toISOString().split('T')[0],
          status: 'Active', position: '', department: ''
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (item: any) => {
    if (!adminUser) return;
    setEditingStaff(item);
    setFormData({
      name: item.name,
      email: item.email,
      password: '',
      role: item.role,
      phone: item.phone || '',
      salary: item.salary || 0,
      join_date: item.join_date || new Date().toISOString().split('T')[0],
      status: item.status || 'Active',
      position: item.position || '',
      department: item.department || ''
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!adminUser) return;
    if (!confirm('Are you sure you want to delete this staff member?')) return;
    const token = localStorage.getItem('prostore_token');
    try {
      const res = await fetch(`/api/staff/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchStaff();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('staffManagement')} 
        description="Manage your team, roles, and payroll."
        icon={Users}
        actions={adminUser ? (
          <button onClick={() => { setEditingStaff(null); setIsModalOpen(true); }} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('addStaff')}
          </button>
        ) : undefined}
      />

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}

      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('search')}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('no')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('name')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('role')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('department')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('salary')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider text-right">{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStaff.map((item, index) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 text-slate-400 font-mono">{index + 1}</td>
                <td className="px-6 py-4">
                  <div className="font-bold text-slate-900">{item.name}</div>
                  <div className="text-xs text-slate-500">{item.email}</div>
                </td>
                <td className="px-6 py-4">
                  <span className="px-2 py-1 bg-slate-100 rounded text-[10px] font-bold uppercase text-slate-600">{item.role}</span>
                </td>
                <td className="px-6 py-4 text-slate-600">{item.department || '-'}</td>
                <td className="px-6 py-4 font-mono">฿{item.salary?.toLocaleString()}</td>
                <td className="px-6 py-4">
                  <StatusBadge status={item.status} />
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => handleEdit(item)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(item.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {adminUser && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
            <h3 className="text-xl font-bold text-slate-900 mb-6">{editingStaff ? 'Edit Staff Member' : 'Add New Staff Member'}</h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('fullName')}</label>
                <input 
                  type="text" 
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                  required 
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('email')}</label>
                <input 
                  type="email" 
                  value={formData.email}
                  onChange={e => setFormData({...formData, email: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                  required 
                />
              </div>
              {!editingStaff && (
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('password')}</label>
                  <input 
                    type="password" 
                    value={formData.password}
                    onChange={e => setFormData({...formData, password: e.target.value})}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                    placeholder="Leave blank for default"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('role')}</label>
                <select 
                  value={formData.role}
                  onChange={e => setFormData({...formData, role: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('phone')}</label>
                <input 
                  type="text" 
                  value={formData.phone}
                  onChange={e => setFormData({...formData, phone: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('salary')} (฿)</label>
                <input 
                  type="number" 
                  value={formData.salary}
                  onChange={e => setFormData({...formData, salary: parseFloat(e.target.value)})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('position')}</label>
                <input 
                  type="text" 
                  value={formData.position}
                  onChange={e => setFormData({...formData, position: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('department')}</label>
                <input 
                  type="text" 
                  value={formData.department}
                  onChange={e => setFormData({...formData, department: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm" 
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('status')}</label>
                <select 
                  value={formData.status}
                  onChange={e => setFormData({...formData, status: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>
              <div className="md:col-span-2 flex gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsView() {
  const { t } = useLanguage();
  const { settings, updateSettings, resetSettingsToDefaults, settingsError } = useSettings();
  const [saveNotice, setSaveNotice] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [actionError, setActionError] = useState('');
  const importInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleSave = () => {
    setActionError('');
    setSaveNotice(t('settingsSaved'));
    setTimeout(() => setSaveNotice(''), 1500);
  };

  const handleReset = async () => {
    setActionError('');
    setIsResetting(true);
    await resetSettingsToDefaults();
    setIsResetting(false);
    setSaveNotice('Settings reset to defaults.');
    setTimeout(() => setSaveNotice(''), 2000);
  };

  const handleExport = () => {
    setActionError('');
    const payload = JSON.stringify(settings, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `prostore-settings-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setSaveNotice('Settings exported.');
    setTimeout(() => setSaveNotice(''), 2000);
  };

  const handleImportClick = () => {
    setActionError('');
    importInputRef.current?.click();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setActionError('');
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Settings file must contain a JSON object.');
      }

      const allowedKeys = new Set(Object.keys(settings));
      const nextSettings = validateSettingsImport(parsed, allowedKeys);

      await updateSettings(nextSettings);
      setSaveNotice('Settings imported.');
      setTimeout(() => setSaveNotice(''), 2000);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to import settings right now.'
      );
    } finally {
      event.target.value = '';
    }
  };

  const handleChange = (key: keyof typeof settings, value: any) => {
    updateSettings({ [key]: value });
  };

  return (
    <div id="settings-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('settings')} 
        description={t('settingsDesc')}
        icon={Globe}
        actions={
          <div className="flex items-center gap-3">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              onClick={handleExport}
              className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Export settings
            </button>
            <button
              onClick={handleImportClick}
              className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2"
            >
              <Upload className="w-4 h-4" /> Import settings
            </button>
            <button
              onClick={handleReset}
              disabled={isResetting}
              className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" /> Reset to defaults
            </button>
            <button 
              onClick={handleSave}
              className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2"
            >
              <><Save className="w-4 h-4" /> {t('saveChanges')}</>
            </button>
          </div>
        }
      />

      {(settingsError || actionError || saveNotice) && (
        <div className={`rounded-xl px-4 py-3 text-sm ${(settingsError || actionError) ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'border border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
          {settingsError || actionError || saveNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* OPO Digital Identity */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-indigo-600" />
              {t('opoFramework')} (Digital Identity)
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Unified Handle</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">@</span>
                    <input 
                      type="text" 
                      className="w-full pl-8 p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                      placeholder="YourName"
                      value={settings.opoHandle?.replace('@', '')}
                      onChange={(e) => handleChange('opoHandle', `@${e.target.value}`)}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Unified Bio</label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                    placeholder="Short description with keywords"
                    value={settings.opoBio}
                    onChange={(e) => handleChange('opoBio', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Facebook className="w-3 h-3" /> Facebook
                  </label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs" 
                    value={settings.facebookUrl}
                    onChange={(e) => handleChange('facebookUrl', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Instagram className="w-3 h-3" /> Instagram
                  </label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs" 
                    value={settings.instagramUrl}
                    onChange={(e) => handleChange('instagramUrl', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <TrendingUp className="w-3 h-3" /> TikTok
                  </label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs" 
                    value={settings.tiktokUrl}
                    onChange={(e) => handleChange('tiktokUrl', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Linkedin className="w-3 h-3" /> LinkedIn
                  </label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs" 
                    value={settings.linkedinUrl}
                    onChange={(e) => handleChange('linkedinUrl', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Youtube className="w-3 h-3" /> YouTube
                  </label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs" 
                    value={settings.youtubeUrl}
                    onChange={(e) => handleChange('youtubeUrl', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Globe className="w-3 h-3" /> About.me
                  </label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs" 
                    value={settings.aboutMeUrl}
                    onChange={(e) => handleChange('aboutMeUrl', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* General Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-600" />
              {t('generalSettings')}
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('storeName')}</label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                    value={settings.storeName}
                    onChange={(e) => handleChange('storeName', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('storeEmail')}</label>
                  <input 
                    type="email" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                    value={settings.storeEmail}
                    onChange={(e) => handleChange('storeEmail', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('storeAddress')}</label>
                <textarea 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm h-24 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  value={settings.storeAddress}
                  onChange={(e) => handleChange('storeAddress', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('currency')}</label>
                  <select 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    value={settings.currency}
                    onChange={(e) => handleChange('currency', e.target.value)}
                  >
                    <option value="LAK">LAK (₭)</option>
                    <option value="THB">THB (฿)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('timezone')}</label>
                  <select 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    value={settings.timezone}
                    onChange={(e) => handleChange('timezone', e.target.value)}
                  >
                    <option value="Asia/Vientiane">Asia/Vientiane</option>
                    <option value="Asia/Bangkok">Asia/Bangkok</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-indigo-600" />
              {t('paymentSettings')}
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('enableStripe')}</p>
                  <p className="text-xs text-slate-500">Accept credit cards via Stripe</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.enableStripe ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('enableStripe', !settings.enableStripe)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.enableStripe ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('enablePayPal')}</p>
                  <p className="text-xs text-slate-500">Accept payments via PayPal</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.enablePayPal ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('enablePayPal', !settings.enablePayPal)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.enablePayPal ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('enableCOD')}</p>
                  <p className="text-xs text-slate-500">Allow Cash on Delivery</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.enableCOD ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('enableCOD', !settings.enableCOD)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.enableCOD ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
            </div>
          </div>

          {/* Shipping Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-600" />
              {t('shippingSettings')}
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('flatRateShipping')}</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">₭</span>
                    <input 
                      type="number" 
                      className="w-full pl-8 p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                      value={settings.flatRateShipping}
                      onChange={(e) => handleChange('flatRateShipping', parseInt(e.target.value))}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('freeShippingThreshold')}</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">₭</span>
                    <input 
                      type="number" 
                      className="w-full pl-8 p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                      value={settings.freeShippingThreshold}
                      onChange={(e) => handleChange('freeShippingThreshold', parseInt(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Checkout Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-indigo-600" />
              {t('checkoutSettings')}
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('enableGuestCheckout')}</p>
                  <p className="text-xs text-slate-500">{t('allowCustomersCheckoutNoAccount')}</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.enableGuestCheckout ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('enableGuestCheckout', !settings.enableGuestCheckout)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.enableGuestCheckout ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('requirePhoneVerification')}</p>
                  <p className="text-xs text-slate-500">{t('sendOtpToVerifyPhone')}</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.requirePhoneVerification ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('requirePhoneVerification', !settings.requirePhoneVerification)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.requirePhoneVerification ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
            </div>
          </div>

          {/* Loyalty Program */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Star className="w-5 h-5 text-indigo-600" />
              {t('loyaltyProgram')}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('pointsPerCurrency')}</label>
                <input 
                  type="number" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  value={settings.pointsPerCurrency}
                  onChange={(e) => handleChange('pointsPerCurrency', parseInt(e.target.value))}
                />
                <p className="text-[10px] text-slate-400 mt-1">1 point for every 1,000 LAK spent</p>
              </div>
            </div>
          </div>

          {/* Notification Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Mail className="w-5 h-5 text-indigo-600" />
              {t('notificationSettings')}
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('orderConfirmationEmail')}</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.orderConfirmationEmail ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('orderConfirmationEmail', !settings.orderConfirmationEmail)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.orderConfirmationEmail ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('shippingUpdatesEmail')}</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.shippingUpdatesEmail ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('shippingUpdatesEmail', !settings.shippingUpdatesEmail)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.shippingUpdatesEmail ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('smsNotifications')}</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.smsNotifications ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('smsNotifications', !settings.smsNotifications)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.smsNotifications ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
            </div>
          </div>

          {/* Security Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              {t('securitySettings')}
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{t('twoFactorAuth')}</p>
                  <p className="text-xs text-slate-500">{t('require2FAForAdmins')}</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.require2FAForAdmins ? 'bg-indigo-600' : 'bg-slate-200'}`}
                  onClick={() => handleChange('require2FAForAdmins', !settings.require2FAForAdmins)}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.require2FAForAdmins ? 'left-7' : 'left-1'}`}></div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('sessionTimeout')}</label>
                <input 
                  type="number" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  value={settings.sessionTimeout}
                  onChange={(e) => handleChange('sessionTimeout', parseInt(e.target.value))}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TranslationsView() {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLang, setSelectedLang] = useState<Language>('lo');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);

  // Force re-render when translations are updated
  const [updateTrigger, setUpdateTrigger] = useState(0);

  const baseLang = 'en';
  const targetLang = selectedLang;

  const baseKeys = Object.keys(translations[baseLang]) as (keyof typeof translations['en'])[];
  
  const audits = baseKeys.map((key, index) => {
    const enText = translations[baseLang][key];
    const targetText = (translations[targetLang] as any)[key];
    
    let status = 'Verified';
    if (!targetText) {
      status = 'Missing';
    } else if (targetText === enText && targetLang !== 'en') {
      status = 'Pending'; // Needs translation
    }

    return {
      id: String(index),
      key,
      en: enText,
      target: targetText || '',
      status
    };
  });

  const filteredAudits = audits.filter(a => 
    a.key.toLowerCase().includes(searchQuery.toLowerCase()) || 
    a.en.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.target.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalKeys = baseKeys.length;
  const translatedKeys = audits.filter(a => a.status === 'Verified').length;
  const pendingReview = audits.filter(a => a.status !== 'Verified').length;

  const handleEdit = (key: string, currentValue: string) => {
    setEditingKey(key);
    setEditValue(currentValue);
  };

  const handleSave = () => {
    if (editingKey) {
      (translations[targetLang] as any)[editingKey] = editValue;
      setEditingKey(null);
      setUpdateTrigger(prev => prev + 1);
    }
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(translations, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", "translations.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleAutoTranslate = async () => {
    const missingKeys = audits.filter(a => a.status === 'Missing' || a.status === 'Pending');
    if (missingKeys.length === 0) {
      alert('No missing translations to translate.');
      return;
    }

    if (!confirm(`Are you sure you want to auto-translate ${missingKeys.length} missing keys to ${selectedLang.toUpperCase()}? This may take a moment.`)) {
      return;
    }

    setIsTranslating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      // Process in batches of 20 to avoid token limits
      const batchSize = 20;
      for (let i = 0; i < missingKeys.length; i += batchSize) {
        const batch = missingKeys.slice(i, i + batchSize);
        const prompt = `Translate the following JSON object values from English to the language code '${selectedLang}'. Return ONLY a valid JSON object with the exact same keys and the translated values. Do not include markdown formatting or any other text.\n\n${JSON.stringify(
          batch.reduce((acc, curr) => ({ ...acc, [curr.key]: curr.en }), {})
        )}`;

        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          }
        });

        if (response.text) {
          try {
            const translatedBatch = JSON.parse(response.text.trim());
            for (const key in translatedBatch) {
              if (translatedBatch[key]) {
                (translations[targetLang] as any)[key] = translatedBatch[key];
              }
            }
            setUpdateTrigger(prev => prev + 1);
          } catch (e) {
            console.error('Failed to parse translation response:', e);
          }
        }
      }
      alert('Auto-translation completed successfully!');
    } catch (error) {
      console.error('Translation error:', error);
      alert('An error occurred during translation. Please check the console.');
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <div id="translations-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('translationsAudit')} 
        description={t('translationsAuditDesc')}
        icon={Languages}
        actions={
          <button 
            onClick={handleAutoTranslate}
            disabled={isTranslating || pendingReview === 0}
            className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTranslating ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Translating...</>
            ) : (
              <><Languages className="w-4 h-4" /> Auto Translate Missing</>
            )}
          </button>
        }
      />

      <div className="flex justify-end mb-4 gap-4 items-center">
        <select 
          value={selectedLang}
          onChange={(e) => setSelectedLang(e.target.value as Language)}
          className="bg-white border border-slate-200 rounded-lg px-4 py-2 text-sm font-medium text-slate-700 shadow-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        >
          <option value="lo">Lao</option>
          <option value="th">Thai</option>
          <option value="vi">Vietnamese</option>
          <option value="zh">Chinese</option>
          <option value="ja">Japanese</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title={t('totalKeys')} value={totalKeys.toString()} trend="" isPositive={true} />
        <KpiCard title={t('translatedKeys')} value={translatedKeys.toString()} trend={`${Math.round((translatedKeys/totalKeys)*100)}%`} isPositive={true} />
        <KpiCard title={t('pendingReview')} value={pendingReview.toString()} trend="" isPositive={false} />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('searchKeys')} 
              className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button onClick={handleExport} className="text-indigo-600 text-sm font-bold hover:underline">{t('exportTranslations')}</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('key')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">English</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">Target ({selectedLang.toUpperCase()})</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('status')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-right">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAudits.map((audit) => (
                <tr key={audit.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-indigo-600">{audit.key}</td>
                  <td className="px-6 py-4 text-slate-900 truncate max-w-[200px]" title={audit.en}>{audit.en}</td>
                  <td className="px-6 py-4 text-slate-900 font-medium truncate max-w-[200px]" title={audit.target}>{audit.target}</td>
                  <td className="px-6 py-4 text-center">
                    <StatusBadge status={audit.status} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => handleEdit(audit.key, audit.target)}
                      className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                    >
                      {t('edit')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredAudits.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              No translations found matching your search.
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editingKey && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Edit Translation</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Key</label>
                <input type="text" value={editingKey} disabled className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-sm text-slate-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">English (Reference)</label>
                <textarea 
                  value={translations['en'][editingKey as keyof typeof translations['en']]} 
                  disabled 
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-sm text-slate-500" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Target ({selectedLang.toUpperCase()})</label>
                <textarea 
                  value={editValue} 
                  onChange={(e) => setEditValue(e.target.value)}
                  rows={3}
                  className="w-full bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  autoFocus
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button 
                onClick={() => setEditingKey(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
              >
                {t('cancel')}
              </button>
              <button 
                onClick={handleSave}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
              >
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
