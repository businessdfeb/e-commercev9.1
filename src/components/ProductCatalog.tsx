import React, { useState, useEffect } from 'react';
import { 
  Package, Plus, Edit, Trash2, ChevronRight, ChevronDown, 
  Image as ImageIcon, Layers, Tag, Save, X, Search, Filter,
  MoreVertical, CheckCircle, AlertCircle
} from 'lucide-react';
import { Product, Category, ProductVariant, ProductImage } from '../types';
import { useLanguage } from '../i18n/LanguageContext';

import { useProducts } from './ProductContext';
import { consumeAdminNavigationContext } from '../utils/adminNavigation';

export default function ProductCatalog() {
  const { t } = useLanguage();
  const { products, categories, productsError, addProduct, updateProduct, deleteProduct, addCategory, updateCategory, deleteCategory } = useProducts();
  const [navigationContext] = useState(() => consumeAdminNavigationContext('pim'));
  const [activeTab, setActiveTab] = useState<'products' | 'categories'>('products');
  const [loading, setLoading] = useState(false);
  const initialSearch = navigationContext?.search || '';
  const initialSubTab = navigationContext?.subTab;

  useEffect(() => {
    if (initialSubTab === 'products' || initialSubTab === 'categories') {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab]);

  return (
    <div className="space-y-6">
      {productsError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-900">
          {productsError}
        </div>
      )}
      <div className="flex gap-4 border-b border-slate-200 mb-6">
        <button 
          onClick={() => setActiveTab('products')}
          className={`pb-2 px-1 text-sm font-medium transition-colors relative ${activeTab === 'products' ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t('products')}
          {activeTab === 'products' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></div>}
        </button>
        <button 
          onClick={() => setActiveTab('categories')}
          className={`pb-2 px-1 text-sm font-medium transition-colors relative ${activeTab === 'categories' ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t('categories')}
          {activeTab === 'categories' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></div>}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <>
          {activeTab === 'products' && <ProductList initialSearch={initialSearch} products={products} categories={categories} onRefresh={() => {}} onAdd={addProduct} onUpdate={updateProduct} onDelete={deleteProduct} />}
          {activeTab === 'categories' && <CategoryManager initialSearch={initialSearch} categories={categories} onRefresh={() => {}} onAdd={addCategory} onUpdate={updateCategory} onDelete={deleteCategory} />}
        </>
      )}
    </div>
  );
}

// --- Product List Component ---

