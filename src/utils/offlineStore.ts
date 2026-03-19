import { openDB, IDBPDatabase } from 'idb';
import { Product, Customer } from '../types';

const DB_NAME = 'prostore_offline_db';
const DB_VERSION = 2;

export interface OfflineOrder {
  id: string;
  data: any;
  timestamp: number;
  synced: boolean;
  status?: 'queued' | 'conflict';
  attempts?: number;
  lastError?: string;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

export const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('products')) {
          db.createObjectStore('products', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('customers')) {
          db.createObjectStore('customers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('orders_queue')) {
          db.createObjectStore('orders_queue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
};

export const offlineStore = {
  // Products
  async saveProducts(products: Product[]) {
    const db = await getDB();
    const tx = db.transaction('products', 'readwrite');
    await tx.objectStore('products').clear();
    for (const product of products) {
      await tx.objectStore('products').put(product);
    }
    await tx.done;
  },

  async getProducts(): Promise<Product[]> {
    const db = await getDB();
    return db.getAll('products');
  },

  // Customers
  async saveCustomers(customers: Customer[]) {
    const db = await getDB();
    const tx = db.transaction('customers', 'readwrite');
    await tx.objectStore('customers').clear();
    for (const customer of customers) {
      await tx.objectStore('customers').put(customer);
    }
    await tx.done;
  },

  async getCustomers(): Promise<Customer[]> {
    const db = await getDB();
    return db.getAll('customers');
  },

  // Orders Queue
  async queueOrder(order: any) {
    const db = await getDB();
    await db.put('orders_queue', {
      id: order.id,
      data: order,
      timestamp: Date.now(),
      synced: false,
      status: 'queued',
      attempts: 0,
      lastError: '',
    });
  },

  async getQueuedOrders(): Promise<OfflineOrder[]> {
    const db = await getDB();
    return db.getAll('orders_queue');
  },

  async removeQueuedOrder(id: string) {
    const db = await getDB();
    await db.delete('orders_queue', id);
  },

  async updateQueuedOrder(id: string, updater: (order: OfflineOrder) => OfflineOrder) {
    const db = await getDB();
    const existing = await db.get('orders_queue', id);
    if (!existing) return;
    await db.put('orders_queue', updater(existing));
  },

  async markOrderConflict(id: string, lastError: string) {
    const db = await getDB();
    const existing = await db.get('orders_queue', id);
    if (!existing) return;
    await db.put('orders_queue', {
      ...existing,
      status: 'conflict',
      attempts: Number(existing.attempts || 0) + 1,
      lastError,
    });
  },

  async markOrderRetry(id: string, lastError = '') {
    const db = await getDB();
    const existing = await db.get('orders_queue', id);
    if (!existing) return;
    await db.put('orders_queue', {
      ...existing,
      status: 'queued',
      attempts: Number(existing.attempts || 0) + 1,
      lastError,
    });
  },

  // Settings
  async saveSettings(key: string, value: any) {
    const db = await getDB();
    await db.put('settings', { key, value });
  },

  async getSettings(key: string) {
    const db = await getDB();
    const record = await db.get('settings', key);
    return record?.value;
  }
};
