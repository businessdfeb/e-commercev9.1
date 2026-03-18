import React, { createContext, useContext, useEffect, useState } from 'react';
import { Settings, DeliveryZone } from '../types';
import { clearApiCache, fetchJsonWithCache } from '../utils/apiCache';

const SETTINGS_CACHE_TTL_MS = 10_000;
const DELIVERY_ZONES_CACHE_TTL_MS = 10_000;

interface SettingsContextType {
  settings: Settings;
  deliveryZones: DeliveryZone[];
  settingsError: string;
  deliveryZonesError: string;
  updateSettings: (newSettings: Partial<Settings>) => Promise<void>;
  resetSettingsToDefaults: () => Promise<void>;
  addDeliveryZone: (zone: DeliveryZone) => Promise<void>;
  updateDeliveryZone: (zone: DeliveryZone) => Promise<void>;
  deleteDeliveryZone: (id: string) => Promise<void>;
}

export const defaultSettings: Settings = {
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
  const [settingsError, setSettingsError] = useState('');
  const [deliveryZonesError, setDeliveryZonesError] = useState('');
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);

  const getAuthHeaders = (includeJson = false) => {
    const token = localStorage.getItem('prostore_token');
    return {
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };

  const clearSettingsAuditCache = () => {
    clearApiCache('/api/audit-logs');
  };

  const mapDeliveryZoneFromApi = (zone: any): DeliveryZone => ({
    id: String(zone.id),
    name: zone.name || zone.region || '',
    fee: Number(zone.base_fee || 0),
    minOrder: Number(zone.min_order || 0),
    status: zone.is_active ? 'Active' : 'Inactive'
  });

  const mapDeliveryZoneToApi = (zone: DeliveryZone) => ({
    name: zone.name,
    region: zone.name,
    base_fee: zone.fee ?? 0,
    min_order: zone.minOrder ?? 0,
    is_active: zone.status !== 'Inactive'
  });

  const normalizeSettingsRows = (payload: unknown) => {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (
      payload
      && typeof payload === 'object'
      && 'results' in payload
      && Array.isArray((payload as { results?: unknown }).results)
    ) {
      return (payload as { results: any[] }).results;
    }

    return [];
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setSettingsError('');
        const token = localStorage.getItem('prostore_token');
        const payload = await fetchJsonWithCache<any>('/api/settings', {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        }, SETTINGS_CACHE_TTL_MS);
        const rows = normalizeSettingsRows(payload);
        if (!rows.length) return;

        const nextSettings: Settings = { ...defaultSettings };
        for (const row of rows) {
          if (!row?.key) continue;
          const typedKey = row.key as keyof Settings;
          try {
            (nextSettings as unknown as Record<string, unknown>)[typedKey] = JSON.parse(row.value);
          } catch {
            (nextSettings as unknown as Record<string, unknown>)[typedKey] = row.value;
          }
        }
        setSettings(nextSettings);
      } catch (err) {
        console.error('Error fetching settings:', err);
        setSettingsError('Unable to load saved settings right now.');
      }
    };

    fetchSettings();
  }, []);

  useEffect(() => {
    const fetchDeliveryZones = async () => {
      try {
        setDeliveryZonesError('');
        const payload = await fetchJsonWithCache<any>('/api/delivery-zones', {
          headers: getAuthHeaders()
        }, DELIVERY_ZONES_CACHE_TTL_MS);
        const rows = Array.isArray(payload) ? payload : payload?.results;
        if (Array.isArray(rows)) {
          setDeliveryZones(rows.map(mapDeliveryZoneFromApi));
        }
      } catch (err) {
        console.error('Error fetching delivery zones:', err);
        setDeliveryZonesError('Unable to load delivery zones right now.');
      }
    };

    fetchDeliveryZones();
  }, []);

  const updateSettings = async (newSettings: Partial<Settings>) => {
    const previousSettings = settings;
    const nextSettings = { ...settings, ...newSettings };
    setSettings(nextSettings);
    setSettingsError('');

    try {
      const token = localStorage.getItem('prostore_token');
      clearApiCache('/api/settings');
      for (const [key, value] of Object.entries(newSettings)) {
        const payload = { value: JSON.stringify(value) };
        const updateRes = await fetch(`/api/settings/${key}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        });

        if (updateRes.ok) {
          continue;
        }

        if (updateRes.status === 404) {
          const createRes = await fetch('/api/settings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ key, ...payload })
          });
          if (createRes.ok) {
            continue;
          }
        }

        if (updateRes.status === 401 || updateRes.status === 403) {
          setSettings(previousSettings);
          setSettingsError('Settings can only be changed by admin accounts.');
          return;
        }

        throw new Error(`Failed to save setting ${key}`);
      }
      clearSettingsAuditCache();
    } catch (err) {
      console.error('Error updating settings:', err);
      setSettings(previousSettings);
      setSettingsError('Unable to save settings right now.');
    }
  };

  const addDeliveryZone = async (zone: DeliveryZone) => {
    try {
      setDeliveryZonesError('');
      const res = await fetch('/api/delivery-zones', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify(mapDeliveryZoneToApi(zone))
      });

      if (res.status === 401 || res.status === 403) {
        setDeliveryZonesError('Delivery zones can only be changed by admin accounts.');
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to create delivery zone');
      }

      const savedZone = await res.json();
      clearApiCache('/api/delivery-zones');
      clearSettingsAuditCache();
      setDeliveryZones(prev => [...prev, mapDeliveryZoneFromApi(savedZone)]);
    } catch (err) {
      console.error('Error adding delivery zone:', err);
      setDeliveryZonesError('Unable to save this delivery zone right now.');
    }
  };

  const updateDeliveryZone = async (updatedZone: DeliveryZone) => {
    try {
      setDeliveryZonesError('');
      const res = await fetch(`/api/delivery-zones/${updatedZone.id}`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(mapDeliveryZoneToApi(updatedZone))
      });

      if (res.status === 401 || res.status === 403) {
        setDeliveryZonesError('Delivery zones can only be changed by admin accounts.');
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to update delivery zone');
      }

      const savedZone = await res.json();
      clearApiCache('/api/delivery-zones');
      clearSettingsAuditCache();
      setDeliveryZones(prev => prev.map(z => z.id === updatedZone.id ? mapDeliveryZoneFromApi(savedZone) : z));
    } catch (err) {
      console.error('Error updating delivery zone:', err);
      setDeliveryZonesError('Unable to save this delivery zone right now.');
    }
  };

  const deleteDeliveryZone = async (id: string) => {
    try {
      setDeliveryZonesError('');
      const res = await fetch(`/api/delivery-zones/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });

      if (res.status === 401 || res.status === 403) {
        setDeliveryZonesError('Delivery zones can only be changed by admin accounts.');
        return;
      }

      if (!res.ok) {
        throw new Error('Failed to delete delivery zone');
      }

      clearApiCache('/api/delivery-zones');
      clearSettingsAuditCache();
      setDeliveryZones(prev => prev.filter(z => z.id !== id));
    } catch (err) {
      console.error('Error deleting delivery zone:', err);
      setDeliveryZonesError('Unable to delete this delivery zone right now.');
    }
  };

  const resetSettingsToDefaults = async () => {
    await updateSettings(defaultSettings);
  };

  return (
    <SettingsContext.Provider value={{ 
      settings, 
      deliveryZones,
      settingsError,
      deliveryZonesError,
      updateSettings,
      resetSettingsToDefaults,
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
