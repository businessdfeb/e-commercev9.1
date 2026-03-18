import { clearApiCache, fetchJsonWithCache } from './apiCache';

type MeResponse = {
  user?: any;
};

export const getCurrentUserProfile = async (): Promise<any | null> => {
  const token = localStorage.getItem('prostore_token');
  if (!token) {
    return null;
  }

  const payload = await fetchJsonWithCache<MeResponse>(
    '/api/me',
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    3000,
  );

  return payload?.user || null;
};

export const invalidateCurrentUserProfile = () => {
  clearApiCache('/api/me');
};
