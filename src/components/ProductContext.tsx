import React, { createContext, useContext, useState, useEffect } from 'react';
import { Product, Category, Batch, RawMaterial } from '../types';
import { mockProducts } from '../mockData';
import { canAccessAdminConsole, getStoredAuthUser } from '../utils/auth';
import { clearApiCache, fetchJsonWithCache } from '../utils/apiCache';

const CATALOG_CACHE_TTL_MS = 10_000;

export interface FlashSale {
  id: string;
  product_id: string;
  discount_price: number;
  start_time: string;
  end_time: string;
  status: 'Active' | 'Scheduled' | 'Ended';
}

interface ProductContextType {
  products: Product[];
  categories: Category[];
  flashSales: FlashSale[];
  showcaseProductIds: string[];
  batches: Batch[];
  rawMaterials: RawMaterial[];
  productsError: string;
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  addCategory: (category: Category) => void;
  updateCategory: (category: Category) => void;
  deleteCategory: (id: string) => void;
  addFlashSale: (sale: Omit<FlashSale, 'id' | 'status'>) => void;
  updateFlashSale: (sale: FlashSale) => void;
  deleteFlashSale: (id: string) => void;
  addToShowcase: (productId: string) => void;
  removeFromShowcase: (productId: string) => void;
  addBatch: (batch: Batch) => void;
  updateBatch: (batch: Batch) => void;
  deleteBatch: (id: string) => void;
  addRawMaterial: (material: RawMaterial) => void;
  updateRawMaterial: (material: RawMaterial) => void;
  deleteRawMaterial: (id: string) => void;
  refreshProducts: () => Promise<void>;
}

