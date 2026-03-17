const ORDER_ACCESS_STORAGE_KEY = 'prostore_order_access_tokens';

type OrderAccessMap = Record<string, string>;

const readOrderAccessMap = (): OrderAccessMap => {
  const raw = localStorage.getItem(ORDER_ACCESS_STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as OrderAccessMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    localStorage.removeItem(ORDER_ACCESS_STORAGE_KEY);
    return {};
  }
};

const writeOrderAccessMap = (value: OrderAccessMap) => {
  localStorage.setItem(ORDER_ACCESS_STORAGE_KEY, JSON.stringify(value));
};

export const storeOrderAccessToken = (orderId: string, token?: string | null) => {
  if (!orderId || !token) return;
  const current = readOrderAccessMap();
  current[orderId] = token;
  writeOrderAccessMap(current);
};

export const getOrderAccessToken = (orderId: string) => {
  if (!orderId) return null;
  const current = readOrderAccessMap();
  return current[orderId] || null;
};
