import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

import { Coupon } from '../types';
import { clearApiCache, fetchJsonWithCache } from '../utils/apiCache';

const MARKETING_SETTINGS_CACHE_TTL_MS = 10_000;
const COUPONS_CACHE_TTL_MS = 10_000;

export interface Slide {
  id: number;
  image: string;
  title: string;
  subtitle: string;
  description?: string;
  cta: string;
  color: string;
}

export interface NewsItem {
  id: number;
  content: string;
  active: boolean;
}

interface MarketingContextType {
  slides: Slide[];
  newsItems: NewsItem[];
  coupons: Coupon[];
  marketingError: string;
  couponsError: string;
  resetSlidesToDefaults: () => Promise<void>;
  resetNewsToDefaults: () => Promise<void>;
  replaceSlides: (slides: Slide[]) => Promise<void>;
  replaceNewsItems: (items: NewsItem[]) => Promise<void>;
  addSlide: (slide: Omit<Slide, 'id'>) => Promise<void>;
  updateSlide: (slide: Slide) => Promise<void>;
  deleteSlide: (id: number) => Promise<void>;
  addNewsItem: (item: Omit<NewsItem, 'id'>) => Promise<void>;
  updateNewsItem: (item: NewsItem) => Promise<void>;
  deleteNewsItem: (id: number) => Promise<void>;
  addCoupon: (coupon: Coupon) => Promise<void>;
  updateCoupon: (coupon: Coupon) => Promise<void>;
  deleteCoupon: (id: string) => Promise<void>;
}

const MarketingContext = createContext<MarketingContextType | undefined>(undefined);

export const useMarketing = () => {
  const context = useContext(MarketingContext);
  if (!context) {
    throw new Error('useMarketing must be used within a MarketingProvider');
  }
  return context;
};

