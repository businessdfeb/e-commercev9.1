import React, { createContext, useContext, useState, useEffect } from 'react';
import { Order } from '../types';
import { clearApiCache, fetchJsonWithCache } from '../utils/apiCache';
import { canAccessAdminConsole, getStoredAuthUser } from '../utils/auth';

interface OrderContextType {
  orders: Order[];
  refreshOrders: () => Promise<void>;
  addOrder: (orderData: any) => Promise<string | undefined>;
  updateOrder: (order: Order) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
}

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export const OrderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [orders, setOrders] = useState<Order[]>([]);

  const clearOrderAuditCache = () => {
    clearApiCache('/api/audit-logs');
  };

  const normalizeOrdersPayload = (payload: unknown): Order[] => {
    if (Array.isArray(payload)) {
      return payload as Order[];
    }

    if (
      payload
      && typeof payload === 'object'
      && 'results' in payload
      && Array.isArray((payload as { results?: unknown }).results)
    ) {
      return (payload as { results: Order[] }).results;
    }

    return [];
  };

  const fetchOrders = async () => {
    const token = localStorage.getItem('prostore_token');
    const storedUser = getStoredAuthUser();
    if (!token || !canAccessAdminConsole(storedUser)) {
      setOrders([]);
      return;
    }

    try {
      const data = await fetchJsonWithCache<any>('/api/orders', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      setOrders(normalizeOrdersPayload(data));
    } catch (err) {
      console.error('Error fetching orders:', err);
      setOrders([]);
    }
  };

  // Initialize with API data and refresh after login/logout in the same tab.
  useEffect(() => {
    fetchOrders();

    const handleAuthChanged = () => {
      void fetchOrders();
    };

    window.addEventListener('prostore-auth-changed', handleAuthChanged);
    return () => {
      window.removeEventListener('prostore-auth-changed', handleAuthChanged);
    };
  }, []);

  const addOrder = async (orderData: any) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(orderData)
      });
      
      if (res.ok) {
        const data = await res.json();
        clearApiCache('/api/orders');
        if (canAccessAdminConsole(getStoredAuthUser())) {
          // Fetch orders again to get the full object with all fields from DB
          const refreshData = await fetchJsonWithCache<any>('/api/orders', {
            headers: {
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            }
          });
          setOrders(normalizeOrdersPayload(refreshData));
        }
        return data.id;
      } else {
        const errorText = await res.text();
        let errorMessage = 'Failed to create order';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
    } catch (err) {
      console.error('Error adding order:', err);
      throw err; // Re-throw to let caller handle it
    }
  };

  const updateOrder = async (updatedOrder: Order) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/orders/${updatedOrder.id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          status: updatedOrder.status,
          trackingNumber: updatedOrder.trackingNumber
        })
      });
      if (res.ok) {
        clearApiCache('/api/orders');
        clearOrderAuditCache();
        setOrders(prev => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
      }
    } catch (err) {
      console.error('Error updating order:', err);
    }
  };

  const deleteOrder = async (id: string) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/orders/${id}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        clearApiCache('/api/orders');
        clearOrderAuditCache();
        setOrders(prev => prev.filter(o => o.id !== id));
      }
    } catch (err) {
      console.error('Error deleting order:', err);
    }
  };

  return (
    <OrderContext.Provider value={{
      orders,
      refreshOrders: fetchOrders,
      addOrder,
      updateOrder,
      deleteOrder
    }}>
      {children}
    </OrderContext.Provider>
  );
};

export const useOrders = () => {
  const context = useContext(OrderContext);
  if (context === undefined) {
    throw new Error('useOrders must be used within a OrderProvider');
  }
  return context;
};
