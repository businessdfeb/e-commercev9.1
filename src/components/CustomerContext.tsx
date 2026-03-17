import React, { createContext, useContext, useState, useEffect } from 'react';
import { Customer, KnowledgeBaseEntry } from '../types';
import { mockCustomers } from '../mockData';

interface CustomerContextType {
  customers: Customer[];
  knowledgeBase: KnowledgeBaseEntry[];
  addCustomer: (customer: Customer) => void;
  updateCustomer: (customer: Customer) => void;
  deleteCustomer: (id: string) => void;
  addKnowledgeBaseEntry: (entry: KnowledgeBaseEntry) => void;
  updateKnowledgeBaseEntry: (entry: KnowledgeBaseEntry) => void;
  deleteKnowledgeBaseEntry: (id: string) => void;
}

const CustomerContext = createContext<CustomerContextType | undefined>(undefined);

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseEntry[]>([
    { id: '1', title: 'How to track my order?', content: 'You can track your order in the My Orders section.', category: 'Shipping' },
    { id: '2', title: 'Return Policy', content: 'We offer a 30-day return policy for all items.', category: 'Returns' }
  ]);

  const fetchCustomers = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/customers', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setCustomers(data);
          // Save to offline storage
          try {
            const { offlineStore } = await import('../utils/offlineStore');
            await offlineStore.saveCustomers(data);
          } catch (offlineErr) {
            console.error('Error saving customers to offline storage:', offlineErr);
          }
        }
      } else {
        throw new Error('Failed to fetch customers');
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
          setCustomers(mockCustomers);
        }
      } catch (offlineErr) {
        setCustomers(mockCustomers);
      }
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const addCustomer = (customer: Customer) => {
    setCustomers(prev => [...prev, customer]);
  };

  const updateCustomer = (updatedCustomer: Customer) => {
    setCustomers(prev => prev.map(c => c.id === updatedCustomer.id ? updatedCustomer : c));
  };

  const deleteCustomer = (id: string) => {
    setCustomers(prev => prev.filter(c => c.id !== id));
  };

  const addKnowledgeBaseEntry = (entry: KnowledgeBaseEntry) => {
    setKnowledgeBase(prev => [...prev, entry]);
  };

  const updateKnowledgeBaseEntry = (updatedEntry: KnowledgeBaseEntry) => {
    setKnowledgeBase(prev => prev.map(e => e.id === updatedEntry.id ? updatedEntry : e));
  };

  const deleteKnowledgeBaseEntry = (id: string) => {
    setKnowledgeBase(prev => prev.filter(e => e.id !== id));
  };

  return (
    <CustomerContext.Provider value={{
      customers,
      knowledgeBase,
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
