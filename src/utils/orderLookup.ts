type CachedOrderResponse = {
  data: any;
  expiresAt: number;
  promise?: Promise<any>;
};

const orderLookupCache = new Map<string, CachedOrderResponse>();

const buildOrderLookupKey = (orderId: string, authToken?: string | null, accessToken?: string | null) =>
  `${orderId}::${authToken || ''}::${accessToken || ''}`;

export const fetchTrackedOrder = async ({
  orderId,
  authToken,
  accessToken,
  ttlMs = 1200,
}: {
  orderId: string;
  authToken?: string | null;
  accessToken?: string | null;
  ttlMs?: number;
}) => {
  const key = buildOrderLookupKey(orderId, authToken, accessToken);
  const now = Date.now();
  const cached = orderLookupCache.get(key);

  if (cached?.promise && cached.expiresAt > now) {
    return cached.promise;
  }

  if (cached && 'data' in cached && cached.expiresAt > now) {
    return {
      ok: true,
      status: 200,
      data: cached.data,
    };
  }

  const query = accessToken ? `?access_token=${encodeURIComponent(accessToken)}` : '';
  const promise = fetch(`/api/orders/${orderId}${query}`, {
    headers: {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
  }).then(async (res) => {
    const payload = await res.json();
    if (res.ok) {
      orderLookupCache.set(key, {
        data: payload,
        expiresAt: Date.now() + ttlMs,
      });
    } else {
      orderLookupCache.delete(key);
    }

    return {
      ok: res.ok,
      status: res.status,
      data: payload,
    };
  }).catch((error) => {
    orderLookupCache.delete(key);
    throw error;
  });

  orderLookupCache.set(key, {
    data: null,
    expiresAt: now + ttlMs,
    promise,
  });

  return promise;
};

export const clearTrackedOrderCache = (orderId?: string) => {
  if (!orderId) {
    orderLookupCache.clear();
    return;
  }

  for (const key of orderLookupCache.keys()) {
    if (key.startsWith(`${orderId}::`)) {
      orderLookupCache.delete(key);
    }
  }
};
