import React, { useState } from 'react';
import { 
  LayoutDashboard, ShoppingBag, Package, Users, Settings, 
  CreditCard, Truck, Megaphone, Activity, 
  Bell, Gift, MessageSquare, Zap, FileText, BarChart3, Globe, Tag,
  Image as ImageIcon, Newspaper, TrendingUp
} from 'lucide-react';
import { mockOrders } from '../mockData';
import { useLanguage } from '../i18n/LanguageContext';
import POSView from './POSView';
import ProductCatalog from './ProductCatalog';
import { NavItem } from './admin/AdminShared';
import { ActivityLogView, DashboardView } from './admin/DashboardView';
import { OMSView, InventoryView, ShiftManagementView } from './admin/OperationsViews';
import { CRMView, KnowledgeBaseView, CouponsView } from './admin/CustomerViews';
import { FlashSaleView, ShowcaseView, DeliveryView, SlideShowView, NewsView, OPOStrategyView } from './admin/MarketingViews';
import { 
  AnalyticsView, IntegrationsView, InfrastructureView, 
  SettingsView, TranslationsView, StaffManagementView 
} from './admin/SystemViews';
import { ManagerDashboard } from './admin/ManagerDashboard';
import { AuthUser, canAccessAdminTab, isAdmin } from '../utils/auth';

interface AdminPanelProps {
  user?: AuthUser | null;
}

