import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { Language } from '../i18n/translations';
import { Globe } from 'lucide-react';

const languages: { code: Language; name: string }[] = [
  { code: 'en', name: 'English' },
  { code: 'lo', name: 'ລາວ' },
  { code: 'ja', name: '日本語' },
  { code: 'zh', name: '中文' },
  { code: 'th', name: 'ไทย' },
  { code: 'vi', name: 'Tiếng Việt' },
];

export default function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  return (
    <div className="relative group">
      <button className="flex items-center gap-2 px-3 py-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 transition-all">
        <Globe className="w-3.5 h-3.5" />
        <span className="uppercase text-xs font-semibold">{language}</span>
      </button>
      <div className="absolute right-0 mt-1 w-32 bg-slate-800 border border-slate-700 rounded shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
        {languages.map((lang) => (
          <button
            key={lang.code}
            onClick={() => setLanguage(lang.code)}
            className={`block w-full text-left px-4 py-2 text-sm transition-colors ${
              language === lang.code
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
            }`}
          >
            {lang.name}
          </button>
        ))}
      </div>
    </div>
  );
}
