const OFFLINE_CONFLICT_EVENT_NAME = 'offline-conflict-cache-invalidated';
const OFFLINE_CONFLICT_STORAGE_KEY = 'prostore_offline_conflict_cache_bust';
const OFFLINE_CONFLICT_CHANNEL_NAME = 'prostore-offline-conflicts';

let broadcastChannel: BroadcastChannel | null = null;

const getBroadcastChannel = () => {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(OFFLINE_CONFLICT_CHANNEL_NAME);
  }
  return broadcastChannel;
};

export const notifyOfflineConflictInvalidated = () => {
  if (typeof window === 'undefined') {
    return;
  }

  const payload = String(Date.now());
  window.dispatchEvent(new CustomEvent(OFFLINE_CONFLICT_EVENT_NAME, { detail: payload }));

  try {
    window.localStorage.setItem(OFFLINE_CONFLICT_STORAGE_KEY, payload);
  } catch {
    // Ignore storage write failures in restricted contexts.
  }

  try {
    getBroadcastChannel()?.postMessage(payload);
  } catch {
    // Ignore channel errors and rely on local event/storage fallback.
  }
};

export const subscribeOfflineConflictInvalidated = (handler: () => void) => {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const onWindowEvent = () => handler();
  const onStorage = (event: StorageEvent) => {
    if (event.key === OFFLINE_CONFLICT_STORAGE_KEY) {
      handler();
    }
  };
  const channel = getBroadcastChannel();
  const onMessage = () => handler();

  window.addEventListener(OFFLINE_CONFLICT_EVENT_NAME, onWindowEvent as EventListener);
  window.addEventListener('storage', onStorage);
  channel?.addEventListener('message', onMessage);

  return () => {
    window.removeEventListener(OFFLINE_CONFLICT_EVENT_NAME, onWindowEvent as EventListener);
    window.removeEventListener('storage', onStorage);
    channel?.removeEventListener('message', onMessage);
  };
};
