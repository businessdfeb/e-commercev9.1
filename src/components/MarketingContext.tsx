import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

import { Coupon } from '../types';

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
  addSlide: (slide: Omit<Slide, 'id'>) => void;
  updateSlide: (slide: Slide) => void;
  deleteSlide: (id: number) => void;
  addNewsItem: (item: Omit<NewsItem, 'id'>) => void;
  updateNewsItem: (item: NewsItem) => void;
  deleteNewsItem: (id: number) => void;
  addCoupon: (coupon: Coupon) => void;
  updateCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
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
  const { t } = useLanguage();

  // Initial Mock Data for Slides
  const [slides, setSlides] = useState<Slide[]>([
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
  ]);

  // Initial Mock Data for News
  const [newsItems, setNewsItems] = useState<NewsItem[]>([
    { id: 1, content: "🔥 Summer Sale ลดสูงสุด 50%!", active: true },
    { id: 2, content: "🚚 ส่งฟรีเมื่อช้อปครบ 1,000 บาท", active: true },
    { id: 3, content: "🆕 คอลเลคชั่นใหม่เข้าแล้ว! ช้อปเลย", active: true }
  ]);

  // Initial Mock Data for Coupons
  const [coupons, setCoupons] = useState<Coupon[]>([
    { 
      id: '1', 
      code: 'WELCOME10', 
      discountType: 'percentage', 
      discountValue: 10, 
      minPurchase: 100, 
      expiryDate: '2024-12-31', 
      usageLimit: 100, 
      usedCount: 45, 
      status: 'Active' 
    },
    { 
      id: '2', 
      code: 'SALE50', 
      discountType: 'fixed', 
      discountValue: 50, 
      minPurchase: 500, 
      expiryDate: '2024-06-30', 
      usageLimit: 50, 
      usedCount: 50, 
      status: 'Expired' 
    }
  ]);

  // CRUD Operations for Slides
  const addSlide = (slide: Omit<Slide, 'id'>) => {
    setSlides(prev => [...prev, { ...slide, id: Date.now() + Math.floor(Math.random() * 1000) }]);
  };

  const updateSlide = (updatedSlide: Slide) => {
    setSlides(prev => prev.map(s => s.id === updatedSlide.id ? updatedSlide : s));
  };

  const deleteSlide = (id: number) => {
    setSlides(prev => prev.filter(s => s.id !== id));
  };

  // CRUD Operations for News
  const addNewsItem = (item: Omit<NewsItem, 'id'>) => {
    setNewsItems(prev => [...prev, { ...item, id: Date.now() + Math.floor(Math.random() * 1000) }]);
  };

  const updateNewsItem = (updatedItem: NewsItem) => {
    setNewsItems(prev => prev.map(n => n.id === updatedItem.id ? updatedItem : n));
  };

  const deleteNewsItem = (id: number) => {
    setNewsItems(prev => prev.filter(n => n.id !== id));
  };

  // CRUD Operations for Coupons
  const addCoupon = (coupon: Coupon) => {
    setCoupons(prev => [...prev, coupon]);
  };

  const updateCoupon = (updatedCoupon: Coupon) => {
    setCoupons(prev => prev.map(c => c.id === updatedCoupon.id ? updatedCoupon : c));
  };

  const deleteCoupon = (id: string) => {
    setCoupons(prev => prev.filter(c => c.id !== id));
  };

  return (
    <MarketingContext.Provider value={{
      slides,
      newsItems,
      coupons,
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
