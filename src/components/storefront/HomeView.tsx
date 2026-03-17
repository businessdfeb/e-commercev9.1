import React, { useState, useMemo, useEffect } from 'react';
import { Search, Star, Plus, Heart, Zap, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '../../i18n/LanguageContext';
import { useProducts } from '../ProductContext';
import { Product } from '../../types';
import HeroSlider from '../HeroSlider';
import NewsTicker from '../NewsTicker';
import { FlashSaleTimer } from './FlashSaleTimer';
import { FAQView } from './FAQView';
import { Meta } from '../SEO';

export function HomeView({ searchQuery, selectedCategory, setSelectedCategory, onProductClick, onAddToCart, wishlist, onToggleWishlist, recentlyViewed }: { searchQuery: string, selectedCategory: string, setSelectedCategory: (category: string) => void, onProductClick: (product: Product) => void, onAddToCart: (product: Product) => void, wishlist: string[], onToggleWishlist: (id: string) => void, recentlyViewed: Product[] }) {
  const { t } = useLanguage();
  const { products: contextProducts, flashSales, showcaseProductIds } = useProducts();
  const categories = ['ทั้งหมด', 'Electronics', 'Apparel', 'Furniture', 'Home'];
  
  const [sortOption, setSortOption] = useState('newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFlashSaleOnly, setShowFlashSaleOnly] = useState(false);
  const [showShowcaseOnly, setShowShowcaseOnly] = useState(false);

  // Merge flash sales into products
  const products = useMemo(() => {
    return contextProducts.map(p => {
      const activeSale = flashSales.find(s => s.product_id === p.id && s.status === 'Active');
      if (activeSale) {
        return { ...p, flashSalePrice: activeSale.discount_price };
      }
      return p;
    });
  }, [contextProducts, flashSales]);

  useEffect(() => {
    if (selectedCategory !== 'ทั้งหมด') {
      setShowFlashSaleOnly(false);
      setShowShowcaseOnly(false);
    }
  }, [selectedCategory]);

  // Showcase Products (Top Rated or Featured)
  const showcaseProducts = useMemo(() => {
    return products.filter(p => showcaseProductIds.includes(p.id));
  }, [products, showcaseProductIds]);

  // Smart Search & Filtering Logic
  const filteredProducts = useMemo(() => {
    let result = products.filter(p => {
      const matchCategory = selectedCategory === 'ทั้งหมด' || p.category === selectedCategory;
      const searchLower = searchQuery.toLowerCase();
      const matchSearch = p.name.toLowerCase().includes(searchLower) || 
                          p.brand?.toLowerCase().includes(searchLower) ||
                          p.category.toLowerCase().includes(searchLower);
      
      const price = p.flashSalePrice || p.price;
      const min = minPrice ? parseFloat(minPrice) : 0;
      const max = maxPrice ? parseFloat(maxPrice) : Infinity;
      const matchPrice = price >= min && price <= max;

      const matchFlashSale = !showFlashSaleOnly || (p.flashSalePrice != null && p.flashSalePrice > 0);
      const matchShowcase = !showShowcaseOnly || p.featured;

      return matchCategory && matchSearch && matchPrice && matchFlashSale && matchShowcase;
    });

    // Sorting Logic
    if (sortOption === 'price-asc') {
      result.sort((a, b) => (a.flashSalePrice || a.price) - (b.flashSalePrice || b.price));
    } else if (sortOption === 'price-desc') {
      result.sort((a, b) => (b.flashSalePrice || b.price) - (a.flashSalePrice || a.price));
    } else {
      // Newest (Default - assume mock data order is somewhat chronological or random)
      // In real app, sort by date created
    }

    return result;
  }, [products, searchQuery, selectedCategory, sortOption, minPrice, maxPrice, showFlashSaleOnly, showShowcaseOnly]);

  return (
    <>
      <Meta 
        title="ProStore - Premium Electronics & Lifestyle Shop in Laos" 
        description="ProStore is the leading online retailer in Laos for premium electronics, gadgets, and lifestyle products. Fast delivery, secure payment, and excellent customer service."
        url={window.location.origin}
      />
      {/* Hero Slider (Hide when searching) */}
      {!searchQuery && selectedCategory === 'ทั้งหมด' && (
        <>
          <HeroSlider />
          <NewsTicker />
          
          {/* Flash Sale Section */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="bg-rose-600 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl shadow-rose-200 overflow-hidden relative">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl"></div>
              <div className="flex items-center gap-4 relative z-10">
                <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-rose-600 shadow-lg">
                  <Zap className="w-7 h-7 fill-current" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">{t('flashSale')}</h2>
                  <p className="text-rose-100 text-sm font-medium">{t('flashSaleDesc')}</p>
                </div>
              </div>
              
              <FlashSaleTimer />

              <button 
                onClick={() => {
                  setShowFlashSaleOnly(true);
                  setShowShowcaseOnly(false);
                  setSelectedCategory('ทั้งหมด');
                  document.getElementById('product-grid')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="group flex items-center gap-2 bg-white text-rose-600 px-8 py-3 rounded-full font-bold text-sm hover:bg-rose-50 hover:scale-105 hover:shadow-rose-500/30 transition-all duration-300 shadow-lg relative z-10"
              >
                {t('shopNow')}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </section>
          
          {/* Product Showcase Section */}
          {showcaseProducts.length > 0 && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
              <div className="flex items-end justify-between mb-8">
                <div>
                  <h2 className="text-3xl font-bold text-slate-900 tracking-tight">{t('productShowcase')}</h2>
                  <p className="text-slate-500 mt-2">{t('productShowcaseDesc')}</p>
                </div>
                <button 
                  onClick={() => {
                    setShowShowcaseOnly(true);
                    setSelectedCategory('ทั้งหมด');
                    document.getElementById('product-grid')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="hidden sm:flex items-center gap-2 text-indigo-600 font-bold hover:text-indigo-800 transition-colors"
                >
                  {t('viewAll')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {showcaseProducts.map((product, idx) => (
                  <motion.div 
                    key={product.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    viewport={{ once: true }}
                    className="relative group cursor-pointer overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500"
                    onClick={() => onProductClick(product)}
                  >
                    <div className="aspect-[4/5] overflow-hidden">
                      <img 
                        src={product.image} 
                        alt={product.name} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity"></div>
                    </div>
                    
                    <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2 py-0.5 bg-indigo-600 text-[10px] font-bold uppercase tracking-wider rounded">Featured</span>
                        <div className="flex items-center text-amber-400">
                          <Star className="w-3 h-3 fill-current" />
                          <span className="text-xs font-bold ml-1">{product.rating}</span>
                        </div>
                      </div>
                      <h3 className="text-xl font-bold mb-1 line-clamp-1">{product.name}</h3>
                      <p className="text-sm text-slate-200 mb-4 line-clamp-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 h-0 group-hover:h-10 overflow-hidden">
                        {product.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl font-bold">฿{product.price.toLocaleString()}</span>
                        <div className="flex gap-2">
                          <button 
                            onClick={(e) => { e.stopPropagation(); onToggleWishlist(product.id); }}
                            className="w-10 h-10 bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center hover:bg-rose-500 transition-colors shadow-lg"
                          >
                            <Heart className={`w-5 h-5 ${wishlist.includes(product.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                          </button>
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              if (product.variants && product.variants.length > 0) {
                                onProductClick(product);
                              } else {
                                onAddToCart(product); 
                              }
                            }}
                            className="w-10 h-10 bg-white text-slate-900 rounded-full flex items-center justify-center hover:bg-indigo-600 hover:text-white transition-colors shadow-lg"
                          >
                            <Plus className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <div id="product-grid" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category Filters & Tools */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          {/* Categories */}
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide flex-1">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat && !showFlashSaleOnly && !showShowcaseOnly
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {cat}
              </button>
            ))}
            {/* Flash Sale Filter Button */}
            <button
              onClick={() => {
                setShowFlashSaleOnly(true);
                setShowShowcaseOnly(false);
                setSelectedCategory('ทั้งหมด');
              }}
              className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
                showFlashSaleOnly
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-200' 
                  : 'bg-white border border-rose-200 text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Zap className="w-3 h-3 fill-current" />
              {t('flashSale')}
            </button>

            {/* Showcase Filter Button */}
            <button
              onClick={() => {
                setShowShowcaseOnly(true);
                setShowFlashSaleOnly(false);
                setSelectedCategory('ทั้งหมด');
              }}
              className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
                showShowcaseOnly
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-200' 
                  : 'bg-white border border-amber-200 text-amber-600 hover:bg-amber-50'
              }`}
            >
              <Star className="w-3 h-3 fill-current" />
              {t('showcase')}
            </button>
          </div>

          {/* Sort & Filter Tools */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
              <span className="text-sm text-gray-500 whitespace-nowrap">{t('price')}:</span>
              <input 
                type="number" 
                placeholder={t('min')} 
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-16 text-sm border-none p-0 focus:ring-0 text-gray-900 placeholder-gray-400"
              />
              <span className="text-gray-300">-</span>
              <input 
                type="number" 
                placeholder={t('max')} 
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-16 text-sm border-none p-0 focus:ring-0 text-gray-900 placeholder-gray-400"
              />
            </div>

            <select 
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="bg-white border border-gray-200 text-gray-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 shadow-sm"
            >
              <option value="newest">{t('sortNewest')}</option>
              <option value="price-asc">{t('sortPriceAsc')}</option>
              <option value="price-desc">{t('sortPriceDesc')}</option>
            </select>
          </div>
        </div>

        {/* Search Results Header */}
        {searchQuery && (
          <div className="mb-6 text-gray-600">
            {t('searchResults')} <span className="font-bold text-gray-900">"{searchQuery}"</span> ({filteredProducts.length} {t('items')})
          </div>
        )}

        {/* Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
            {filteredProducts.map((product) => (
              <div key={product.id} className="bg-white rounded border border-slate-200 overflow-hidden hover:shadow-lg hover:border-indigo-200 transition-all duration-300 group flex flex-col">
                <div 
                  className="relative aspect-square overflow-hidden bg-slate-100 cursor-pointer"
                  onClick={() => onProductClick(product)}
                >
                  <img 
                    src={product.image} 
                    alt={product.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                  {product.stock === 0 && (
                    <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
                      <span className="bg-slate-900 text-white px-3 py-1 rounded text-xs font-bold uppercase tracking-wider">{t('outOfStock')}</span>
                    </div>
                  )}
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <div className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider mb-1">{product.brand || product.category}</div>
                  <h3 
                    className="text-slate-900 font-medium text-sm leading-snug mb-2 line-clamp-2 cursor-pointer hover:text-indigo-600 transition-colors"
                    onClick={() => onProductClick(product)}
                  >
                    {product.name}
                  </h3>
                  <div className="flex items-center mb-4 mt-auto">
                    <div className="flex text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-current" />
                    </div>
                    <span className="text-xs text-slate-500 ml-1.5 font-medium">{product.rating} ({product.reviewsCount})</span>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                    <div className="flex flex-col">
                      {product.flashSalePrice ? (
                        <>
                          <span className="text-base font-bold text-rose-600 font-mono">฿{product.flashSalePrice.toLocaleString()}</span>
                          <span className="text-[10px] text-slate-400 line-through">฿{product.price.toLocaleString()}</span>
                        </>
                      ) : (
                        <span className="text-base font-bold text-slate-900 font-mono">฿{product.price.toLocaleString()}</span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={(e) => { e.stopPropagation(); onToggleWishlist(product.id); }}
                        className="p-2 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-colors"
                      >
                        <Heart className={`w-4 h-4 ${wishlist.includes(product.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          if (product.variants && product.variants.length > 0) {
                            onProductClick(product);
                          } else {
                            onAddToCart(product); 
                          }
                        }}
                        disabled={product.stock === 0}
                        className="bg-slate-900 text-white p-2 rounded hover:bg-indigo-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900">{t('noProductsFound')}</h3>
            <p className="text-gray-500 mt-1">{t('tryOtherKeywords')}</p>
          </div>
        )}

        {/* Recently Viewed Section */}
        {!searchQuery && recentlyViewed && recentlyViewed.length > 0 && (
          <div className="mt-20 pt-12 border-t border-slate-200">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{t('recentlyViewed')}</h2>
                <p className="text-slate-500 mt-1 text-sm">{t('recentlyViewedDesc')}</p>
              </div>
              <button 
                onClick={() => { localStorage.removeItem('prostore_recently_viewed'); window.location.reload(); }}
                className="text-xs text-slate-400 hover:text-red-500 transition-colors"
              >
                {t('clearHistory')}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {recentlyViewed.map((product: any) => (
                <div 
                  key={product.id} 
                  className="group cursor-pointer"
                  onClick={() => onProductClick(product)}
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 mb-3 border border-slate-100 group-hover:border-indigo-200 transition-all">
                    <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                  </div>
                  <h4 className="text-xs font-medium text-slate-900 line-clamp-1 group-hover:text-indigo-600 transition-colors">{product.name}</h4>
                  <p className="text-xs font-bold text-slate-500 mt-1">฿{product.price.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {!searchQuery && selectedCategory === 'ທັງໝົດ' && <FAQView />}
    </>
  );
}