export default function AdminPanel({ user }: AdminPanelProps) {
  const { t } = useLanguage();
  const isAdminUser = isAdmin(user);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: 1, title: 'New Order #ORD-001', message: 'Received a new order from John Doe', time: '2 min ago', read: false, type: 'order' },
    { id: 2, title: 'Low Stock Alert', message: 'Product "Wireless Headphones" is running low (5 left)', time: '1 hour ago', read: false, type: 'alert' },
    { id: 3, title: 'Payment Confirmed', message: 'Payment for #ORD-002 has been verified', time: '3 hours ago', read: true, type: 'success' },
  ]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const setSafeActiveTab = (tab: string) => {
    if (!canAccessAdminTab(user, tab)) {
      setActiveTab('dashboard');
      return;
    }
    setActiveTab(tab);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardView onNavigate={setSafeActiveTab} />;
      case 'pos': return <POSView />;
      case 'oms': return <OMSView />;
      case 'inventory': return <InventoryView />;
      case 'shifts': return <ShiftManagementView />;
      case 'pim': return <ProductCatalog />;
      case 'marketing': return <CouponsView />;
      case 'flash-sales': return <FlashSaleView />;
      case 'knowledge-base': return <KnowledgeBaseView />;
      case 'logistics': return <DeliveryView />;
      case 'showcase': return <ShowcaseView />;
      case 'slideshow': return <SlideShowView />;
      case 'news': return <NewsView />;
      case 'opo-strategy': return <OPOStrategyView />;
      case 'analytics': return <AnalyticsView />;
      case 'manager-analytics': return <ManagerDashboard />;
      case 'staff': return isAdminUser ? <StaffManagementView /> : <DashboardView onNavigate={setSafeActiveTab} />;
      case 'settings': return isAdminUser ? <SettingsView /> : <DashboardView onNavigate={setSafeActiveTab} />;
      case 'integrations': return isAdminUser ? <IntegrationsView /> : <DashboardView onNavigate={setSafeActiveTab} />;
      case 'infrastructure': return isAdminUser ? <InfrastructureView /> : <DashboardView onNavigate={setSafeActiveTab} />;
      case 'translations': return isAdminUser ? <TranslationsView /> : <DashboardView onNavigate={setSafeActiveTab} />;
      case 'crm': return isAdminUser ? <CRMView /> : <DashboardView onNavigate={setSafeActiveTab} />;
      case 'activity-log': return isAdminUser ? <ActivityLogView onNavigate={setSafeActiveTab} /> : <DashboardView onNavigate={setSafeActiveTab} />;
      default: return <DashboardView onNavigate={setSafeActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 font-sans flex text-slate-900">
      {/* Sidebar - Technical Dark Theme */}
      <aside id="admin-sidebar" className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col fixed h-full z-10 shadow-xl">
        <div id="admin-logo" className="h-14 flex items-center px-6 border-b border-slate-800 shrink-0 bg-slate-950">
          <div className="w-7 h-7 bg-indigo-600 rounded flex items-center justify-center text-white font-bold mr-3 shadow-[0_0_15px_rgba(79,70,229,0.4)]">P</div>
          <span className="text-base font-bold text-slate-100 tracking-wide">{t('adminConsole')}</span>
        </div>
        
        <div id="admin-nav-menu" className="flex-1 py-6 px-3 space-y-0.5 overflow-y-auto custom-scrollbar">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 px-3 font-mono">{t('overview')}</div>
          <NavItem id="nav-dashboard" icon={<LayoutDashboard />} label={t('dashboard')} active={activeTab === 'dashboard'} onClick={() => setSafeActiveTab('dashboard')} />
          {isAdminUser && (
            <NavItem id="nav-activity-log" icon={<FileText />} label="Activity Log" active={activeTab === 'activity-log'} onClick={() => setSafeActiveTab('activity-log')} />
          )}
          <NavItem id="nav-analytics" icon={<BarChart3 />} label={t('analytics')} active={activeTab === 'analytics'} onClick={() => setSafeActiveTab('analytics')} />
          <NavItem id="nav-manager-analytics" icon={<TrendingUp />} label="Manager's Analytics" active={activeTab === 'manager-analytics'} onClick={() => setSafeActiveTab('manager-analytics')} />

          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-6 mb-2 px-3 font-mono">{t('operations')}</div>
          <NavItem id="nav-pos" icon={<CreditCard />} label={t('pos')} active={activeTab === 'pos'} onClick={() => setSafeActiveTab('pos')} />
          <NavItem id="nav-oms" icon={<ShoppingBag />} label={t('oms')} active={activeTab === 'oms'} onClick={() => setSafeActiveTab('oms')} />
          <NavItem id="nav-inventory" icon={<Package />} label={t('inventory')} active={activeTab === 'inventory'} onClick={() => setSafeActiveTab('inventory')} />
          <NavItem id="nav-shifts" icon={<Activity />} label="Shifts (ເປີດປິດກະ)" active={activeTab === 'shifts'} onClick={() => setSafeActiveTab('shifts')} />
          <NavItem id="nav-pim" icon={<Tag />} label={t('pim')} active={activeTab === 'pim'} onClick={() => setSafeActiveTab('pim')} />
          {isAdminUser && (
            <NavItem id="nav-crm" icon={<Users />} label={t('crm')} active={activeTab === 'crm'} onClick={() => setSafeActiveTab('crm')} />
          )}
          <NavItem id="nav-marketing" icon={<Gift />} label={t('marketing')} active={activeTab === 'marketing'} onClick={() => setSafeActiveTab('marketing')} />
          <NavItem id="nav-flash-sales" icon={<Zap />} label={t('flashSales')} active={activeTab === 'flash-sales'} onClick={() => setSafeActiveTab('flash-sales')} />
          <NavItem id="nav-knowledge-base" icon={<MessageSquare />} label={t('knowledgeBase')} active={activeTab === 'knowledge-base'} onClick={() => setSafeActiveTab('knowledge-base')} />
          <NavItem id="nav-logistics" icon={<Truck />} label={t('logistics')} active={activeTab === 'logistics'} onClick={() => setSafeActiveTab('logistics')} />
          {isAdminUser && (
            <NavItem id="nav-translations" icon={<FileText />} label={t('translationsAudit')} active={activeTab === 'translations'} onClick={() => setSafeActiveTab('translations')} />
          )}
          <NavItem id="nav-showcase" icon={<Megaphone />} label={t('showcase')} active={activeTab === 'showcase'} onClick={() => setSafeActiveTab('showcase')} />
          <NavItem id="nav-slideshow" icon={<ImageIcon />} label={t('slideshow')} active={activeTab === 'slideshow'} onClick={() => setSafeActiveTab('slideshow')} />
          <NavItem id="nav-news" icon={<Newspaper />} label={t('news')} active={activeTab === 'news'} onClick={() => setSafeActiveTab('news')} />
          <NavItem id="nav-opo-strategy" icon={<TrendingUp />} label={t('opoStrategy')} active={activeTab === 'opo-strategy'} onClick={() => setSafeActiveTab('opo-strategy')} />
          
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-6 mb-2 px-3 font-mono">{t('system')}</div>
          {isAdminUser && (
            <NavItem id="nav-settings" icon={<Settings />} label={t('settings')} active={activeTab === 'settings'} onClick={() => setSafeActiveTab('settings')} />
          )}
          {isAdminUser && (
            <NavItem id="nav-integrations" icon={<Settings />} label={t('integrations')} active={activeTab === 'integrations'} onClick={() => setSafeActiveTab('integrations')} />
          )}
          {isAdminUser && (
            <NavItem id="nav-staff" icon={<Users />} label="Staff (ພະນັກງານ)" active={activeTab === 'staff'} onClick={() => setSafeActiveTab('staff')} />
          )}
          {isAdminUser && (
            <NavItem id="nav-infrastructure" icon={<Activity />} label={t('infrastructure')} active={activeTab === 'infrastructure'} onClick={() => setSafeActiveTab('infrastructure')} />
          )}
        </div>
        
        <div id="admin-user-profile" className="p-4 border-t border-slate-800 shrink-0 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-indigo-900/50 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-sm">A</div>
            <div>
              <p className="text-sm font-medium text-slate-200">{user?.name || t('adminUser')}</p>
              <p className="text-[10px] text-slate-500 font-mono uppercase">{t('role')}: {user?.role || 'admin'}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col ml-64 min-w-0 bg-slate-50/50">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-20 shadow-sm backdrop-blur-sm bg-white/90">
          <h1 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            {activeTab === 'oms' ? t('oms') : 
             activeTab === 'pim' ? t('pim') :
             activeTab === 'crm' ? t('crm') :
             activeTab === 'activity-log' ? 'Activity Log' :
             t(activeTab)}
          </h1>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2 text-xs font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-100">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div> {t('systemOnline')}
            </span>
            
            {/* Notification Bell */}
            <div className="relative">
              <button 
                id="notification-btn"
                onClick={() => {
                  setIsNotificationsOpen(!isNotificationsOpen);
                  if (!isNotificationsOpen && unreadCount > 0) markAsRead();
                }}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full relative transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full"></span>
                )}
              </button>

              {/* Notification Dropdown */}
              {isNotificationsOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsNotificationsOpen(false)}></div>
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border border-slate-200 z-20 overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top-right ring-1 ring-black/5">
                    <div className="p-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                      <h3 className="font-semibold text-slate-900 text-sm">{t('notifications')}</h3>
                      <button className="text-[10px] text-indigo-600 hover:text-indigo-700 font-medium uppercase tracking-wide">{t('markAllRead')}</button>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.map(notification => (
                        <div key={notification.id} className={`p-3 border-b border-slate-50 hover:bg-slate-50 transition-colors ${!notification.read ? 'bg-indigo-50/40' : ''}`}>
                          <div className="flex gap-3">
                            <div className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${
                              notification.type === 'order' ? 'bg-blue-100 text-blue-600' :
                              notification.type === 'alert' ? 'bg-red-100 text-red-600' :
                              'bg-green-100 text-green-600'
                            }`}>
                              {notification.type === 'order' ? <ShoppingBag className="w-4 h-4" /> :
                               notification.type === 'alert' ? <Zap className="w-4 h-4" /> :
                               <Zap className="w-4 h-4" />}
                            </div>
                            <div>
                              <p className={`text-sm font-medium ${!notification.read ? 'text-slate-900' : 'text-slate-600'}`}>{notification.title}</p>
                              <p className="text-xs text-slate-500 mt-0.5 mb-1">{notification.message}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{notification.time}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="p-2 text-center border-t border-slate-100 bg-slate-50">
                      <button className="text-xs text-slate-500 hover:text-slate-900 font-medium py-1">{t('viewAllNotifications')}</button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        <div className="flex-1 p-8 overflow-y-auto">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}

