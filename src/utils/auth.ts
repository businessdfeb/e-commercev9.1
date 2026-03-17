export type UserRole = 'customer' | 'staff' | 'admin';
export const ADMIN_ONLY_TABS = [
  'activity-log',
  'staff',
  'settings',
  'integrations',
  'infrastructure',
  'translations',
  'crm',
] as const;

export type AdminTabId = (typeof ADMIN_ONLY_TABS)[number];

export interface AuthUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  phone?: string;
  points?: number;
}

const AUTH_USER_STORAGE_KEY = 'prostore_user';

export const isAdmin = (user?: AuthUser | null) => user?.role === 'admin';

export const isStaff = (user?: AuthUser | null) => user?.role === 'staff';

export const canAccessAdminConsole = (user?: AuthUser | null) =>
  isAdmin(user) || isStaff(user);

export const isAdminOnlyTab = (tab?: string): tab is AdminTabId =>
  Boolean(tab) && ADMIN_ONLY_TABS.includes(tab as AdminTabId);

export const canAccessAdminTab = (user: AuthUser | null | undefined, tab?: string) => {
  if (!tab) {
    return false;
  }

  if (isAdminOnlyTab(tab)) {
    return isAdmin(user);
  }

  return canAccessAdminConsole(user);
};

export const persistAuthUser = (user?: AuthUser | null) => {
  if (!user) {
    localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    return;
  }

  localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
};

export const getStoredAuthUser = (): AuthUser | null => {
  const rawUser = localStorage.getItem(AUTH_USER_STORAGE_KEY);
  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser) as AuthUser;
  } catch {
    localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    return null;
  }
};

export const clearStoredAuthUser = () => {
  localStorage.removeItem(AUTH_USER_STORAGE_KEY);
};
