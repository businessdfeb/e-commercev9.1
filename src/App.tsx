import React, { useState, useEffect } from 'react';
import Storefront from './components/Storefront';
import AdminPanel from './components/AdminPanel';
import Auth from './components/Auth';
import LanguageSwitcher from './components/LanguageSwitcher';
import { Store, Settings, LogOut } from 'lucide-react';
import { CartItem, Product } from './types';
import { useLanguage } from './i18n/LanguageContext';
import { useProducts } from './components/ProductContext';
import { canAccessAdminConsole, clearStoredAuthUser, isAdmin, persistAuthUser } from './utils/auth';
import { getCurrentUserProfile, invalidateCurrentUserProfile } from './utils/sessionUser';

export default function App() {
  const [mode, setMode] = useState<'storefront' | 'admin'>('storefront');
  const [user, setUser] = useState<any>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const { t } = useLanguage();
  const { refreshProducts } = useProducts();

  const refreshUserProfile = async () => {
    if (!localStorage.getItem('prostore_token')) {
      setUser(null);
      clearStoredAuthUser();
      return null;
    }

    const nextUser = await getCurrentUserProfile();
    if (!nextUser) {
      throw new Error('Failed to fetch user');
    }
    setUser(nextUser);
    persistAuthUser(nextUser);
    return nextUser;
  };

  useEffect(() => {
    const token = localStorage.getItem('prostore_token');
    if (token) {
      refreshUserProfile()
      .catch(err => {
        console.error('Error fetching user profile:', err);
        localStorage.removeItem('prostore_token');
        clearStoredAuthUser();
      });
    }
  }, []);

  const handleLogin = (userData: any) => {
    invalidateCurrentUserProfile();
    setUser(userData);
    persistAuthUser(userData);
  };

  const handleUserChange = (userData: any) => {
    invalidateCurrentUserProfile();
    setUser(userData);
    persistAuthUser(userData);
  };

  const handleLogout = () => {
    invalidateCurrentUserProfile();
    setUser(null);
    localStorage.removeItem('prostore_token');
    clearStoredAuthUser();
    window.dispatchEvent(new Event('prostore-auth-changed'));
    setMode('storefront');
  };

  const addToCart = (product: Product, quantity = 1, color?: string, size?: string, variantId?: string) => {
    let stock = product.stock;
    let finalPrice = product.flashSalePrice || product.price;

    // Prioritize variantId if provided
    if (variantId && product.variants) {
      const variant = product.variants.find(v => v.id === variantId);
      if (variant) {
        stock = variant.stock;
        finalPrice += variant.price_modifier;
      }
    } else {
      // If no variantId, calculate based on selected color/size if they match any variants
      const selectedVariants = [];
      if (color) {
        const v = product.variants?.find(v => v.value === color);
        if (v) selectedVariants.push(v);
      }
      if (size) {
        const v = product.variants?.find(v => v.value === size);
        if (v) selectedVariants.push(v);
      }

      if (selectedVariants.length > 0) {
        // Use the minimum stock of all selected variants as the limit
        stock = Math.min(...selectedVariants.map(v => v.stock));
        // Add all price modifiers
        finalPrice += selectedVariants.reduce((sum, v) => sum + v.price_modifier, 0);
      }
    }

    if (stock < quantity) {
      alert(t('insufficientStock'));
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => 
        item.id === product.id && 
        (variantId ? item.variantId === variantId : (item.selectedColor === color && item.selectedSize === size))
      );
      
      if (existing) {
        if (existing.quantity + quantity > stock) {
          alert(t('insufficientStock'));
          return prev;
        }
        return prev.map((item) =>
          item === existing ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prev, { ...product, price: finalPrice, quantity, selectedColor: color, selectedSize: size, variantId }];
    });
  };

  const updateQuantity = (id: string, delta: number, color?: string, size?: string, variantId?: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id && (variantId ? item.variantId === variantId : (item.selectedColor === color && item.selectedSize === size))) {
          let stock = item.stock;
          
          if (variantId && item.variants) {
            const variant = item.variants.find((v: any) => v.id === variantId);
            if (variant) stock = variant.stock;
          } else {
            const selectedVariants = [];
            if (item.selectedColor) {
              const v = item.variants?.find((v: any) => v.value === item.selectedColor);
              if (v) selectedVariants.push(v);
            }
            if (item.selectedSize) {
              const v = item.variants?.find((v: any) => v.value === item.selectedSize);
              if (v) selectedVariants.push(v);
            }
            if (selectedVariants.length > 0) {
              stock = Math.min(...selectedVariants.map(v => v.stock));
            }
          }

          const newQuantity = Math.max(0, item.quantity + delta);
          if (delta > 0 && newQuantity > stock) {
            alert(t('insufficientStock'));
            return item;
          }
          return { ...item, quantity: newQuantity };
        }
        return item;
      }).filter((item) => item.quantity > 0)
    );
  };

  const clearCart = () => setCart([]);

  return (
    <div className="min-h-screen flex flex-col font-sans bg-slate-50 text-slate-900">
      {/* Mode Switcher & User Status - Technical Bar */}
      <div className="bg-slate-900 text-slate-300 py-2 px-4 flex justify-between items-center text-xs font-mono border-b border-slate-800 z-50 relative shadow-sm">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="font-semibold tracking-wide text-white uppercase">{t('proStoreSystem')}</span>
            <span className="text-slate-500">v1.0.2-beta</span>
          </div>
          
          <div className="h-4 w-px bg-slate-700 mx-2 hidden sm:block"></div>

          <div className="flex bg-slate-800/50 rounded-md p-0.5 border border-slate-700/50">
            <button
              onClick={() => setMode('storefront')}
              className={`flex items-center gap-2 px-3 py-1 rounded transition-all ${
                mode === 'storefront' 
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-[0_0_10px_rgba(99,102,241,0.1)]' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>{t('storefront')}</span>
            </button>
            <button
              onClick={() => setMode('admin')}
              className={`flex items-center gap-2 px-3 py-1 rounded transition-all ${
                mode === 'admin' 
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.1)]' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{t('adminConsole')}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          {user ? (
            <div className="flex items-center gap-3 bg-slate-800/50 px-3 py-1 rounded-full border border-slate-700/50">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400"></div>
              <span className="text-slate-300">
                <span className="text-white font-medium">{user.name}</span> 
                {user.points !== undefined && (
                  <span className="text-indigo-400 ml-2 font-bold">{user.points.toLocaleString()} pts</span>
                )}
                <span className="text-slate-500 ml-1">({user.role})</span>
              </span>
              <button 
                onClick={handleLogout}
                className="text-slate-400 hover:text-red-400 transition-colors ml-2"
                title={t('logout')}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-slate-500 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-slate-600"></div>
              {t('guestSession')}
            </span>
          )}
        </div>
      </div>

      {/* Main App Area */}
      <div className="flex-1 relative">
        {mode === 'admin' ? (
          canAccessAdminConsole(user) ? (
            <AdminPanel user={user} />
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[80vh]">
              {user ? (
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-red-600 mb-2">{t('accessDenied')}</h2>
                  <p className="text-gray-600 mb-4">
                    {isAdmin(user) ? t('noPermissionAdmin') : 'Your account does not have admin console access.'}
                  </p>
                  <button onClick={() => setMode('storefront')} className="text-indigo-600 hover:underline">{t('goBackStorefront')}</button>
                </div>
              ) : (
                <Auth onLogin={handleLogin} defaultRole="admin" />
              )}
            </div>
          )
        ) : (
          <Storefront 
            user={user} 
            onLogin={handleLogin} 
            onUserChange={handleUserChange}
            cart={cart}
            addToCart={addToCart}
            updateQuantity={updateQuantity}
            clearCart={clearCart}
            onOrderComplete={async () => {
              // Refresh products to get updated stock
              await refreshProducts();
              
              // Refresh user profile to update points
              if (user) {
                try {
                  await refreshUserProfile();
                } catch (err) {
                  console.error('Error refreshing user profile:', err);
                }
              }
            }}
          /> 
        )}
      </div>
    </div>
  );
}
