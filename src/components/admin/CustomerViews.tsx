import React, { useState, useEffect } from 'react';
import { 
  Users, Search, Filter, Mail, MessageSquare, Trash2, Plus, Tag, FileText, HelpCircle, Save, X, Edit, Star
} from 'lucide-react';
import { Customer, Coupon } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewHeader, KpiCard, StatusBadge } from './AdminShared';
import { useCustomers } from '../CustomerContext';
import { isAdmin } from '../../utils/auth';
import { consumeAdminNavigationContext } from '../../utils/adminNavigation';

export function CRMView() {
  const { t } = useLanguage();
  const { customers, addCustomer, updateCustomer, deleteCustomer, customerAccessDenied, customerError } = useCustomers();
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Customer>>({
    name: '', email: '', phone: '', segment: 'New', totalSpent: 0, ordersCount: 0, lastOrderDate: '-', points: 0, notes: '', tags: []
  });
  const [tagInput, setTagInput] = useState('');

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEditClick = (customer: Customer, e: React.MouseEvent) => {
    e.stopPropagation();
    setFormData(customer);
    setIsEditModalOpen(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(t('deleteCustomerConfirm') || 'Delete this customer?')) {
      deleteCustomer(id);
    }
  };

  const handleAddClick = () => {
    setFormData({
      name: '', email: '', phone: '', segment: 'New', totalSpent: 0, ordersCount: 0, lastOrderDate: '-', points: 0, notes: '', tags: []
    });
    setIsEditModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.id) {
      updateCustomer(formData as Customer);
    } else {
      addCustomer({ ...formData, id: `C${Date.now()}` } as Customer);
    }
    setIsEditModalOpen(false);
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags?.includes(tagInput.trim())) {
      setFormData({ ...formData, tags: [...(formData.tags || []), tagInput.trim()] });
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setFormData({ ...formData, tags: formData.tags?.filter(t => t !== tag) });
  };

  return (
    <div id="crm-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('crm')} 
        description={t('crmDesc')}
        icon={Users}
        actions={!customerAccessDenied ? (
          <button onClick={handleAddClick} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('addCustomer')}
          </button>
        ) : undefined}
      />

      {customerError && (
        <div className={`rounded-xl px-4 py-3 text-sm ${
          customerAccessDenied
            ? 'border border-amber-200 bg-amber-50 text-amber-800'
            : 'border border-rose-200 bg-rose-50 text-rose-700'
        }`}>
          {customerError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <KpiCard title={t('totalCustomers')} value={customers.length.toString()} trend="+5%" isPositive={true} />
        <KpiCard title={t('activeCustomers')} value={customers.filter(c => c.ordersCount > 0).length.toString()} trend="+12%" isPositive={true} />
        <KpiCard title={t('avgOrderValue')} value={`฿${(customers.reduce((sum, c) => sum + c.totalSpent, 0) / (customers.length || 1)).toFixed(0)}`} trend="+3%" isPositive={true} />
        <KpiCard title={t('vipCustomers')} value={customers.filter(c => c.segment === 'VIP').length.toString()} trend="+1" isPositive={true} />
      </div>

      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex gap-3 items-center">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchCustomerPlaceholder')} 
              className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all w-64" 
            />
          </div>
          <button className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50 transition-all text-slate-600">
            <Filter className="w-4 h-4" /> {t('filter')}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">No.</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('customer')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('segment')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('totalOrders')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('totalSpent')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('points')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCustomers.map((customer, index) => (
                <tr key={customer.id} className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => setSelectedCustomer(customer)}>
                  <td className="px-6 py-4 text-center text-slate-400 font-mono text-xs">{index + 1}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
                        {customer.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{customer.name}</p>
                        <p className="text-xs text-slate-500">{customer.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                      customer.segment === 'VIP' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {customer.segment}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-700">{customer.ordersCount}</td>
                  <td className="px-6 py-4 font-bold text-slate-900">฿{customer.totalSpent.toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1 text-amber-600 font-bold">
                      <Star className="w-3 h-3 fill-amber-600" /> {customer.points || 0}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button disabled={customerAccessDenied} onClick={(e) => handleEditClick(customer, e)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors disabled:opacity-40 disabled:pointer-events-none">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button disabled={customerAccessDenied} onClick={(e) => handleDeleteClick(customer.id, e)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors disabled:opacity-40 disabled:pointer-events-none">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xl font-bold border-4 border-white shadow-sm">
                  {selectedCustomer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{selectedCustomer.name}</h3>
                  <p className="text-sm text-slate-500">{selectedCustomer.email}</p>
                </div>
              </div>
              <button onClick={() => setSelectedCustomer(null)} className="p-2 hover:bg-white rounded-full transition-colors">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-8">
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">{t('contactInfo')}</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-sm">
                      <Mail className="w-4 h-4 text-slate-400" />
                      <span className="text-slate-700">{selectedCustomer.email}</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <MessageSquare className="w-4 h-4 text-slate-400" />
                      <span className="text-slate-700">{selectedCustomer.phone}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">{t('customerSegment')}</h4>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                    selectedCustomer.segment === 'VIP' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {selectedCustomer.segment} Member
                  </span>
                </div>
                {selectedCustomer.tags && selectedCustomer.tags.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">{t('tags')}</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedCustomer.tags.map(tag => (
                        <span key={tag} className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-[10px] font-bold uppercase">{tag}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-6">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">{t('orderHistory')}</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">{t('totalOrders')}</span>
                      <span className="font-bold text-slate-900">{selectedCustomer.ordersCount}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">{t('totalSpent')}</span>
                      <span className="font-bold text-indigo-600">฿{selectedCustomer.totalSpent.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">{t('points')}</span>
                      <span className="font-bold text-amber-600">{selectedCustomer.points || 0}</span>
                    </div>
                  </div>
                </div>
                {selectedCustomer.notes && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">{t('notes')}</h4>
                    <p className="text-sm text-slate-600 bg-amber-50 p-3 rounded-lg border border-amber-100 italic">"{selectedCustomer.notes}"</p>
                  </div>
                )}
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex gap-3">
              <button className="flex-1 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 transition-all flex items-center justify-center gap-2">
                <Mail className="w-4 h-4" /> {t('sendEmail')}
              </button>
              <button onClick={(e) => { setSelectedCustomer(null); handleEditClick(selectedCustomer, e); }} className="flex-1 bg-white border border-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-sm hover:bg-slate-50 transition-all flex items-center justify-center gap-2">
                <Edit className="w-4 h-4" /> {t('editProfile')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit/Add Customer Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 animate-in zoom-in-95 duration-200 my-8">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-900">{formData.id ? t('editCustomer') : t('addCustomer')}</h3>
              <button onClick={() => setIsEditModalOpen(false)}><X className="w-5 h-5 text-slate-400 hover:text-slate-600" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('name')}</label>
                  <input 
                    type="text" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('email')}</label>
                  <input 
                    type="email" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={formData.email}
                    onChange={e => setFormData({...formData, email: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('phone')}</label>
                  <input 
                    type="tel" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('segment')}</label>
                  <select 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={formData.segment}
                    onChange={e => setFormData({...formData, segment: e.target.value as any})}
                  >
                    <option value="New">New</option>
                    <option value="Regular">Regular</option>
                    <option value="VIP">VIP</option>
                    <option value="Risk">Risk</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('points')}</label>
                  <input 
                    type="number" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={formData.points}
                    onChange={e => setFormData({...formData, points: parseInt(e.target.value)})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('tags')}</label>
                <div className="flex gap-2 mb-2 flex-wrap">
                  {formData.tags?.map(tag => (
                    <span key={tag} className="bg-indigo-50 text-indigo-600 px-2 py-1 rounded-md text-xs font-bold flex items-center gap-1">
                      {tag}
                      <button type="button" onClick={() => removeTag(tag)} className="hover:text-indigo-800"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    className="flex-1 p-2 border border-slate-200 rounded-lg text-sm"
                    placeholder={t('addTag')}
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  />
                  <button type="button" onClick={handleAddTag} className="bg-slate-100 text-slate-600 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-200 transition-all">{t('add')}</button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('notes')}</label>
                <textarea 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm h-24"
                  value={formData.notes}
                  onChange={e => setFormData({...formData, notes: e.target.value})}
                  placeholder={t('customerNotesPlaceholder')}
                />
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setIsEditModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useMarketing } from '../MarketingContext';

export function KnowledgeBaseView() {
  const { t } = useLanguage();
  const [navigationContext] = useState(() => consumeAdminNavigationContext('knowledge-base'));
  const { knowledgeBase, addKnowledgeBaseEntry, updateKnowledgeBaseEntry, deleteKnowledgeBaseEntry, knowledgeBaseError } = useCustomers();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<any | null>(null);
  const [newEntry, setNewEntry] = useState({ title: '', content: '', category: 'FAQ' });
  const [searchQuery, setSearchQuery] = useState(navigationContext?.search || '');
  const adminUser = isAdmin(currentUser);
  const filteredEntries = knowledgeBase.filter((entry) =>
    entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    entry.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    entry.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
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

    fetchCurrentUser();
  }, []);

  const openEditModal = (entry: any) => {
    setEditingEntry(entry);
    setNewEntry({ title: entry.title, content: entry.content, category: entry.category });
    setIsAddModalOpen(true);
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingEntry) {
      updateKnowledgeBaseEntry({ ...editingEntry, ...newEntry });
    } else {
      addKnowledgeBaseEntry({ ...newEntry, id: Date.now().toString() });
    }
    setIsAddModalOpen(false);
    setEditingEntry(null);
    setNewEntry({ title: '', content: '', category: 'FAQ' });
  };

  const deleteEntry = (id: string) => {
    if (!confirm('Delete this entry?')) return;
    deleteKnowledgeBaseEntry(id);
  };

  return (
    <div id="knowledge-base-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('knowledgeBase')} 
        description={t('knowledgeBaseDesc')}
        icon={HelpCircle}
        actions={adminUser ? (
          <button onClick={() => { setEditingEntry(null); setNewEntry({ title: '', content: '', category: 'FAQ' }); setIsAddModalOpen(true); }} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('addEntry')}
          </button>
        ) : undefined}
      />

      {knowledgeBaseError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {knowledgeBaseError}
        </div>
      )}

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full md:w-80">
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

      <div className="grid grid-cols-1 gap-4">
        {filteredEntries.map(entry => (
          <div key={entry.id} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-2 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-bold uppercase rounded mb-2 inline-block">
                  {entry.category}
                </span>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{entry.title}</h3>
                <p className="text-sm text-slate-500 mt-2">{entry.content}</p>
              </div>
              <div className="flex gap-2">
                <button disabled={!adminUser} onClick={() => openEditModal(entry)} className="p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all disabled:opacity-40 disabled:pointer-events-none">
                  <Edit className="w-5 h-5" />
                </button>
                <button disabled={!adminUser} onClick={() => deleteEntry(entry.id)} className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all disabled:opacity-40 disabled:pointer-events-none">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {adminUser && isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingEntry ? t('editEntry') : t('addEntry')}</h3>
            <form onSubmit={handleAddEntry} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('title')}</label>
                <input 
                  type="text" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={newEntry.title}
                  onChange={e => setNewEntry({...newEntry, title: e.target.value})}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('category')}</label>
                <input 
                  type="text" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={newEntry.category}
                  onChange={e => setNewEntry({...newEntry, category: e.target.value})}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('content')}</label>
                <textarea 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm h-32"
                  value={newEntry.content}
                  onChange={e => setNewEntry({...newEntry, content: e.target.value})}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function CouponsView() {
  const { t } = useLanguage();
  const [navigationContext] = useState(() => consumeAdminNavigationContext('marketing'));
  const { coupons, couponsError, addCoupon, updateCoupon, deleteCoupon } = useMarketing();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [searchQuery, setSearchQuery] = useState(navigationContext?.search || '');
  const [newCoupon, setNewCoupon] = useState<Partial<Coupon>>({
    code: '',
    discountType: 'percentage',
    discountValue: 0,
    minPurchase: 0,
    expiryDate: '',
    usageLimit: 100,
    status: 'Active'
  });
  const filteredCoupons = coupons.filter((coupon) =>
    coupon.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    coupon.status.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openEditModal = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setNewCoupon({
      ...coupon
    });
    setIsAddModalOpen(true);
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCoupon) {
      await updateCoupon({ ...editingCoupon, ...newCoupon } as Coupon);
    } else {
      await addCoupon({ ...newCoupon, id: Date.now().toString(), usedCount: 0 } as Coupon);
    }
    setIsAddModalOpen(false);
    setEditingCoupon(null);
    setNewCoupon({
      code: '',
      discountType: 'percentage',
      discountValue: 0,
      minPurchase: 0,
      expiryDate: '',
      usageLimit: 100,
      status: 'Active'
    });
  };

  const deleteCouponHandler = async (id: string) => {
    if (!confirm('Delete this coupon?')) return;
    await deleteCoupon(id);
  };

  return (
    <div id="coupons-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('coupons')} 
        description={t('couponsDesc')}
        icon={Tag}
        actions={
          <button onClick={() => {
            setEditingCoupon(null);
            setNewCoupon({
              code: '',
              discountType: 'percentage',
              discountValue: 0,
              minPurchase: 0,
              expiryDate: '',
              usageLimit: 100,
              status: 'Active'
            });
            setIsAddModalOpen(true);
          }} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('createCoupon')}
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title={t('activeCoupons')} value={coupons.filter(c => c.status === 'Active').length.toString()} trend="0" isPositive={true} />
        <KpiCard title={t('totalRedemptions')} value={coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0).toString()} trend="+15%" isPositive={true} />
        <KpiCard title={t('totalDiscountGiven')} value="฿45,000" trend="+8%" isPositive={true} />
      </div>

      {couponsError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {couponsError}
        </div>
      )}

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full md:w-80">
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

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">No.</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('code')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('discount')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('usage')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('expiry')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCoupons.map((coupon, index) => (
                <tr key={coupon.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-center text-slate-400 font-mono text-xs">{index + 1}</td>
                  <td className="px-6 py-4">
                    <span className="font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                      {coupon.code}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900">
                    {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `฿${coupon.discountValue?.toLocaleString()}`}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${Math.min(100, ((coupon.usedCount || 0) / (coupon.usageLimit || 1)) * 100)}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-slate-500">{coupon.usedCount}/{coupon.usageLimit}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500">{coupon.expiryDate}</td>
                  <td className="px-6 py-4">
                    <StatusBadge status={coupon.status || 'Active'} />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => openEditModal(coupon)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteCouponHandler(coupon.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingCoupon ? t('editCoupon') : t('createCoupon')}</h3>
            <form onSubmit={handleAddCoupon} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('code')}</label>
                <input 
                  type="text" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm font-mono"
                  value={newCoupon.code}
                  onChange={e => setNewCoupon({...newCoupon, code: e.target.value.toUpperCase()})}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('discountType')}</label>
                  <select 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={newCoupon.discountType}
                    onChange={e => setNewCoupon({...newCoupon, discountType: e.target.value as any})}
                  >
                    <option value="percentage">{t('percentage')}</option>
                    <option value="fixed">{t('fixedAmount')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('value')}</label>
                  <input 
                    type="number" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={newCoupon.discountValue}
                    onChange={e => setNewCoupon({...newCoupon, discountValue: parseInt(e.target.value)})}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('expiryDate')}</label>
                <input 
                  type="date" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={newCoupon.expiryDate}
                  onChange={e => setNewCoupon({...newCoupon, expiryDate: e.target.value})}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