function ProductList({ initialSearch, products, categories, onRefresh, onAdd, onUpdate, onDelete }: { initialSearch?: string, products: Product[], categories: Category[], onRefresh: () => void, onAdd: (p: Product) => void, onUpdate: (p: Product) => void, onDelete: (id: string) => void }) {
  const { t } = useLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialSearch || '');

  useEffect(() => {
    if (initialSearch) {
      setSearchQuery(initialSearch);
    }
  }, [initialSearch]);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm(t('deleteProductConfirm'))) {
      onDelete(id);
    }
  };

  const handleSave = async (product: Partial<Product>) => {
    if (editingProduct) {
      onUpdate(product as Product);
    } else {
      onAdd({ ...product, id: Date.now().toString() } as Product);
    }
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder={t('searchProducts')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button 
          onClick={() => { setEditingProduct(null); setIsModalOpen(true); }}
          className="bg-indigo-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-indigo-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> {t('addProduct')}
        </button>
      </div>

      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-medium text-slate-500 text-center">{t('no')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('product')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('category')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('price')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('cost')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('stock')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('barcode')}</th>
              <th className="px-4 py-3 font-medium text-slate-500 text-right">{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredProducts.map((product, index) => (
              <tr key={product.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-center text-slate-400 font-mono text-xs">{index + 1}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center overflow-hidden border border-slate-200">
                      {product.image ? (
                        <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <div className="font-medium text-slate-900">{product.name}</div>
                      <div className="text-xs text-slate-500 font-mono">{product.sku || '-'}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {categories.find(c => c.id === product.category_id)?.name || product.category || '-'}
                </td>
                <td className="px-4 py-3 font-mono">฿{product.price.toLocaleString()}</td>
                <td className="px-4 py-3 font-mono text-slate-500">฿{product.cost_price?.toLocaleString() || '0'}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    product.stock > 10 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                  }`}>
                    {product.stock}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500 font-mono text-xs">
                  {product.barcode || '-'}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => handleEdit(product)} className="p-1 text-slate-400 hover:text-indigo-600">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(product.id)} className="p-1 text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <ProductModal 
          product={editingProduct} 
          categories={categories} 
          onClose={() => setIsModalOpen(false)} 
          onSave={handleSave} 
        />
      )}
    </div>
  );
}

// --- Product Modal ---

function ProductModal({ product, categories, onClose, onSave }: { product: Product | null, categories: Category[], onClose: () => void, onSave: (p: Partial<Product>) => void }) {
  const { t } = useLanguage();
  const [formData, setFormData] = useState<Partial<Product>>({
    name: '',
    price: 0,
    category_id: '',
    description: '',
    sku: '',
    stock: 0,
    variants: [],
    images: [],
    metaTitle: '',
    metaDescription: '',
    keywords: []
  });
  const [activeTab, setActiveTab] = useState<'general' | 'variants' | 'images' | 'seo'>('general');
  const [keywordInput, setKeywordInput] = useState('');

  useEffect(() => {
    if (product) {
      setFormData(product);
    }
  }, [product]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const addVariant = () => {
    setFormData(prev => ({
      ...prev,
      variants: [...(prev.variants || []), {
        id: '',
        product_id: prev.id || '',
        name: 'Size',
        value: '',
        price_modifier: 0,
        stock: 0
      }]
    }));
  };

  const removeVariant = (index: number) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants?.filter((_, i) => i !== index)
    }));
  };

  const updateVariant = (index: number, field: keyof ProductVariant, value: any) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants?.map((v, i) => i === index ? { ...v, [field]: value } : v)
    }));
  };

  const addImage = () => {
    setFormData(prev => ({
      ...prev,
      images: [...(prev.images || []), {
        id: '',
        product_id: prev.id || '',
        url: '',
        is_primary: prev.images?.length === 0
      }]
    }));
  };

  const removeImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images?.filter((_, i) => i !== index)
    }));
  };

  const updateImage = (index: number, field: keyof ProductImage, value: any) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images?.map((img, i) => {
        if (field === 'is_primary' && value === true) {
          // Only one primary image allowed
          return i === index ? { ...img, is_primary: true } : { ...img, is_primary: false };
        }
        return i === index ? { ...img, [field]: value } : img;
      })
    }));
  };

  const addKeyword = () => {
    if (keywordInput.trim() && !formData.keywords?.includes(keywordInput.trim())) {
      setFormData({ ...formData, keywords: [...(formData.keywords || []), keywordInput.trim()] });
      setKeywordInput('');
    }
  };

  const removeKeyword = (keyword: string) => {
    setFormData({ ...formData, keywords: formData.keywords?.filter(k => k !== keyword) });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex justify-between items-center p-4 border-b border-slate-200">
          <h2 className="text-lg font-bold">{product ? t('editProduct') : t('newProduct')}</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400 hover:text-slate-600" /></button>
        </div>
        
        <div className="flex border-b border-slate-200 overflow-x-auto">
          <button 
            onClick={() => setActiveTab('general')}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap ${activeTab === 'general' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t('generalInfo')}
          </button>
          <button 
            onClick={() => setActiveTab('variants')}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap ${activeTab === 'variants' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t('variants')} ({formData.variants?.length || 0})
          </button>
          <button 
            onClick={() => setActiveTab('images')}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap ${activeTab === 'images' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t('productImages')} ({formData.images?.length || 0})
          </button>
          <button 
            onClick={() => setActiveTab('seo')}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap ${activeTab === 'seo' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t('seo')}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'general' && (
            <div className="grid grid-cols-2 gap-6">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('productName')}</label>
                <input 
                  type="text" 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  required 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('price')} (฿)</label>
                <input 
                  type="number" 
                  value={formData.price} 
                  onChange={e => setFormData({...formData, price: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('cost')} (฿)</label>
                <input 
                  type="number" 
                  value={formData.cost_price || 0} 
                  onChange={e => setFormData({...formData, cost_price: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('barcode')}</label>
                <input 
                  type="text" 
                  value={formData.barcode || ''} 
                  onChange={e => setFormData({...formData, barcode: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('stock')}</label>
                <input 
                  type="number" 
                  value={formData.stock} 
                  onChange={e => setFormData({...formData, stock: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('category')}</label>
                <select 
                  value={formData.category_id || ''} 
                  onChange={e => setFormData({...formData, category_id: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">{t('selectCategory')}</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('sku')}</label>
                <input 
                  type="text" 
                  value={formData.sku || ''} 
                  onChange={e => setFormData({...formData, sku: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('slugSeo')}</label>
                <input 
                  type="text" 
                  value={formData.slug || ''} 
                  onChange={e => setFormData({...formData, slug: e.target.value})}
                  placeholder="auto-generated-from-name"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('description')}</label>
                <textarea 
                  value={formData.description || ''} 
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  rows={4}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'variants' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-medium text-slate-700">{t('productVariants')}</h3>
                <button onClick={addVariant} className="text-indigo-600 text-sm font-medium hover:underline flex items-center gap-1">
                  <Plus className="w-4 h-4" /> {t('addVariant')}
                </button>
              </div>
              
              {formData.variants?.length === 0 && (
                <p className="text-sm text-slate-400 italic text-center py-8 bg-slate-50 rounded border border-dashed border-slate-200">
                  {t('noVariants')}
                </p>
              )}

              {formData.variants?.map((variant, index) => (
                <div key={index} className="flex gap-3 items-end bg-slate-50 p-3 rounded border border-slate-200">
                  <div className="flex-1">
                    <label className="block text-xs text-slate-500 mb-1">{t('type')}</label>
                    <input 
                      type="text" 
                      value={variant.name} 
                      onChange={e => updateVariant(index, 'name', e.target.value)}
                      placeholder="Size"
                      className="w-full px-2 py-1 text-sm border border-slate-300 rounded"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-slate-500 mb-1">{t('value')}</label>
                    <input 
                      type="text" 
                      value={variant.value} 
                      onChange={e => updateVariant(index, 'value', e.target.value)}
                      placeholder="XL"
                      className="w-full px-2 py-1 text-sm border border-slate-300 rounded"
                    />
                  </div>
                  <div className="w-24">
                    <label className="block text-xs text-slate-500 mb-1">{t('priceModifier')}</label>
                    <input 
                      type="number" 
                      value={variant.price_modifier} 
                      onChange={e => updateVariant(index, 'price_modifier', Number(e.target.value))}
                      className="w-full px-2 py-1 text-sm border border-slate-300 rounded"
                    />
                  </div>
                  <div className="w-24">
                    <label className="block text-xs text-slate-500 mb-1">{t('stock')}</label>
                    <input 
                      type="number" 
                      value={variant.stock} 
                      onChange={e => updateVariant(index, 'stock', Number(e.target.value))}
                      className="w-full px-2 py-1 text-sm border border-slate-300 rounded"
                    />
                  </div>
                  <button onClick={() => removeVariant(index)} className="p-2 text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'images' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-medium text-slate-700">{t('productImages')}</h3>
                <button onClick={addImage} className="text-indigo-600 text-sm font-medium hover:underline flex items-center gap-1">
                  <Plus className="w-4 h-4" /> {t('addImageUrl')}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.images?.map((img, index) => (
                  <div key={index} className="flex gap-3 items-start bg-slate-50 p-3 rounded border border-slate-200">
                    <div className="w-20 h-20 bg-white rounded border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                      {img.url ? (
                        <img src={img.url} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <input 
                        type="text" 
                        value={img.url} 
                        onChange={e => updateImage(index, 'url', e.target.value)}
                        placeholder={t('imageUrlPlaceholder')}
                        className="w-full px-2 py-1 text-sm border border-slate-300 rounded"
                      />
                      <input 
                        type="text" 
                        value={img.alt_text || ''} 
                        onChange={e => updateImage(index, 'alt_text', e.target.value)}
                        placeholder={t('altText')}
                        className="w-full px-2 py-1 text-sm border border-slate-300 rounded"
                      />
                      <div className="flex items-center gap-2">
                        <input 
                          type="radio" 
                          name="primary_image"
                          checked={img.is_primary}
                          onChange={() => updateImage(index, 'is_primary', true)}
                          className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-xs text-slate-600">{t('primaryImage')}</span>
                      </div>
                    </div>
                    <button onClick={() => removeImage(index)} className="p-1 text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'seo' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('metaTitle')}</label>
                <input 
                  type="text" 
                  value={formData.metaTitle || ''} 
                  onChange={e => setFormData({...formData, metaTitle: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500"
                  placeholder={t('metaTitlePlaceholder')}
                />
                <p className="text-[10px] text-slate-400 mt-1">{t('metaTitleHint')}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('metaDescription')}</label>
                <textarea 
                  value={formData.metaDescription || ''} 
                  onChange={e => setFormData({...formData, metaDescription: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500"
                  placeholder={t('metaDescriptionPlaceholder')}
                />
                <p className="text-[10px] text-slate-400 mt-1">{t('metaDescriptionHint')}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('keywords')}</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.keywords?.map(keyword => (
                    <span key={keyword} className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
                      {keyword}
                      <button type="button" onClick={() => removeKeyword(keyword)} className="hover:text-red-600"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={keywordInput}
                    onChange={e => setKeywordInput(e.target.value)}
                    onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 text-sm"
                    placeholder={t('addKeyword')}
                  />
                  <button type="button" onClick={addKeyword} className="px-4 py-2 bg-slate-100 text-slate-600 rounded text-sm font-medium hover:bg-slate-200">{t('add')}</button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
          <button onClick={onClose} className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded text-sm font-medium">{t('cancel')}</button>
          <button onClick={handleSubmit} className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded text-sm font-medium flex items-center gap-2">
            <Save className="w-4 h-4" /> {t('saveProduct')}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Category Manager Component ---

function CategoryManager({ initialSearch, categories, onRefresh, onAdd, onUpdate, onDelete }: { initialSearch?: string, categories: Category[], onRefresh: () => void, onAdd: (c: Category) => void, onUpdate: (c: Category) => void, onDelete: (id: string) => void }) {
  const { t } = useLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState<Partial<Category>>({ name: '', description: '', parent_id: '', image: '' });
  const [searchQuery, setSearchQuery] = useState(initialSearch || '');

  useEffect(() => {
    if (initialSearch) {
      setSearchQuery(initialSearch);
    }
  }, [initialSearch]);

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setFormData(category);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm(t('deleteProductConfirm'))) { // Reusing delete confirm message or create a new one
      onDelete(id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCategory) {
      onUpdate({ ...editingCategory, ...formData } as Category);
    } else {
      onAdd({ ...formData, id: Date.now().toString(), slug: formData.name?.toLowerCase().replace(/\s+/g, '-') } as Category);
    }
    setIsModalOpen(false);
    setEditingCategory(null);
    setFormData({ name: '', description: '', parent_id: '', image: '' });
  };

  // Build tree structure
  const buildTree = (cats: Category[], parentId: string | null = null): Category[] => {
    return cats
      .filter(c => c.parent_id === parentId || (!parentId && !c.parent_id))
      .map(c => ({ ...c, children: buildTree(cats, c.id) }));
  };

  const filteredCategories = categories.filter((category) =>
    category.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (category.slug || '').toLowerCase().includes(searchQuery.toLowerCase())
  );
  const categoryTree = buildTree(filteredCategories);

  const renderCategoryRow = (category: Category, level: number = 0) => (
    <React.Fragment key={category.id}>
      <tr className="hover:bg-slate-50">
        <td className="px-4 py-3">
          <div className="flex items-center" style={{ paddingLeft: `${level * 24}px` }}>
            {level > 0 && <div className="w-4 h-px bg-slate-300 mr-2"></div>}
            {category.children && category.children.length > 0 ? (
              <ChevronDown className="w-4 h-4 text-slate-400 mr-2" />
            ) : (
              <div className="w-4 mr-2"></div>
            )}
            <div className="w-8 h-8 bg-slate-100 rounded border border-slate-200 mr-3 flex items-center justify-center overflow-hidden">
              {category.image ? (
                <img src={category.image} alt={category.name} className="w-full h-full object-cover" />
              ) : (
                <Layers className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <span className="font-medium text-slate-900">{category.name}</span>
          </div>
        </td>
        <td className="px-4 py-3 text-slate-500 font-mono text-xs">{category.slug}</td>
        <td className="px-4 py-3 text-slate-500 text-sm">{category.description}</td>
        <td className="px-4 py-3 text-right">
          <div className="flex justify-end gap-2">
            <button onClick={() => handleEdit(category)} className="p-1 text-slate-400 hover:text-indigo-600">
              <Edit className="w-4 h-4" />
            </button>
            <button onClick={() => handleDelete(category.id)} className="p-1 text-slate-400 hover:text-red-600">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
      {category.children?.map(child => renderCategoryRow(child, level + 1))}
    </React.Fragment>
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={t('search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button 
          onClick={() => { setEditingCategory(null); setFormData({ name: '', description: '', parent_id: '', image: '' }); setIsModalOpen(true); }}
          className="bg-indigo-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-indigo-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> {t('addCategory')}
        </button>
      </div>

      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-medium text-slate-500">{t('name')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('slug')}</th>
              <th className="px-4 py-3 font-medium text-slate-500">{t('description')}</th>
              <th className="px-4 py-3 font-medium text-slate-500 text-right">{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categoryTree.length > 0 ? (
              categoryTree.map(c => renderCategoryRow(c))
            ) : (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400 italic">{t('noCategories')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">{editingCategory ? t('editCategory') : t('newCategory')}</h2>
              <button onClick={() => setIsModalOpen(false)}><X className="w-5 h-5 text-slate-400 hover:text-slate-600" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('name')}</label>
                <input 
                  type="text" 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500"
                  required 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('parentCategory')}</label>
                <select 
                  value={formData.parent_id || ''} 
                  onChange={e => setFormData({...formData, parent_id: e.target.value || null})}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">{t('noneTopLevel')}</option>
                  {categories.filter(c => c.id !== editingCategory?.id).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('categoryImage')}</label>
                <input 
                  type="text" 
                  value={formData.image || ''} 
                  onChange={e => setFormData({...formData, image: e.target.value})}
                  placeholder={t('imageUrlPlaceholder')}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('slug')}</label>
                <input 
                  type="text" 
                  value={formData.slug || ''} 
                  onChange={e => setFormData({...formData, slug: e.target.value})}
                  placeholder="auto-generated"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('description')}</label>
                <textarea 
                  value={formData.description || ''} 
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded text-sm font-medium">{t('cancel')}</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded text-sm font-medium">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
