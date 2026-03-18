type CacheEntry = {
  expiresAt: number;
  promise?: Promise<any>;
  value?: any;
};

const responseCache = new Map<string, CacheEntry>();
const AUTH_INSENSITIVE_CACHE_PREFIXES = [
  '/api/products',
  '/api/categories',
  '/api/flash-sales',
  '/api/settings',
  '/api/delivery-zones',
  '/api/knowledge-base',
  '/api/coupons',
];

const shouldIgnoreAuthForUrl = (url: string) =>
  AUTH_INSENSITIVE_CACHE_PREFIXES.some((prefix) => url.startsWith(prefix));

const buildCacheKey = (url: string, init?: RequestInit) => {
  const method = (init?.method || 'GET').toUpperCase();
  const headers = new Headers(init?.headers || {});
  const authHeader = shouldIgnoreAuthForUrl(url) ? '' : (headers.get('Authorization') || '');
  return `${method}:${url}:${authHeader}`;
};

export const fetchJsonWithCache = async <T>(
  url: string,
  init?: RequestInit,
  ttlMs = 1500,
): Promise<T> => {
  const method = (init?.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    const res = await fetch(url, init);
    return res.json() as Promise<T>;
  }

  const key = buildCacheKey(url, init);
  const now = Date.now();
  const existing = responseCache.get(key);

  if (existing?.promise && existing.expiresAt > now) {
    return existing.promise;
  }

  if (existing && 'value' in existing && existing.expiresAt > now) {
    return existing.value as T;
  }

  const promise = fetch(url, init).then(async (res) => {
    const data = await res.json();
    responseCache.set(key, {
      expiresAt: Date.now() + ttlMs,
      value: data,
    });
    return data as T;
  }).catch((error) => {
    responseCache.delete(key);
    throw error;
  });

  responseCache.set(key, {
    expiresAt: now + ttlMs,
    promise,
  });

  return promise;
};

export const clearApiCache = (url?: string) => {
  if (!url) {
    responseCache.clear();
    return;
  }

  for (const key of responseCache.keys()) {
    if (key.includes(`:${url}:`)) {
      responseCache.delete(key);
    }
  }
};
