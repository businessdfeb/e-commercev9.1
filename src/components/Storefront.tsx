import React, { useState, useEffect } from 'react';
import {
  ShoppingCart, Search, User, Plus, Minus, X,
  ChevronRight, Package, ShoppingBag
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '../i18n/LanguageContext';
import { Product, CartItem } from '../types';

import { OrderSuccessView } from './storefront/OrderSuccessView';
import { TrackOrderView } from './storefront/TrackOrderView';
import { AccountView } from './storefront/AccountView';
import { ChatSupport } from './storefront/ChatSupport';
import Footer from './Footer';
import Auth from './Auth';

import { HomeView } from './storefront/HomeView';
import { ProductDetailView } from './storefront/ProductDetailView';
import { CheckoutView } from './storefront/CheckoutView';
import { OrganizationSchema } from './SEO';
import { useSettings } from './SettingsContext';
import { getCheckoutCtaLabel, isGuestCheckoutBlocked } from '../utils/checkoutSettings';
import { invalidateCurrentUserProfile } from '../utils/sessionUser';

type ViewState = 'home' | 'pdp' | 'checkout' | 'account' | 'order-success' | 'track-order';

export default function Storefront({
  user,
  onLogin,
  onUserChange,
  cart,
  addToCart,
  updateQuantity,
  clearCart,
  onOrderComplete
}: {
  user?: any,
  onLogin?: (user: any) => void,
  onUserChange?: (user: any) => void,
  cart: CartItem[],
  addToCart: (product: Product, quantity?: number, color?: string, size?: string, variantId?: string) => void,
  updateQuantity: (id: string, delta: number, color?: string, size?: string, variantId?: string) => void,
  clearCart: () => void,
  onOrderComplete?: (cart: CartItem[]) => void
}) {
  const { t } = useLanguage();
  const [view, setView] = useState<ViewState>('home');
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);
  const [lastOrderAccessToken, setLastOrderAccessToken] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [postAuthView, setPostAuthView] = useState<ViewState | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const { settings } = useSettings();

  // Load recently viewed from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('prostore_recently_viewed');
    if (saved) {
      try {
        setRecentlyViewed(JSON.parse(saved));
      } catch (e) {
        console.error('Error parsing recently viewed:', e);
      }
    }
  }, []);

  const [wishlist, setWishlist] = useState<string[]>(user?.wishlist || []);

  // Sync wishlist when user changes
  useEffect(() => {
    if (user && user.wishlist) {
      setWishlist(user.wishlist);
    } else {
      setWishlist([]);
    }
  }, [user]);

  const toggleWishlist = async (productId: string) => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }

    const nextWishlist = wishlist.includes(productId)
      ? wishlist.filter(id => id !== productId)
      : [...wishlist, productId];

    setWishlist(nextWishlist);

    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ wishlist: nextWishlist })
      });
      if (!res.ok) {
        throw new Error('Failed to save wishlist');
      }
      const payload = await res.json();
      invalidateCurrentUserProfile();
      onUserChange?.(payload.user);
    } catch (err) {
      console.error('Error saving wishlist:', err);
      setWishlist(user?.wishlist || []);
    }
  };

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด');

  // Navigation Helpers
  const goToHome = () => { setView('home'); setSelectedProduct(null); window.scrollTo(0,0); };
  const goToPDP = (product: Product) => {
    setSelectedProduct(product);
    setView('pdp');
    window.scrollTo(0,0);

    // Update recently viewed
    setRecentlyViewed(prev => {
      const filtered = prev.filter(p => p.id !== product.id);
      const updated = [product, ...filtered].slice(0, 10);
      localStorage.setItem('prostore_recently_viewed', JSON.stringify(updated));
      return updated;
    });
  };

  const goToCheckout = () => {
    if (isGuestCheckoutBlocked(user, settings)) {
      setPostAuthView('checkout');
      setIsAuthOpen(true);
      setIsCartOpen(false);
      return;
    }

    setView('checkout');
    setIsCartOpen(false);
    window.scrollTo(0,0);
  };

  const goToAccount = () => {
    if (!user) {
      setPostAuthView('account');
      setIsAuthOpen(true);
    } else {
      setView('account');
      window.scrollTo(0,0);
    }
  };

  const handleLoginSuccess = (userData: any) => {
    if (onLogin) onLogin(userData);
    setIsAuthOpen(false);
    if (postAuthView) {
      setView(postAuthView);
      setPostAuthView(null);
      window.scrollTo(0, 0);
    }
  };

  // Cart Logic Wrapper
  const handleAddToCart = (product: Product, quantity = 1, color?: string, size?: string, variantId?: string) => {
    addToCart(product, quantity, color, size, variantId);
    setIsCartOpen(true);
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <OrganizationSchema settings={settings} />
      {/* Navbar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3 cursor-pointer group" onClick={goToHome}>
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-indigo-200 group-hover:scale-105 transition-transform">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-black text-slate-900 tracking-tight leading-none group-hover:text-indigo-600 transition-colors">ProStore</span>
                <span className="text-[10px] font-medium text-slate-500 tracking-widest uppercase">Premium Shop</span>
              </div>
            </div>

            {/* Smart Search Bar */}
            <div className="flex-1 max-w-xl mx-4 sm:mx-8 relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); if(view !== 'home') goToHome(); }}
                className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-full leading-5 bg-slate-50 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 sm:text-sm transition-all shadow-sm"
                placeholder={t('searchPlaceholder')}
              />
            </div>

            <div className="flex items-center gap-4 sm:gap-6">
              <button
                onClick={() => setView('track-order')}
                className="text-slate-500 hover:text-indigo-600 transition-colors flex flex-col items-center gap-0.5 group"
              >
                <Package className="h-5 w-5 group-hover:scale-110 transition-transform" />
                <span className="text-[10px] font-medium hidden sm:block uppercase tracking-wide">{t('track')}</span>
              </button>
              <button onClick={goToAccount} className="text-slate-500 hover:text-indigo-600 transition-colors flex flex-col items-center gap-0.5 group">
                <User className="h-5 w-5 group-hover:scale-110 transition-transform" />
                <span className="text-[10px] font-medium hidden sm:block uppercase tracking-wide">{t('account')}</span>
              </button>
              <button
                className="text-slate-500 hover:text-indigo-600 relative transition-colors flex flex-col items-center gap-0.5 group"
                onClick={() => setIsCartOpen(true)}
              >
                <div className="relative">
                  <ShoppingCart className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  {cartCount > 0 && (
                    <span className="absolute -top-2 -right-2 bg-rose-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center ring-2 ring-white">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium hidden sm:block uppercase tracking-wide">{t('cart')}</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="pb-12">
        {view === 'home' && (
          <HomeView
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            onProductClick={goToPDP}
            onAddToCart={(p: Product) => handleAddToCart(p, 1, p.colors?.[0], p.sizes?.[0])}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            recentlyViewed={recentlyViewed}
          />
        )}
        {view === 'pdp' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            onBack={goToHome}
            onAddToCart={handleAddToCart}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
          />
        )}
        {view === 'checkout' && (
          <CheckoutView
            cart={cart}
            subtotal={cartSubtotal}
            user={user}
            settings={settings}
            onBack={() => setIsCartOpen(true)}
            onSuccess={({ orderId, trackingAccessToken }) => {
              if (onOrderComplete) onOrderComplete(cart);
              clearCart();
              setLastOrderId(orderId);
              setLastOrderAccessToken(trackingAccessToken || null);
              setView('order-success');
            }}
          />
        )}
        {view === 'order-success' && (
          <OrderSuccessView
            orderId={lastOrderId || ''}
            trackingAccessToken={lastOrderAccessToken}
            onGoHome={goToHome}
            onGoAccount={goToAccount}
            onTrackOrder={() => setView('track-order')}
            isLoggedIn={!!user}
          />
        )}
        {view === 'account' && (
          <AccountView user={user} onUserChange={onUserChange} />
        )}
        {view === 'track-order' && (
          <TrackOrderView onBack={goToHome} initialOrderId={lastOrderId || undefined} />
        )}
      </main>

      <Footer />

      {/* Auth Modal */}
      <AnimatePresence>
        {isAuthOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md"
            >
              <button
                onClick={() => {
                  setIsAuthOpen(false);
                  setPostAuthView(null);
                }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 z-10"
              >
                <X className="w-6 h-6" />
              </button>
              <div className="bg-white rounded-2xl overflow-hidden shadow-2xl">
                <Auth onLogin={handleLoginSuccess} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shopping Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={() => setIsCartOpen(false)} />
          <div className="absolute inset-y-0 right-0 max-w-md w-full flex">
            <div className="w-full h-full bg-white shadow-2xl flex flex-col transform transition-transform">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5" /> {t('cartTitle')} ({cartCount})
                </h2>
                <button onClick={() => setIsCartOpen(false)} className="text-gray-400 hover:text-gray-500 bg-gray-100 p-1 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500">
                    <ShoppingCart className="w-16 h-16 mb-4 text-gray-300" />
                    <p className="font-medium text-gray-900">{t('emptyCart')}</p>
                    <p className="text-sm mt-1">{t('goShop')}</p>
                    <button onClick={() => {setIsCartOpen(false); goToHome();}} className="mt-6 px-6 py-2 bg-indigo-600 text-white rounded-full text-sm font-medium hover:bg-indigo-700">
                      {t('shopButton')}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {cart.map((item, index) => (
                      <div key={`${item.id}-${index}`} className="flex gap-4 bg-white p-4 rounded-xl shadow-sm border border-gray-100 items-center">
                        <div className="text-gray-400 font-bold text-sm w-5 text-center shrink-0">{index + 1}.</div>
                        <img src={item.image} alt={item.name} className="w-20 h-20 rounded-lg object-cover bg-gray-100" referrerPolicy="no-referrer" />
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="text-sm font-medium text-gray-900 line-clamp-2 leading-tight">{item.name}</h4>
                            <div className="text-xs text-gray-500 mt-1 flex gap-2">
                              {item.variantId && item.variants ? (
                                <span>{item.variants.find(v => v.id === item.variantId)?.name}: {item.variants.find(v => v.id === item.variantId)?.value}</span>
                              ) : (
                                <>
                                  {item.selectedColor && <span>{t('color')}: {item.selectedColor}</span>}
                                  {item.selectedSize && <span>{t('size')}: {item.selectedSize}</span>}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between mt-2">
                            <p className="text-sm font-bold text-indigo-600">฿{item.price.toLocaleString()}</p>
                            <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-1 border border-gray-200">
                              <button onClick={() => updateQuantity(item.id, -1, item.selectedColor, item.selectedSize, item.variantId)} className="p-1 text-gray-500 hover:text-gray-900">
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-medium w-4 text-center">{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.id, 1, item.selectedColor, item.selectedSize, item.variantId)} className="p-1 text-gray-500 hover:text-gray-900">
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {cart.length > 0 && (
                <div className="border-t border-gray-100 p-6 bg-white shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.05)]">
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>{t('subtotal')}</span>
                    <span>฿{cartSubtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold text-gray-900 mb-6">
                    <span>{t('netTotal')}</span>
                    <span>฿{cartSubtotal.toLocaleString()}</span>
                  </div>
                  <button
                    onClick={goToCheckout}
                    className="w-full bg-indigo-600 text-white py-3.5 px-4 rounded-xl font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 shadow-md shadow-indigo-200"
                  >
                    {getCheckoutCtaLabel(user, settings, t('checkout'))} <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Live Chat Support */}
      <ChatSupport />
    </div>
  );
}
