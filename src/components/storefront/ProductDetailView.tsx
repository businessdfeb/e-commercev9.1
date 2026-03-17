import React, { useState } from 'react';
import { ArrowLeft, PlayCircle, Star, CheckCircle2, Minus, Plus, ShoppingCart, Heart, Share2, Facebook, Twitter, Link2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Product } from '../../types';
import { ProductSchema, Meta, BreadcrumbSchema } from '../SEO';

export function ProductDetailView({ product, onBack, onAddToCart, wishlist, onToggleWishlist }: { product: Product, onBack: () => void, onAddToCart: (product: Product, quantity: number, color?: string, size?: string, variantId?: string) => void, wishlist: string[], onToggleWishlist: (id: string) => void }) {
  const { t } = useLanguage();
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0] || '');
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || '');
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [showVideo, setShowVideo] = useState(false);

  // Auto-select first variant if available
  React.useEffect(() => {
    if (product.variants && product.variants.length > 0 && !selectedVariantId) {
      setSelectedVariantId(product.variants[0].id);
    }
  }, [product]);

  const currentVariant = product.variants?.find(v => v.id === selectedVariantId);
  const displayPrice = currentVariant 
    ? (product.flashSalePrice || product.price) + currentVariant.price_modifier 
    : (product.flashSalePrice || product.price);
  const displayStock = currentVariant ? currentVariant.stock : product.stock;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Meta 
        title={product.name} 
        description={product.description} 
        image={product.image} 
        url={`${window.location.origin}/product/${product.id}`} 
      />
      <ProductSchema product={product} />
      <BreadcrumbSchema items={[
        { name: 'Home', url: '/' },
        { name: product.category, url: `/category/${product.category}` },
        { name: product.name, url: `/product/${product.id}` }
      ]} />
      <button onClick={onBack} className="flex items-center text-sm text-gray-500 hover:text-indigo-600 mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> {t('backToHome')}
      </button>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
          {/* Media Section */}
          <div className="relative aspect-square md:aspect-auto md:h-full bg-gray-100 border-r border-gray-100">
            {showVideo ? (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-white">
                <div className="text-center">
                  <PlayCircle className="w-16 h-16 mx-auto mb-2 opacity-50 animate-pulse" />
                  <p className="text-sm text-gray-400">Video Player Placeholder</p>
                  <button onClick={() => setShowVideo(false)} className="mt-4 text-xs underline">Back to Image</button>
                </div>
              </div>
            ) : (
              <>
                <img src={product.image} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                <button 
                  onClick={() => setShowVideo(true)}
                  className="absolute bottom-6 left-6 bg-white/90 backdrop-blur-sm px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 hover:bg-white shadow-lg transition-colors"
                >
                  <PlayCircle className="w-4 h-4 text-indigo-600" /> ดูวิดีโอสินค้า
                </button>
              </>
            )}
          </div>

          {/* Info Section */}
          <div className="p-8 md:p-12 flex flex-col">
            <div className="text-sm text-indigo-600 font-bold uppercase tracking-wider mb-2">{product.brand || product.category}</div>
            <h1 className="text-3xl font-extrabold text-gray-900 mb-4 leading-tight">{product.name}</h1>
            
            <div className="flex items-center gap-4 mb-6">
              <div className="flex items-center text-yellow-400">
                <Star className="w-5 h-5 fill-current" />
                <span className="text-gray-900 font-bold ml-2">{product.rating}</span>
              </div>
              <span className="text-gray-400">|</span>
              <span className="text-gray-500 underline cursor-pointer">{product.reviewsCount} รีวิว</span>
              <span className="text-gray-400">|</span>
              <span className="text-green-600 font-medium flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> มีสินค้า ({displayStock})</span>
            </div>

            <div className="flex items-baseline gap-3 mb-8">
              {product.flashSalePrice ? (
                <>
                  <div className="text-4xl font-bold text-rose-600">฿{displayPrice.toLocaleString()}</div>
                  <div className="text-xl text-gray-400 line-through">฿{(product.price + (currentVariant?.price_modifier || 0)).toLocaleString()}</div>
                  <span className="bg-rose-100 text-rose-600 px-2 py-1 rounded text-xs font-bold">-{Math.round((1 - product.flashSalePrice / product.price) * 100)}%</span>
                </>
              ) : (
                <div className="text-4xl font-bold text-gray-900">฿{displayPrice.toLocaleString()}</div>
              )}
            </div>

            <p className="text-gray-600 mb-8 leading-relaxed">{product.description}</p>

            {/* Social Share */}
            <div className="flex items-center gap-3 mb-8">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Share:</span>
              <button className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-indigo-600 hover:text-white transition-all">
                <Facebook className="w-4 h-4" />
              </button>
              <button className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-sky-500 hover:text-white transition-all">
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  alert('Link copied to clipboard!');
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-900 hover:text-white transition-all"
              >
                <Link2 className="w-4 h-4" />
              </button>
            </div>

            {/* Variations */}
            <div className="space-y-6 mb-8">
              {product.variants && product.variants.length > 0 ? (
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Select Variant:</h4>
                  <div className="flex flex-wrap gap-3">
                    {product.variants.map((v: any) => (
                      <button 
                        key={v.id}
                        onClick={() => setSelectedVariantId(v.id)}
                        disabled={v.stock < 1}
                        className={`px-4 py-2 border rounded-xl text-sm font-medium transition-all ${
                          selectedVariantId === v.id 
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600' 
                            : v.stock < 1 ? 'border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed' : 'border-gray-200 text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {v.name}: {v.value}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {product.colors && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-3">เลือกสี: <span className="text-gray-500 font-normal">{selectedColor}</span></h4>
                      <div className="flex gap-3">
                        {product.colors.map((c: string) => (
                          <button 
                            key={c}
                            onClick={() => setSelectedColor(c)}
                            className={`px-4 py-2 border rounded-xl text-sm font-medium transition-all ${
                              selectedColor === c ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600' : 'border-gray-200 text-gray-700 hover:border-gray-300'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {product.sizes && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-3">เลือกไซส์: <span className="text-gray-500 font-normal">{selectedSize}</span></h4>
                      <div className="flex gap-3">
                        {product.sizes.map((s: string) => (
                          <button 
                            key={s}
                            onClick={() => setSelectedSize(s)}
                            className={`w-12 h-12 border rounded-xl text-sm font-medium flex items-center justify-center transition-all ${
                              selectedSize === s ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600' : 'border-gray-200 text-gray-700 hover:border-gray-300'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-4 mt-auto pt-8 border-t border-gray-100">
              <div className="flex items-center bg-gray-50 rounded-xl border border-gray-200 p-1">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-3 text-gray-500 hover:text-gray-900"><Minus className="w-4 h-4" /></button>
                <span className="w-8 text-center font-medium">{qty}</span>
                <button onClick={() => setQty(Math.min(displayStock, qty + 1))} className="p-3 text-gray-500 hover:text-gray-900"><Plus className="w-4 h-4" /></button>
              </div>
              <button 
                onClick={() => {
                  const color = currentVariant?.name === 'Color' ? currentVariant.value : selectedColor;
                  const size = currentVariant?.name === 'Size' ? currentVariant.value : selectedSize;
                  onAddToCart(product, qty, color, size, selectedVariantId);
                }}
                disabled={displayStock === 0}
                className="flex-1 bg-indigo-600 text-white rounded-xl font-bold text-lg hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-5 h-5" /> เพิ่มลงตะกร้า
              </button>
              <button 
                onClick={() => onToggleWishlist(product.id)}
                className={`p-4 rounded-xl border-2 transition-colors flex items-center justify-center ${
                  wishlist.includes(product.id) 
                    ? 'border-rose-500 bg-rose-50 text-rose-500' 
                    : 'border-gray-200 text-gray-400 hover:border-rose-200 hover:text-rose-500'
                }`}
              >
                <Heart className={`w-6 h-6 ${wishlist.includes(product.id) ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      {product.reviews && (
        <div className="mt-12">
          <h3 className="text-2xl font-bold text-gray-900 mb-6">รีวิวจากลูกค้า ({product.reviews.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {product.reviews.map((review: any) => (
              <div key={review.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold">
                      {review.user.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{review.user}</p>
                      <p className="text-xs text-gray-500">{review.date}</p>
                    </div>
                  </div>
                  <div className="flex text-yellow-400">
                    {[...Array(5)].map((_, i) => <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'fill-current' : 'text-gray-200'}`} />)}
                  </div>
                </div>
                <p className="text-gray-600 text-sm">{review.comment}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
