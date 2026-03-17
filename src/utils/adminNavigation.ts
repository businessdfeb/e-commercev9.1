export interface AdminNavigationContext {
  tab: string;
  subTab?: string;
  search?: string;
}

const STORAGE_KEY = 'prostore_admin_navigation_context';

export function setAdminNavigationContext(context: AdminNavigationContext) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(context));
}

export function consumeAdminNavigationContext(expectedTab?: string): AdminNavigationContext | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as AdminNavigationContext;
    if (expectedTab && parsed.tab !== expectedTab) {
      return null;
    }
    sessionStorage.removeItem(STORAGE_KEY);
    return parsed;
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}
