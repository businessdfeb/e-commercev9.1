import { en } from './locales/en';
import { lo } from './locales/lo';
import { ja } from './locales/ja';
import { zh } from './locales/zh';
import { th } from './locales/th';
import { vi } from './locales/vi';

export type Language = 'en' | 'lo' | 'ja' | 'zh' | 'th' | 'vi';

export const translations = {
  en,
  lo,
  ja,
  zh,
  th,
  vi
};

export type TranslationKey = keyof typeof translations['en'];
