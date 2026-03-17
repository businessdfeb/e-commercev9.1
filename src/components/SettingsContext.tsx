import React, { createContext, useContext, useState } from 'react';
import { Settings, DeliveryZone } from '../types';

interface SettingsContextType {
  settings: Settings;
  deliveryZones: DeliveryZone[];
  updateSettings: (newSettings: Partial<Settings>) => void;
  addDeliveryZone: (zone: DeliveryZone) => void;
  updateDeliveryZone: (zone: DeliveryZone) => void;
  deleteDeliveryZone: (id: string) => void;
}

const defaultSettings: Settings = {
  storeName: 'ProStore Vientiane',
  storeEmail: 'contact@prostore.la',
  storeAddress: '123 Commerce Ave, Digital District, Vientiane, Laos',
  currency: 'LAK',
  timezone: 'Asia/Vientiane',
  taxRate: 7,
  language: 'en',
  theme: 'light',
  enableGuestCheckout: true,
  requirePhoneVerification: false,
  pointsPerCurrency: 1,
  enableStripe: true,
  enablePayPal: false,
  enableCOD: true,
  flatRateShipping: 15000,
  freeShippingThreshold: 500000,
  orderConfirmationEmail: true,
  shippingUpdatesEmail: true,
  smsNotifications: false,
  require2FAForAdmins: true,
  sessionTimeout: 30,
  stockAlertThreshold: 10,
  opoHandle: '@prostore_laos',
  opoBio: 'Leading Premium Electronics & Lifestyle Shop in Vientiane, Laos. High-quality gadgets and expert service.',
  opoKeywords: ['Electronics Laos', 'Vientiane Gadgets', 'Premium Tech Laos'],
  facebookUrl: 'https://facebook.com/prostore.laos',
  instagramUrl: 'https://instagram.com/prostore.laos',
  tiktokUrl: 'https://tiktok.com/@prostore.laos',
  youtubeUrl: 'https://youtube.com/prostorelaos',
  linkedinUrl: 'https://linkedin.com/company/prostore-laos',
  aboutMeUrl: 'https://about.me/prostore.laos'
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([
    { id: '1', name: 'Vientiane Center', fee: 15000, minOrder: 100000, status: 'Active' },
    { id: '2', name: 'Outer Districts', fee: 35000, minOrder: 250000, status: 'Active' }
  ]);

  const updateSettings = (newSettings: Partial<Settings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const addDeliveryZone = (zone: DeliveryZone) => {
    setDeliveryZones(prev => [...prev, zone]);
  };

  const updateDeliveryZone = (updatedZone: DeliveryZone) => {
    setDeliveryZones(prev => prev.map(z => z.id === updatedZone.id ? updatedZone : z));
  };

  const deleteDeliveryZone = (id: string) => {
    setDeliveryZones(prev => prev.filter(z => z.id !== id));
  };

  return (
    <SettingsContext.Provider value={{ 
      settings, 
      deliveryZones,
      updateSettings,
      addDeliveryZone,
      updateDeliveryZone,
      deleteDeliveryZone
    }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
