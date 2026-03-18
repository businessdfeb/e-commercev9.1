import React, { createContext, useContext, useState, useEffect } from 'react';
import { Order } from '../types';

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
    if (!token) {
      setOrders([]);
      return;
    }

    // Quick check if user is admin before fetching all orders
    /* 
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.role !== 'admin') {
        console.log('OrderContext: User is not admin, skipping all-orders fetch');
        setOrders([]); // Or some other logic for customers
        return;
      }
    } catch (e) {
      // If token is invalid, let the API handle it or just fallback
    }
    */

    try {
      const res = await fetch('/api/orders', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await res.json();
        const normalizedOrders = normalizeOrdersPayload(data);
        if (res.ok) {
          setOrders(normalizedOrders);
        } else if (res.status === 403) {
          console.warn('OrderContext: Access denied to orders API');
          setOrders([]);
        } else {
          console.warn('Failed to fetch orders:', data);
          setOrders([]);
        }
      } else {
        // Handle non-JSON responses (like HTML error pages from proxy)
        if (res.status === 403) {
          // Silently handle 403 HTML from proxy
          console.warn('OrderContext: Received 403 Forbidden (HTML) from server/proxy');
          setOrders([]);
        } else {
          const text = await res.text();
          console.error('Expected JSON but received:', text.substring(0, 100));
          setOrders([]);
        }
      }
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
        // Fetch orders again to get the full object with all fields from DB
        const refreshRes = await fetch('/api/orders', {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });
        const contentType = refreshRes.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const refreshData = await refreshRes.json();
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
