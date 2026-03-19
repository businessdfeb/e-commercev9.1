import React, { createContext, useContext, useState, useEffect } from 'react';
import { Customer, KnowledgeBaseEntry } from '../types';
import { canAccessAdminConsole, getStoredAuthUser, isAdmin } from '../utils/auth';
import { clearApiCache, fetchJsonWithCache } from '../utils/apiCache';

const KNOWLEDGE_BASE_CACHE_TTL_MS = 10_000;

interface CustomerContextType {
  customers: Customer[];
  knowledgeBase: KnowledgeBaseEntry[];
  customerAccessDenied: boolean;
  customerError: string;
  knowledgeBaseError: string;
  addCustomer: (customer: Customer) => void;
  updateCustomer: (customer: Customer) => void;
  deleteCustomer: (id: string) => void;
  addKnowledgeBaseEntry: (entry: KnowledgeBaseEntry) => Promise<void>;
  updateKnowledgeBaseEntry: (entry: KnowledgeBaseEntry) => Promise<void>;
  deleteKnowledgeBaseEntry: (id: string) => Promise<void>;
}

const CustomerContext = createContext<CustomerContextType | undefined>(undefined);

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerAccessDenied, setCustomerAccessDenied] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseEntry[]>([]);
  const [knowledgeBaseError, setKnowledgeBaseError] = useState('');

  const mapKnowledgeBaseEntry = (entry: any): KnowledgeBaseEntry => ({
    id: entry.id,
    title: entry.question || '',
    content: entry.answer || '',
    category: entry.keywords || 'FAQ',
  });

  const clearCustomerAuditCache = () => {
    clearApiCache('/api/audit-logs');
  };

  const fetchCustomers = async () => {
    const storedUser = getStoredAuthUser();
    if (!canAccessAdminConsole(storedUser)) {
      setCustomers([]);
      setCustomerAccessDenied(Boolean(storedUser));
      setCustomerError(storedUser ? 'Customer lookup is only available to signed-in staff and admin accounts.' : '');
      return;
    }

    try {
      setCustomerError('');
      setCustomerAccessDenied(false);
      const token = localStorage.getItem('prostore_token');
      const data = await fetchJsonWithCache<any>('/api/customers', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });

      if (Array.isArray(data)) {
        setCustomers(data);
        // Save to offline storage
        try {
          const { offlineStore } = await import('../utils/offlineStore');
          await offlineStore.saveCustomers(data);
        } catch (offlineErr) {
          console.error('Error saving customers to offline storage:', offlineErr);
        }
      } else {
        setCustomers([]);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      // Try to load from offline storage if fetch fails
      try {
        const { offlineStore } = await import('../utils/offlineStore');
        const offlineCustomers = await offlineStore.getCustomers();
        if (offlineCustomers && offlineCustomers.length > 0) {
          console.log('Using offline customers');
          setCustomers(offlineCustomers);
        } else {
          setCustomers([]);
          setCustomerError('Unable to load customer data right now.');
        }
      } catch (offlineErr) {
        setCustomers([]);
        setCustomerError('Unable to load customer data right now.');
      }
    }
  };

  useEffect(() => {
    fetchCustomers();
    fetchKnowledgeBase();
  }, []);

  const addCustomer = (customer: Customer) => {
    clearApiCache('/api/customers');
    setCustomers(prev => [...prev, customer]);
  };

  const updateCustomer = (updatedCustomer: Customer) => {
    clearApiCache('/api/customers');
    setCustomers(prev => prev.map(c => c.id === updatedCustomer.id ? updatedCustomer : c));
  };

  const deleteCustomer = (id: string) => {
    clearApiCache('/api/customers');
    setCustomers(prev => prev.filter(c => c.id !== id));
  };

  const fetchKnowledgeBase = async () => {
    try {
      setKnowledgeBaseError('');
      const token = localStorage.getItem('prostore_token');
      const data = await fetchJsonWithCache<any>('/api/knowledge-base', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      }, KNOWLEDGE_BASE_CACHE_TTL_MS);
      const rows = Array.isArray(data) ? data : data?.results;
      if (Array.isArray(rows)) {
        setKnowledgeBase(rows.map(mapKnowledgeBaseEntry));
      }
    } catch (err) {
      console.error('Error fetching knowledge base:', err);
      setKnowledgeBaseError('Unable to load knowledge base right now.');
    }
  };

  const addKnowledgeBaseEntry = async (entry: KnowledgeBaseEntry) => {
    try {
      setKnowledgeBaseError('');
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/knowledge-base', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          id: entry.id,
          question: entry.title,
          answer: entry.content,
          keywords: entry.category,
        })
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setKnowledgeBaseError('Knowledge base entries can only be changed by admin accounts.');
          return;
        }
        throw new Error('Failed to add knowledge base entry');
      }
      const data = await res.json();
      clearApiCache('/api/knowledge-base');
      clearCustomerAuditCache();
      setKnowledgeBase(prev => [...prev, mapKnowledgeBaseEntry(data)]);
    } catch (err) {
      console.error('Error adding knowledge base entry:', err);
      setKnowledgeBaseError('Unable to save knowledge base entry right now.');
    }
  };

  const updateKnowledgeBaseEntry = async (updatedEntry: KnowledgeBaseEntry) => {
    const previous = knowledgeBase;
    setKnowledgeBase(prev => prev.map(e => e.id === updatedEntry.id ? updatedEntry : e));
    try {
      setKnowledgeBaseError('');
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/knowledge-base/${updatedEntry.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          question: updatedEntry.title,
          answer: updatedEntry.content,
          keywords: updatedEntry.category,
        })
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setKnowledgeBase(previous);
          setKnowledgeBaseError('Knowledge base entries can only be changed by admin accounts.');
          return;
        }
        throw new Error('Failed to update knowledge base entry');
      }
      clearApiCache('/api/knowledge-base');
      clearCustomerAuditCache();
    } catch (err) {
      console.error('Error updating knowledge base entry:', err);
      setKnowledgeBase(previous);
      setKnowledgeBaseError('Unable to save knowledge base entry right now.');
    }
  };

  const deleteKnowledgeBaseEntry = async (id: string) => {
    const previous = knowledgeBase;
    setKnowledgeBase(prev => prev.filter(e => e.id !== id));
    try {
      setKnowledgeBaseError('');
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/knowledge-base/${id}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setKnowledgeBase(previous);
          setKnowledgeBaseError('Knowledge base entries can only be changed by admin accounts.');
          return;
        }
        throw new Error('Failed to delete knowledge base entry');
      }
      clearApiCache('/api/knowledge-base');
      clearCustomerAuditCache();
    } catch (err) {
      console.error('Error deleting knowledge base entry:', err);
      setKnowledgeBase(previous);
      setKnowledgeBaseError('Unable to delete knowledge base entry right now.');
    }
  };

  return (
    <CustomerContext.Provider value={{
      customers,
      knowledgeBase,
      customerAccessDenied,
      customerError,
      knowledgeBaseError,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addKnowledgeBaseEntry,
      updateKnowledgeBaseEntry,
      deleteKnowledgeBaseEntry
    }}>
      {children}
    </CustomerContext.Provider>
  );
};

export const useCustomers = () => {
  const context = useContext(CustomerContext);
  if (context === undefined) {
    throw new Error('useCustomers must be used within a CustomerProvider');
  }
  return context;
};