const ProductContext = createContext<ProductContextType | undefined>(undefined);

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [flashSales, setFlashSales] = useState<FlashSale[]>([]);
  const [showcaseProductIds, setShowcaseProductIds] = useState<string[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [productsError, setProductsError] = useState('');

  const normalizeListPayload = <T,>(payload: unknown): T[] => {
    if (Array.isArray(payload)) {
      return payload as T[];
    }

    if (
      payload
      && typeof payload === 'object'
      && 'results' in payload
      && Array.isArray((payload as { results?: unknown }).results)
    ) {
      return (payload as { results: T[] }).results;
    }

    return [];
  };

  const mapFlashSaleFromApi = (sale: any): FlashSale => ({
    id: String(sale.id ?? ''),
    product_id: sale.product_id ?? sale.product ?? '',
    discount_price: Number(sale.discount_price ?? 0),
    start_time: sale.start_time ?? '',
    end_time: sale.end_time ?? '',
    status: sale.status ?? (sale.is_active ? 'Active' : 'Ended'),
  });

  const mapFlashSaleToApi = (sale: Omit<FlashSale, 'id' | 'status'> | FlashSale) => ({
    product: sale.product_id,
    discount_price: sale.discount_price,
    start_time: sale.start_time,
    end_time: sale.end_time,
    is_active: 'status' in sale ? sale.status === 'Active' : true,
  });

  const clearCatalogCache = () => {
    clearApiCache('/api/products');
    clearApiCache('/api/categories');
    clearApiCache('/api/flash-sales');
  };

  const clearProductAuditCache = () => {
    clearApiCache('/api/audit-logs');
  };

  const fetchProtectedList = async <T,>(
    url: string,
    onSuccess: (data: T[]) => void,
  ) => {
    const storedUser = getStoredAuthUser();
    if (!canAccessAdminConsole(storedUser)) {
      onSuccess([]);
      return;
    }

    const token = localStorage.getItem('prostore_token');
    const data = await fetchJsonWithCache<any>(url, {
      headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
    });
    const rows = normalizeListPayload<T>(data);
    if (rows.length > 0 || Array.isArray(data) || (data && typeof data === 'object' && 'results' in data)) {
      onSuccess(rows);
    }
  };

  const fetchData = async () => {
    const storedUser = getStoredAuthUser();
    const isAdminConsoleUser = canAccessAdminConsole(storedUser);

    try {
      setProductsError('');
      const token = localStorage.getItem('prostore_token');
      const data = await fetchJsonWithCache<any>('/api/products', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      }, CATALOG_CACHE_TTL_MS);
      const rows = normalizeListPayload<Product>(data);
      if (rows.length > 0 || Array.isArray(data) || (data && typeof data === 'object' && 'results' in data)) {
        setProducts(rows);
        // Save to offline storage
        try {
          const { offlineStore } = await import('../utils/offlineStore');
          await offlineStore.saveProducts(rows);
        } catch (offlineErr) {
          console.error('Error saving products to offline storage:', offlineErr);
        }
      }
    } catch (err) {
      console.error('Error fetching products:', err);
      // Try to load from offline storage if fetch fails
      try {
        const { offlineStore } = await import('../utils/offlineStore');
        const offlineProducts = await offlineStore.getProducts();
        if (offlineProducts && offlineProducts.length > 0) {
          console.log('Using offline products');
          setProducts(offlineProducts);
          if (isAdminConsoleUser) {
            setProductsError('Live catalog is unavailable. Showing offline cached products.');
          }
        } else {
          setProducts(isAdminConsoleUser ? [] : mockProducts);
          if (isAdminConsoleUser) {
            setProductsError('Unable to load product catalog right now.');
          }
        }
      } catch (offlineErr) {
        setProducts(isAdminConsoleUser ? [] : mockProducts);
        if (isAdminConsoleUser) {
          setProductsError('Unable to load product catalog right now.');
        }
      }
    }
  };

  // Initialize with API data
  useEffect(() => {
    fetchData();

    // Fetch categories from API
    const token = localStorage.getItem('prostore_token');
    fetchJsonWithCache<any>('/api/categories', {
      headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
    }, CATALOG_CACHE_TTL_MS)
      .then(data => { setCategories(normalizeListPayload<Category>(data)); })
      .catch(err => console.error('Error fetching categories:', err));

    // Fetch Flash Sales
    fetchJsonWithCache<any>('/api/flash-sales', { headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) } }, CATALOG_CACHE_TTL_MS)
      .then(data => { setFlashSales(normalizeListPayload<any>(data).map(mapFlashSaleFromApi)); })
      .catch(err => console.error('Error fetching flash sales:', err));

    // Fetch Batches
    fetchProtectedList<any>('/api/inventory/batches', data => {
      setBatches(data.map((b: any) => ({
        id: b.id,
        productId: b.product_id || b.product,
        batchNumber: b.batch_number,
        expiryDate: b.expiry_date,
        quantity: b.quantity,
        status: b.status
      })));
    })
      .catch(err => console.error('Error fetching batches:', err));

    // Fetch Raw Materials
    fetchProtectedList<any>('/api/inventory/raw-materials', data => {
      setRawMaterials(data.map((r: any) => ({
        id: r.id,
        name: r.name,
        stock: r.stock,
        unit: r.unit,
        minStock: r.min_stock
      })));
    })
      .catch(err => console.error('Error fetching raw materials:', err));
  }, []);

  // Update showcase automatically whenever products change from backend
  useEffect(() => {
    setShowcaseProductIds(products.filter(p => p.featured).map(p => p.id));
  }, [products]);

  // Product CRUD with API
  const addProduct = async (product: Product) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(product)
      });
      if (res.ok) {
        // Use server-returned data so the ID always matches the DB record
        const savedProduct = await res.json();
        clearCatalogCache();
        clearProductAuditCache();
        setProducts(prev => [...prev, savedProduct]);
      } else {
        console.error('Failed to add product:', await res.text());
      }
    } catch (err) {
      console.error('Error adding product:', err);
    }
  };

  const updateProduct = async (updatedProduct: Product) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/products/${updatedProduct.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(updatedProduct)
      });
      if (res.ok) {
        clearCatalogCache();
        clearProductAuditCache();
        setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
      }
    } catch (err) {
      console.error('Error updating product:', err);
      setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        clearCatalogCache();
        clearProductAuditCache();
        setProducts(prev => prev.filter(p => p.id !== id));
      }
    } catch (err) {
      console.error('Error deleting product:', err);
      setProducts(prev => prev.filter(p => p.id !== id));
    }
  };

  // Category CRUD
  const addCategory = async (category: Category) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(category)
      });
      if (res.ok) {
        const data = await res.json();
        clearCatalogCache();
        clearProductAuditCache();
        setCategories(prev => [...prev, { ...category, id: data.id }]);
      } else {
        const errorText = await res.text();
        console.error('Failed to add category:', errorText);
      }
    } catch (err) {
      console.error('Error adding category:', err);
    }
  };

  const updateCategory = async (updatedCategory: Category) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/categories/${updatedCategory.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(updatedCategory)
      });
      if (res.ok) {
        clearCatalogCache();
        clearProductAuditCache();
        setCategories(prev => prev.map(c => c.id === updatedCategory.id ? updatedCategory : c));
      }
    } catch (err) {
      console.error('Error updating category:', err);
    }
  };

  const deleteCategory = async (id: string) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        clearCatalogCache();
        clearProductAuditCache();
        setCategories(prev => prev.filter(c => c.id !== id));
      }
    } catch (err) {
      console.error('Error deleting category:', err);
    }
  };

  // Flash Sale CRUD
  const addFlashSale = async (sale: Omit<FlashSale, 'id' | 'status'>) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/flash-sales', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(mapFlashSaleToApi(sale))
      });
      if (res.ok) {
        const data = await res.json();
        const saved = mapFlashSaleFromApi({ ...sale, id: data.id, product: sale.product_id, is_active: true });
        clearCatalogCache();
        clearProductAuditCache();
        setFlashSales(prev => [...prev, saved]);
      } else {
        const errorText = await res.text();
        console.error('Failed to add flash sale:', errorText);
      }
    } catch (err) {
      console.error('Error adding flash sale:', err);
    }
  };

  const updateFlashSale = async (updatedSale: FlashSale) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/flash-sales/${updatedSale.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(mapFlashSaleToApi(updatedSale))
      });
      if (res.ok) {
        clearCatalogCache();
        clearProductAuditCache();
        setFlashSales(prev => prev.map(s => s.id === updatedSale.id ? updatedSale : s));
      }
    } catch (err) {
      console.error('Error updating flash sale:', err);
    }
  };

  const deleteFlashSale = async (id: string) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/flash-sales/${id}`, {
        method: 'DELETE',
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        clearCatalogCache();
        clearProductAuditCache();
        setFlashSales(prev => prev.filter(s => s.id !== id));
      }
    } catch (err) {
      console.error('Error deleting flash sale:', err);
    }
  };

  // Showcase CRUD
  const addToShowcase = (productId: string) => {
    if (!showcaseProductIds.includes(productId)) {
      setShowcaseProductIds(prev => [...prev, productId]);
      // Also update the product's featured status for backward compatibility if needed
      setProducts(prev => prev.map(p => p.id === productId ? { ...p, featured: true } : p));
    }
  };

  const removeFromShowcase = (productId: string) => {
    setShowcaseProductIds(prev => prev.filter(id => id !== productId));
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, featured: false } : p));
  };

  // Batch CRUD
  const addBatch = async (batch: Batch) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/inventory/batches', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          product_id: batch.productId,
          batch_number: batch.batchNumber,
          expiry_date: batch.expiryDate,
          quantity: batch.quantity,
          status: batch.status
        })
      });
      if (res.ok) {
        clearApiCache('/api/inventory/batches');
        clearProductAuditCache();
        const data = await res.json();
        setBatches(prev => [...prev, { ...batch, id: data.id }]);
        // Refresh products to update stock
        clearApiCache('/api/products');
        fetchData();
      } else {
        const errorText = await res.text();
        console.error('Failed to add batch:', errorText);
      }
    } catch (err) {
      console.error('Error adding batch:', err);
    }
  };

  const updateBatch = async (updatedBatch: Batch) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/inventory/batches/${updatedBatch.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          quantity: updatedBatch.quantity,
          status: updatedBatch.status,
          expiry_date: updatedBatch.expiryDate
        })
      });
      if (res.ok) {
        clearApiCache('/api/inventory/batches');
        clearProductAuditCache();
        setBatches(prev => prev.map(b => b.id === updatedBatch.id ? updatedBatch : b));
        // Refresh products to update stock
        clearApiCache('/api/products');
        fetchData();
      }
    } catch (err) {
      console.error('Error updating batch:', err);
    }
  };

  const deleteBatch = async (id: string) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/inventory/batches/${id}`, {
        method: 'DELETE',
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        clearApiCache('/api/inventory/batches');
        clearProductAuditCache();
        setBatches(prev => prev.filter(b => b.id !== id));
        // Refresh products to update stock
        clearApiCache('/api/products');
        fetchData();
      }
    } catch (err) {
      console.error('Error deleting batch:', err);
    }
  };

  // Raw Material CRUD
  const addRawMaterial = async (material: RawMaterial) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/inventory/raw-materials', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: material.name,
          stock: material.stock,
          unit: material.unit,
          min_stock: material.minStock
        })
      });
      if (res.ok) {
        clearApiCache('/api/inventory/raw-materials');
        clearProductAuditCache();
        const data = await res.json();
        setRawMaterials(prev => [...prev, { ...material, id: data.id }]);
      } else {
        const errorText = await res.text();
        console.error('Failed to add raw material:', errorText);
      }
    } catch (err) {
      console.error('Error adding raw material:', err);
    }
  };

  const updateRawMaterial = async (updatedMaterial: RawMaterial) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/inventory/raw-materials/${updatedMaterial.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: updatedMaterial.name,
          stock: updatedMaterial.stock,
          unit: updatedMaterial.unit,
          min_stock: updatedMaterial.minStock
        })
      });
      if (res.ok) {
        clearApiCache('/api/inventory/raw-materials');
        clearProductAuditCache();
        setRawMaterials(prev => prev.map(r => r.id === updatedMaterial.id ? updatedMaterial : r));
      }
    } catch (err) {
      console.error('Error updating raw material:', err);
    }
  };

  const deleteRawMaterial = async (id: string) => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch(`/api/inventory/raw-materials/${id}`, {
        method: 'DELETE',
        headers: { 
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        clearApiCache('/api/inventory/raw-materials');
        clearProductAuditCache();
        setRawMaterials(prev => prev.filter(r => r.id !== id));
      }
    } catch (err) {
      console.error('Error deleting raw material:', err);
    }
  };

  const refreshProducts = async () => {
    clearApiCache('/api/products');
    await fetchData();
  };

  return (
    <ProductContext.Provider value={{
      products,
      categories,
      flashSales,
      showcaseProductIds,
      batches,
      rawMaterials,
      productsError,
      addProduct,
      updateProduct,
      deleteProduct,
      addCategory,
      updateCategory,
      deleteCategory,
      addFlashSale,
      updateFlashSale,
      deleteFlashSale,
      addToShowcase,
      removeFromShowcase,
      addBatch,
      updateBatch,
      deleteBatch,
      addRawMaterial,
      updateRawMaterial,
      deleteRawMaterial,
      refreshProducts
    }}>
      {children}
    </ProductContext.Provider>
  );
};

export const useProducts = () => {
  const context = useContext(ProductContext);
  if (context === undefined) {
    throw new Error('useProducts must be used within a ProductProvider');
  }
  return context;
};
