import React, { useState, useEffect } from 'react';
import { 
  Zap, Plus, Trash2, Star, ShoppingBag, Truck, MapPin, Edit, Save, X, Clock, Image as ImageIcon, Newspaper, ChevronLeft, ChevronRight, TrendingUp, RotateCcw, Download, Upload, Search
} from 'lucide-react';
import { Product, DeliveryZone } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewHeader, KpiCard, StatusBadge } from './AdminShared';
import { useMarketing, Slide, NewsItem } from '../MarketingContext';
import { useProducts } from '../ProductContext';
import { validateNewsImport, validateSlidesImport } from '../../utils/marketingImport';
import { consumeAdminNavigationContext } from '../../utils/adminNavigation';
import { useSettings } from '../../components/SettingsContext';

export function FlashSaleView() {
  const { t } = useLanguage();
  const [navigationContext] = useState(() => consumeAdminNavigationContext('flash-sales'));
  const { flashSales, products, productsError, addFlashSale, updateFlashSale, deleteFlashSale } = useProducts();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState(navigationContext?.search || '');
  const [newSale, setNewSale] = useState({ product_id: '', discount_price: 0, start_time: '', end_time: '' });
  const filteredFlashSales = flashSales.filter((sale) => {
    const product = products.find((item) => item.id === sale.product_id);
    return `${product?.name || ''} ${sale.status || ''}`.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleAddSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSale) {
      updateFlashSale({ ...editingSale, ...newSale });
    } else {
      addFlashSale(newSale);
    }
    setIsAddModalOpen(false);
    setEditingSale(null);
    setNewSale({ product_id: '', discount_price: 0, start_time: '', end_time: '' });
  };

  const openEditModal = (sale: any) => {
    setEditingSale(sale);
    setNewSale({
      product_id: sale.product_id,
      discount_price: sale.discount_price,
      start_time: sale.start_time.slice(0, 16), // Format for datetime-local
      end_time: sale.end_time.slice(0, 16)
    });
    setIsAddModalOpen(true);
  };

  const deleteSale = (id: string) => {
    if (!confirm('Delete this flash sale?')) return;
    deleteFlashSale(id);
  };

  return (
    <div id="flash-sale-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('flashSale')} 
        description={t('flashSaleDesc')}
        icon={Zap}
        actions={
          <button onClick={() => setIsAddModalOpen(true)} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('createFlashSale')}
          </button>
        }
      />

      {productsError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-900">
          {productsError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title={t('activeSales')} value={flashSales.filter(s => s.status === 'Active').length.toString()} trend="0" isPositive={true} />
        <KpiCard title={t('totalSaleRevenue')} value="฿125,000" trend="+20%" isPositive={true} />
        <KpiCard title={t('avgDiscount')} value="15%" trend="0%" isPositive={true} />
      </div>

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
        {filteredFlashSales.map(sale => {
          const product = products.find(p => p.id === sale.product_id);
          return (
            <div key={sale.id} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-slate-100 rounded-lg overflow-hidden">
                    <img src={product?.image} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{product?.name}</h3>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-rose-600 font-bold">฿{sale.discount_price.toLocaleString()}</span>
                      <span className="text-slate-400 line-through text-sm">฿{product?.price.toLocaleString()}</span>
                      <span className="text-xs bg-rose-50 text-rose-600 px-2 py-0.5 rounded font-bold">
                        -{Math.round((1 - sale.discount_price / (product?.price || 1)) * 100)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
                      <Clock className="w-3 h-3" />
                      <span>{sale.start_time} - {sale.end_time}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <StatusBadge status={sale.status} />
                  <button onClick={() => openEditModal(sale)} className="p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
                    <Edit className="w-5 h-5" />
                  </button>
                  <button onClick={() => deleteSale(sale.id)} className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingSale ? t('editFlashSale') : t('createFlashSale')}</h3>
            <form onSubmit={handleAddSale} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('product')}</label>
                <select 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={newSale.product_id}
                  onChange={e => setNewSale({...newSale, product_id: e.target.value})}
                  required
                >
                  <option value="">{t('selectProduct')}</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('discountPrice')}</label>
                <input 
                  type="number" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={newSale.discount_price}
                  onChange={e => setNewSale({...newSale, discount_price: parseInt(e.target.value)})}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('startTime')}</label>
                  <input 
                    type="datetime-local" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={newSale.start_time}
                    onChange={e => setNewSale({...newSale, start_time: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('endTime')}</label>
                  <input 
                    type="datetime-local" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={newSale.end_time}
                    onChange={e => setNewSale({...newSale, end_time: e.target.value})}
                    required
                  />
                </div>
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

export function ShowcaseView() {
  const { t } = useLanguage();
  const { showcaseProductIds, products, productsError, addToShowcase, removeFromShowcase } = useProducts();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const showcaseProducts = products.filter(p => showcaseProductIds.includes(p.id));

  return (
    <div id="showcase-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('showcase')} 
        description={t('showcaseDesc')}
        icon={Star}
        actions={
          <button onClick={() => setIsAddModalOpen(true)} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('addProductToShowcase')}
          </button>
        }
      />

      {productsError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-900">
          {productsError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {showcaseProducts.map(product => (
          <div key={product.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all group relative">
            <div className="aspect-square bg-slate-100 relative">
              <img src={product.image} alt="" className="w-full h-full object-cover" />
              <button 
                onClick={() => removeFromShowcase(product.id)}
                className="absolute top-2 right-2 p-2 bg-white/90 backdrop-blur-sm text-rose-600 rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-rose-50 shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <h3 className="font-bold text-slate-900 truncate">{product.name}</h3>
              <p className="text-sm text-indigo-600 font-bold mt-1">฿{product.price.toLocaleString()}</p>
            </div>
          </div>
        ))}
        {showcaseProducts.length === 0 && (
          <div className="col-span-full py-12 flex flex-col items-center justify-center text-slate-400 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
            <Star className="w-12 h-12 opacity-20 mb-4" />
            <p>{t('noShowcaseProducts')}</p>
          </div>
        )}
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 flex flex-col h-[600px]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-900">{t('selectProductToShowcase')}</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
              {products.filter(p => !showcaseProductIds.includes(p.id)).map(product => (
                <div key={product.id} className="flex items-center justify-between p-3 border border-slate-100 rounded-xl hover:bg-slate-50 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-slate-100 rounded-lg overflow-hidden">
                      <img src={product.image} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{product.name}</p>
                      <p className="text-xs text-slate-500">฿{product.price.toLocaleString()}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      addToShowcase(product.id);
                      setIsAddModalOpen(false);
                    }}
                    className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function DeliveryView() {
  const { t } = useLanguage();
  const [navigationContext] = useState(() => consumeAdminNavigationContext('logistics'));
  const { deliveryZones, deliveryZonesError, addDeliveryZone, updateDeliveryZone, deleteDeliveryZone } = useSettings();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);
  const [searchQuery, setSearchQuery] = useState(navigationContext?.search || '');
  const [newZone, setNewZone] = useState<Partial<DeliveryZone>>({ name: '', fee: 0, minOrder: 0, status: 'Active' });
  const filteredDeliveryZones = deliveryZones.filter((zone) =>
    zone.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    zone.status.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingZone) {
      await updateDeliveryZone({ ...editingZone, ...newZone } as DeliveryZone);
    } else {
      await addDeliveryZone({ ...newZone, id: Date.now().toString() } as DeliveryZone);
    }
    setIsAddModalOpen(false);
    setEditingZone(null);
    setNewZone({ name: '', fee: 0, minOrder: 0, status: 'Active' });
  };

  const openEditModal = (zone: DeliveryZone) => {
    setEditingZone(zone);
    setNewZone({
      name: zone.name,
      fee: zone.fee,
      minOrder: zone.minOrder,
      status: zone.status
    });
    setIsAddModalOpen(true);
  };

  const deleteZoneHandler = async (id: string) => {
    if (!confirm('Delete this delivery zone?')) return;
    await deleteDeliveryZone(id);
  };

  return (
    <div id="delivery-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('logistics')} 
        description={t('logisticsDesc')}
        icon={Truck}
        actions={
          <button onClick={() => setIsAddModalOpen(true)} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('addZone')}
          </button>
        }
      />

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
        {deliveryZonesError && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {deliveryZonesError}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('zoneName')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('deliveryFee')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('minOrder')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDeliveryZones.map((zone) => (
                <tr key={zone.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <span className="font-bold text-slate-900">{zone.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900">฿{(zone.fee || 0).toLocaleString()}</td>
                  <td className="px-6 py-4 text-slate-600">฿{(zone.minOrder || 0).toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <StatusBadge status={zone.status || 'Active'} />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => openEditModal(zone)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteZoneHandler(zone.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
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
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingZone ? t('editZone') : t('addZone')}</h3>
            <form onSubmit={handleAddZone} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('zoneName')}</label>
                <input 
                  type="text" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={newZone.name}
                  onChange={e => setNewZone({...newZone, name: e.target.value})}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('deliveryFee')}</label>
                  <input 
                    type="number" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={newZone.fee}
                    onChange={e => setNewZone({...newZone, fee: parseInt(e.target.value)})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('minOrder')}</label>
                  <input 
                    type="number" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={newZone.minOrder}
                    onChange={e => setNewZone({...newZone, minOrder: parseInt(e.target.value)})}
                    required
                  />
                </div>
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

export function SlideShowView() {
  const { t } = useLanguage();
  const { slides, marketingError, resetSlidesToDefaults, replaceSlides, addSlide, updateSlide, deleteSlide } = useMarketing();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<Slide | null>(null);
  const [selectedColor, setSelectedColor] = useState("from-blue-600 to-indigo-600");
  const [saveNotice, setSaveNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const importInputRef = React.useRef<HTMLInputElement | null>(null);

  const colorOptions = [
    { name: "Blue", value: "from-blue-600 to-indigo-600" },
    { name: "Orange", value: "from-orange-600 to-red-600" },
    { name: "Green", value: "from-emerald-600 to-teal-600" },
    { name: "Purple", value: "from-purple-600 to-violet-600" },
    { name: "Pink", value: "from-pink-600 to-rose-600" },
    { name: "Dark", value: "from-slate-700 to-slate-900" },
  ];

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    
    const slideData = {
      title: formData.get('title') as string,
      subtitle: formData.get('subtitle') as string,
      description: formData.get('description') as string,
      cta: formData.get('buttonText') as string,
      image: formData.get('image') as string,
      color: selectedColor
    };

    if (editingSlide) {
      await updateSlide({ ...editingSlide, ...slideData });
    } else {
      await addSlide(slideData);
    }
    setIsAddModalOpen(false);
    setEditingSlide(null);
  };

  const openEditModal = (slide: Slide) => {
    setEditingSlide(slide);
    setSelectedColor(slide.color);
    setIsAddModalOpen(true);
  };

  const openAddModal = () => {
    setEditingSlide(null);
    setSelectedColor(colorOptions[0].value);
    setIsAddModalOpen(true);
  };

  const handleResetSlides = async () => {
    setActionError('');
    await resetSlidesToDefaults();
    setSaveNotice('Slideshow reset to defaults.');
    setTimeout(() => setSaveNotice(''), 2000);
  };

  const handleExportSlides = () => {
    setActionError('');
    const blob = new Blob([JSON.stringify(slides, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prostore-slides-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setSaveNotice('Slides exported.');
    setTimeout(() => setSaveNotice(''), 2000);
  };

  const handleImportSlidesClick = () => {
    setActionError('');
    importInputRef.current?.click();
  };

  const handleImportSlides = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setActionError('');
      const parsed = JSON.parse(await file.text());
      await replaceSlides(validateSlidesImport(parsed));
      setSaveNotice('Slides imported.');
      setTimeout(() => setSaveNotice(''), 2000);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to import slides right now.');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div id="slideshow-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('slideshow')} 
        description={t('slideshowDesc')}
        icon={ImageIcon}
        actions={
          <div className="flex items-center gap-3">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportSlides}
            />
            <button onClick={handleExportSlides} className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2">
              <Download className="w-4 h-4" /> Export slides
            </button>
            <button onClick={handleImportSlidesClick} className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2">
              <Upload className="w-4 h-4" /> Import slides
            </button>
            <button onClick={() => void handleResetSlides()} className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Reset slides
            </button>
            <button onClick={openAddModal} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('addSlide')}
            </button>
          </div>
        }
      />

      {(marketingError || actionError || saveNotice) && (
        <div className={`rounded-xl px-4 py-3 text-sm ${(marketingError || actionError) ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'border border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
          {marketingError || actionError || saveNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8">
        {/* Preview Section */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">{t('preview')}</h3>
          <div className="relative h-[400px] md:h-[500px] overflow-hidden bg-gray-900 group rounded-xl">
            {slides.map((slide, index) => (
              <div key={slide.id} className={`absolute inset-0 transition-opacity duration-500 ${index === 0 ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute inset-0 bg-black/40 z-10"></div>
                <img 
                  alt={slide.title} 
                  className="w-full h-full object-cover" 
                  referrerPolicy="no-referrer" 
                  src={slide.image} 
                />
                <div className="absolute inset-0 z-20 flex items-center justify-center text-center px-4">
                  <div className="max-w-3xl">
                    <span className={`inline-block px-4 py-1 rounded-full text-sm font-bold bg-gradient-to-r ${slide.color} text-white mb-4 shadow-lg`}>
                      {slide.subtitle}
                    </span>
                    <h2 className="text-4xl md:text-6xl font-extrabold text-white mb-4 tracking-tight drop-shadow-lg">
                      {slide.title}
                    </h2>
                    <p className="text-lg md:text-xl text-gray-200 mb-8 drop-shadow-md">
                      {slide.description || slide.subtitle}
                    </p>
                    <button className="bg-white text-gray-900 px-8 py-3 rounded-full font-bold text-lg hover:bg-gray-100 transition-colors shadow-xl flex items-center gap-2 mx-auto">
                      {slide.cta} <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <button className="absolute left-4 top-1/2 -translate-y-1/2 z-30 p-2 rounded-full bg-white/20 text-white backdrop-blur-sm hover:bg-white/40 transition-colors opacity-0 group-hover:opacity-100">
              <ChevronLeft className="w-8 h-8" />
            </button>
            <button className="absolute right-4 top-1/2 -translate-y-1/2 z-30 p-2 rounded-full bg-white/20 text-white backdrop-blur-sm hover:bg-white/40 transition-colors opacity-0 group-hover:opacity-100">
              <ChevronRight className="w-8 h-8" />
            </button>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex gap-2">
              {slides.map((_, i) => (
                <button key={i} className={`w-2.5 h-2.5 rounded-full transition-all ${i === 0 ? 'bg-white w-8' : 'bg-white/50 hover:bg-white/80'}`}></button>
              ))}
            </div>
          </div>
        </div>

        {/* Management Section */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('slide')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('title')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
                <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {slides.map((slide) => (
                <tr key={slide.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="w-20 h-12 rounded bg-slate-100 overflow-hidden relative">
                      <img src={slide.image} alt="" className="w-full h-full object-cover" />
                      <div className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${slide.color}`}></div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{slide.title}</p>
                    <p className="text-xs text-slate-500">{slide.subtitle}</p>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={'Active'} />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => openEditModal(slide)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => void deleteSlide(slide.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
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
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingSlide ? t('editSlide') : t('addSlide')}</h3>
            <form onSubmit={handleSaveSlide} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('title')}</label>
                  <input name="title" type="text" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingSlide?.title} required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('subtitle')}</label>
                  <input name="subtitle" type="text" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingSlide?.subtitle} required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('description')}</label>
                <textarea name="description" className="w-full p-2 border border-slate-200 rounded-lg text-sm h-20" defaultValue={editingSlide?.description} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('buttonText')}</label>
                  <input name="buttonText" type="text" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingSlide?.cta} required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('imageUrl')}</label>
                  <input name="image" type="text" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingSlide?.image} required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">{t('themeColor')}</label>
                <div className="flex gap-2 flex-wrap">
                  {colorOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSelectedColor(option.value)}
                      className={`w-8 h-8 rounded-full bg-gradient-to-r ${option.value} ring-2 ring-offset-2 transition-all ${selectedColor === option.value ? 'ring-slate-900 scale-110' : 'ring-transparent hover:scale-105'}`}
                      title={option.name}
                    />
                  ))}
                </div>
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

export function NewsView() {
  const { t } = useLanguage();
  const { newsItems, marketingError, resetNewsToDefaults, replaceNewsItems, addNewsItem, updateNewsItem, deleteNewsItem } = useMarketing();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingNews, setEditingNews] = useState<NewsItem | null>(null);
  const [saveNotice, setSaveNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const importInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const newsData = {
      content: formData.get('content') as string,
      active: formData.get('active') === 'on'
    };

    if (editingNews) {
      await updateNewsItem({ ...editingNews, ...newsData });
    } else {
      await addNewsItem(newsData);
    }
    setIsAddModalOpen(false);
    setEditingNews(null);
  };

  const toggleStatus = async (item: NewsItem) => {
    await updateNewsItem({ ...item, active: !item.active });
  };

  const handleResetNews = async () => {
    setActionError('');
    await resetNewsToDefaults();
    setSaveNotice('News ticker reset to defaults.');
    setTimeout(() => setSaveNotice(''), 2000);
  };

  const handleExportNews = () => {
    setActionError('');
    const blob = new Blob([JSON.stringify(newsItems, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prostore-news-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setSaveNotice('News exported.');
    setTimeout(() => setSaveNotice(''), 2000);
  };

  const handleImportNewsClick = () => {
    setActionError('');
    importInputRef.current?.click();
  };

  const handleImportNews = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setActionError('');
      const parsed = JSON.parse(await file.text());
      await replaceNewsItems(validateNewsImport(parsed));
      setSaveNotice('News imported.');
      setTimeout(() => setSaveNotice(''), 2000);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to import news right now.');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div id="news-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('news')} 
        description={t('newsDesc')}
        icon={Newspaper}
        actions={
          <div className="flex items-center gap-3">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportNews}
            />
            <button onClick={handleExportNews} className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2">
              <Download className="w-4 h-4" /> Export news
            </button>
            <button onClick={handleImportNewsClick} className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2">
              <Upload className="w-4 h-4" /> Import news
            </button>
            <button onClick={() => void handleResetNews()} className="bg-white text-slate-700 px-5 py-2 rounded-lg text-sm font-bold border border-slate-200 hover:bg-slate-50 transition-all flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Reset news
            </button>
            <button onClick={() => { setEditingNews(null); setIsAddModalOpen(true); }} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('addNews')}
            </button>
          </div>
        }
      />

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        {(marketingError || actionError || saveNotice) && (
          <div className={`border-b px-4 py-3 text-sm ${(marketingError || actionError) ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
            {marketingError || actionError || saveNotice}
          </div>
        )}
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('content')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {newsItems.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 text-slate-900 font-medium">{item.content}</td>
                <td className="px-6 py-4">
                  <button onClick={() => void toggleStatus(item)} className="focus:outline-none hover:opacity-80 transition-opacity">
                    <StatusBadge status={item.active ? 'Active' : 'Inactive'} />
                  </button>
                </td>
                <td className="px-6 py-4 text-center">
                  <div className="flex justify-center gap-2">
                    <button onClick={() => { setEditingNews(item); setIsAddModalOpen(true); }} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => void deleteNewsItem(item.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingNews ? t('editNews') : t('addNews')}</h3>
            <form onSubmit={handleSaveNews} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('newsContent')}</label>
                <textarea name="content" className="w-full p-2 border border-slate-200 rounded-lg text-sm h-32" defaultValue={editingNews?.content} required />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" name="active" id="active" defaultChecked={editingNews ? editingNews.active : true} className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500" />
                <label htmlFor="active" className="text-sm font-bold text-slate-700">{t('active')}</label>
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

import OPOFramework from '../OPOFramework';

export function OPOStrategyView() {
  const { t } = useLanguage();
  
  return (
    <div id="opo-strategy-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('opoStrategy')} 
        description={t('opoDesc')}
        icon={TrendingUp}
      />
      
      <OPOFramework />
    </div>
  );
}
export function CouponView() {
  const { t } = useLanguage();
  const { coupons, addCoupon, updateCoupon, deleteCoupon } = useMarketing();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<any>(null);

  const handleSaveCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const discountType = formData.get('discountType') as 'percentage' | 'fixed';
    let discountValue = parseInt(formData.get('discountValue') as string) || 0;
    
    // Cap percentage discount at 100%
    if (discountType === 'percentage' && discountValue > 100) {
      discountValue = 100;
    }

    const couponData = {
      id: editingCoupon?.id || Date.now().toString(),
      code: formData.get('code') as string,
      discountType,
      discountValue,
      minPurchase: parseInt(formData.get('minPurchase') as string) || 0,
      expiryDate: formData.get('expiryDate') as string,
      usageLimit: parseInt(formData.get('usageLimit') as string) || 0,
      usedCount: editingCoupon?.usedCount || 0,
      status: formData.get('status') as 'Active' | 'Expired' | 'Disabled'
    };

    if (editingCoupon) {
      updateCoupon(couponData);
    } else {
      addCoupon(couponData);
    }
    setIsAddModalOpen(false);
    setEditingCoupon(null);
  };

  return (
    <div id="coupon-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('coupons')} 
        description={t('couponsDesc')}
        icon={ShoppingBag}
        actions={
          <button onClick={() => { setEditingCoupon(null); setIsAddModalOpen(true); }} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('addCoupon')}
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title={t('activeCoupons')} value={coupons.filter(c => c.status === 'Active').length.toString()} trend="+2" isPositive={true} />
        <KpiCard title={t('totalCouponUsage')} value={coupons.reduce((sum, c) => sum + c.usedCount, 0).toString()} trend="+15%" isPositive={true} />
        <KpiCard title={t('avgDiscountValue')} value="฿120" trend="+5%" isPositive={true} />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('couponCode')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('discount')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('usage')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('expiry')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {coupons.map((coupon) => (
              <tr key={coupon.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4">
                  <span className="font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded border border-indigo-100">{coupon.code}</span>
                </td>
                <td className="px-6 py-4">
                  <span className="font-bold text-slate-900">
                    {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `฿${coupon.discountValue.toLocaleString()}`}
                  </span>
                  <p className="text-[10px] text-slate-400">Min: ฿{coupon.minPurchase.toLocaleString()}</p>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-500 rounded-full" 
                        style={{ width: `${Math.min(100, (coupon.usedCount / coupon.usageLimit) * 100)}%` }}
                      ></div>
                    </div>
                    <span className="text-xs text-slate-600">{coupon.usedCount}/{coupon.usageLimit}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-slate-600">{coupon.expiryDate}</td>
                <td className="px-6 py-4">
                  <StatusBadge status={coupon.status} />
                </td>
                <td className="px-6 py-4 text-center">
                  <div className="flex justify-center gap-2">
                    <button onClick={() => { setEditingCoupon(coupon); setIsAddModalOpen(true); }} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => deleteCoupon(coupon.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{editingCoupon ? t('editCoupon') : t('addCoupon')}</h3>
            <form onSubmit={handleSaveCoupon} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('couponCode')}</label>
                  <input name="code" type="text" className="w-full p-2 border border-slate-200 rounded-lg text-sm font-mono" defaultValue={editingCoupon?.code} required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('discountType')}</label>
                  <select name="discountType" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingCoupon?.discountType || 'percentage'}>
                    <option value="percentage">{t('percentage')}</option>
                    <option value="fixed">{t('fixedAmount')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('discountValue')}</label>
                  <input name="discountValue" type="number" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingCoupon?.discountValue} required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('minPurchase')}</label>
                  <input name="minPurchase" type="number" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingCoupon?.minPurchase} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('expiryDate')}</label>
                  <input name="expiryDate" type="date" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingCoupon?.expiryDate} required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('usageLimit')}</label>
                  <input name="usageLimit" type="number" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingCoupon?.usageLimit} required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('status')}</label>
                <select name="status" className="w-full p-2 border border-slate-200 rounded-lg text-sm" defaultValue={editingCoupon?.status || 'Active'}>
                  <option value="Active">{t('active')}</option>
                  <option value="Expired">{t('expired')}</option>
                  <option value="Disabled">{t('disabled')}</option>
                </select>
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