export const MarketingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  useLanguage();
  const [marketingError, setMarketingError] = useState('');
  const [couponsError, setCouponsError] = useState('');
  const slidesSettingKey = 'marketing_slides';
  const newsSettingKey = 'marketing_news';

  const defaultSlides: Slide[] = [
    {
      id: 1,
      image: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
      title: "Summer Sale 2026",
      subtitle: "ลดสูงสุด 50% สินค้าแฟชั่นรับลมร้อน",
      description: "พบกับคอลเลคชั่นฤดูร้อนใหม่ล่าสุด พร้อมโปรโมชั่นพิเศษสำหรับสมาชิก",
      cta: "Shop Now",
      color: "from-orange-600 to-red-600"
    },
    {
      id: 2,
      image: "https://images.unsplash.com/photo-1550009158-9ebf69173e03?ixlib=rb-4.0.3&auto=format&fit=crop&w=2001&q=80",
      title: "New Tech Arrivals",
      subtitle: "อัปเกรดชีวิตด้วยแกดเจ็ตล้ำสมัยล่าสุด",
      description: "สินค้าไอทีและอุปกรณ์เสริมรุ่นใหม่ล่าสุด วางจำหน่ายแล้ววันนี้",
      cta: "View New Arrivals",
      color: "from-blue-600 to-indigo-600"
    },
    {
      id: 3,
      image: "https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
      title: "Home & Living",
      subtitle: "แต่งบ้านในฝัน เริ่มต้นเพียง 990 บาท",
      description: "เฟอร์นิเจอร์และของแต่งบ้านดีไซน์สวย คุณภาพดี ราคาเข้าถึงง่าย",
      cta: "Shop Home",
      color: "from-emerald-600 to-teal-600"
    }
  ];

  const defaultNewsItems: NewsItem[] = [
    { id: 1, content: "🔥 Summer Sale ลดสูงสุด 50%!", active: true },
    { id: 2, content: "🚚 ส่งฟรีเมื่อช้อปครบ 1,000 บาท", active: true },
    { id: 3, content: "🆕 คอลเลคชั่นใหม่เข้าแล้ว! ช้อปเลย", active: true }
  ];

  const [slides, setSlides] = useState<Slide[]>(defaultSlides);
  const [newsItems, setNewsItems] = useState<NewsItem[]>(defaultNewsItems);

  const [coupons, setCoupons] = useState<Coupon[]>([]);

  const getAuthHeaders = (includeJson = false) => {
    const token = localStorage.getItem('prostore_token');
    return {
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };

  const clearMarketingAuditCache = () => {
    clearApiCache('/api/audit-logs');
  };

  const readSettingsRows = async () => {
    const payload = await fetchJsonWithCache<any>('/api/settings', {
      headers: getAuthHeaders()
    }, MARKETING_SETTINGS_CACHE_TTL_MS);
    return Array.isArray(payload) ? payload : payload?.results || [];
  };

  const writeSetting = async (key: string, value: unknown) => {
    clearApiCache('/api/settings');
    const payload = { value: JSON.stringify(value) };
    const updateRes = await fetch(`/api/settings/${key}`, {
      method: 'PUT',
      headers: getAuthHeaders(true),
      body: JSON.stringify(payload)
    });

    if (updateRes.ok) {
      clearMarketingAuditCache();
      return;
    }

    if (updateRes.status === 404) {
      const createRes = await fetch('/api/settings', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ key, ...payload })
      });
      if (createRes.ok) {
        clearMarketingAuditCache();
        return;
      }
      if (createRes.status === 401 || createRes.status === 403) {
        throw new Error('forbidden');
      }
    }

    if (updateRes.status === 401 || updateRes.status === 403) {
      throw new Error('forbidden');
    }

    throw new Error(`Failed to save setting ${key}`);
  };

  const parseMarketingRows = (rows: any[]) => {
    const slidesRow = rows.find(row => row?.key === slidesSettingKey);
    const newsRow = rows.find(row => row?.key === newsSettingKey);

    if (slidesRow?.value) {
      try {
        const parsedSlides = JSON.parse(slidesRow.value);
        if (Array.isArray(parsedSlides)) {
          setSlides(parsedSlides);
        }
      } catch (err) {
        console.error('Error parsing marketing slides:', err);
      }
    }

    if (newsRow?.value) {
      try {
        const parsedNews = JSON.parse(newsRow.value);
        if (Array.isArray(parsedNews)) {
          setNewsItems(parsedNews);
        }
      } catch (err) {
        console.error('Error parsing marketing news:', err);
      }
    }
  };

  const mapCouponFromApi = (coupon: any): Coupon => {
    const expiryDate = coupon.expiry_date ? String(coupon.expiry_date).slice(0, 10) : '';
    const isExpired = Boolean(coupon.expiry_date) && new Date(coupon.expiry_date).getTime() < Date.now();
    const status: Coupon['status'] = !coupon.is_active
      ? 'Disabled'
      : isExpired
        ? 'Expired'
        : 'Active';

    return {
      id: String(coupon.id),
      code: coupon.code || '',
      discountType: coupon.type === 'fixed' ? 'fixed' : 'percentage',
      discountValue: Number(coupon.value || 0),
      minPurchase: Number(coupon.min_spend || 0),
      expiryDate,
      usageLimit: Math.max(Number(coupon.usage_count || 0), 100),
      usedCount: Number(coupon.usage_count || 0),
      status
    };
  };

  const mapCouponToApi = (coupon: Coupon) => ({
    code: coupon.code,
    type: coupon.discountType,
    value: coupon.discountValue,
    min_spend: coupon.minPurchase ?? 0,
    expiry_date: coupon.expiryDate ? `${coupon.expiryDate}T23:59:59Z` : null,
    usage_count: coupon.usedCount ?? 0,
    is_active: coupon.status !== 'Disabled'
  });

  useEffect(() => {
    const fetchMarketingContent = async () => {
      try {
        setMarketingError('');
        const rows = await readSettingsRows();
        parseMarketingRows(rows);
      } catch (err) {
        console.error('Error fetching marketing content:', err);
        setMarketingError('Unable to load slideshow and news content right now.');
      }
    };

    fetchMarketingContent();
  }, []);

  const persistSlides = async (nextSlides: Slide[], previousSlides: Slide[]) => {
    setSlides(nextSlides);
    setMarketingError('');

    try {
      await writeSetting(slidesSettingKey, nextSlides);
    } catch (err) {
      console.error('Error saving slides:', err);
      setSlides(previousSlides);
      setMarketingError(
        err instanceof Error && err.message === 'forbidden'
          ? 'Slideshow can only be changed by admin accounts.'
          : 'Unable to save slideshow changes right now.'
      );
    }
  };

  const persistNews = async (nextNewsItems: NewsItem[], previousNewsItems: NewsItem[]) => {
    setNewsItems(nextNewsItems);
    setMarketingError('');

    try {
      await writeSetting(newsSettingKey, nextNewsItems);
    } catch (err) {
      console.error('Error saving news items:', err);
      setNewsItems(previousNewsItems);
      setMarketingError(
        err instanceof Error && err.message === 'forbidden'
          ? 'News ticker can only be changed by admin accounts.'
          : 'Unable to save news ticker changes right now.'
      );
    }
  };

  const addSlide = async (slide: Omit<Slide, 'id'>) => {
    const previousSlides = slides;
    const nextSlides = [...slides, { ...slide, id: Date.now() + Math.floor(Math.random() * 1000) }];
    await persistSlides(nextSlides, previousSlides);
  };

  const updateSlide = async (updatedSlide: Slide) => {
    const previousSlides = slides;
    const nextSlides = slides.map(s => s.id === updatedSlide.id ? updatedSlide : s);
    await persistSlides(nextSlides, previousSlides);
  };

  const deleteSlide = async (id: number) => {
    const previousSlides = slides;
    const nextSlides = slides.filter(s => s.id !== id);
    await persistSlides(nextSlides, previousSlides);
  };

  const resetSlidesToDefaults = async () => {
    await persistSlides(defaultSlides, slides);
  };

  const replaceSlides = async (nextSlides: Slide[]) => {
    await persistSlides(nextSlides, slides);
  };

  const addNewsItem = async (item: Omit<NewsItem, 'id'>) => {
    const previousNewsItems = newsItems;
    const nextNewsItems = [...newsItems, { ...item, id: Date.now() + Math.floor(Math.random() * 1000) }];
    await persistNews(nextNewsItems, previousNewsItems);
  };

  const updateNewsItem = async (updatedItem: NewsItem) => {
    const previousNewsItems = newsItems;
    const nextNewsItems = newsItems.map(n => n.id === updatedItem.id ? updatedItem : n);
    await persistNews(nextNewsItems, previousNewsItems);
  };

  const deleteNewsItem = async (id: number) => {
    const previousNewsItems = newsItems;
    const nextNewsItems = newsItems.filter(n => n.id !== id);
    await persistNews(nextNewsItems, previousNewsItems);
  };

  const resetNewsToDefaults = async () => {
    await persistNews(defaultNewsItems, newsItems);
  };

  const replaceNewsItems = async (nextNewsItems: NewsItem[]) => {
    await persistNews(nextNewsItems, newsItems);
  };

  useEffect(() => {
    const fetchCoupons = async () => {
      try {
        setCouponsError('');
        const data = await fetchJsonWithCache<any>('/api/coupons', {
          headers: getAuthHeaders()
        }, COUPONS_CACHE_TTL_MS);
        const rows = Array.isArray(data) ? data : data?.results;
        if (Array.isArray(rows)) {
          setCoupons(rows.map(mapCouponFromApi));
        }
      } catch (err) {
        console.error('Error fetching coupons:', err);
        setCouponsError('Unable to load coupons right now.');
      }
    };

    fetchCoupons();
  }, []);

  const addCoupon = async (coupon: Coupon) => {
    try {
      setCouponsError('');
      const res = await fetch('/api/coupons', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify(mapCouponToApi(coupon))
      });

      if (res.status === 401 || res.status === 403) {
        setCouponsError('Coupons can only be changed by admin accounts.');
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to create coupon');
      }

      const savedCoupon = await res.json();
      clearApiCache('/api/coupons');
      clearMarketingAuditCache();
      setCoupons(prev => [...prev, mapCouponFromApi(savedCoupon)]);
    } catch (err) {
      console.error('Error adding coupon:', err);
      setCouponsError('Unable to save this coupon right now.');
    }
  };

  const updateCoupon = async (updatedCoupon: Coupon) => {
    try {
      setCouponsError('');
      const res = await fetch(`/api/coupons/${updatedCoupon.id}`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(mapCouponToApi(updatedCoupon))
      });

      if (res.status === 401 || res.status === 403) {
        setCouponsError('Coupons can only be changed by admin accounts.');
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to update coupon');
      }

      const savedCoupon = await res.json();
      clearApiCache('/api/coupons');
      clearMarketingAuditCache();
      setCoupons(prev => prev.map(c => c.id === updatedCoupon.id ? mapCouponFromApi(savedCoupon) : c));
    } catch (err) {
      console.error('Error updating coupon:', err);
      setCouponsError('Unable to save this coupon right now.');
    }
  };

  const deleteCoupon = async (id: string) => {
    try {
      setCouponsError('');
      const res = await fetch(`/api/coupons/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });

      if (res.status === 401 || res.status === 403) {
        setCouponsError('Coupons can only be changed by admin accounts.');
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to delete coupon');
      }

      clearApiCache('/api/coupons');
      clearMarketingAuditCache();
      setCoupons(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      console.error('Error deleting coupon:', err);
      setCouponsError('Unable to delete this coupon right now.');
    }
  };

  return (
    <MarketingContext.Provider value={{
      slides,
      newsItems,
      coupons,
      marketingError,
      couponsError,
      resetSlidesToDefaults,
      resetNewsToDefaults,
      replaceSlides,
      replaceNewsItems,
      addSlide,
      updateSlide,
      deleteSlide,
      addNewsItem,
      updateNewsItem,
      deleteNewsItem,
      addCoupon,
      updateCoupon,
      deleteCoupon
    }}>
      {children}
    </MarketingContext.Provider>
  );
};
