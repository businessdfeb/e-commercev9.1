import React from 'react';
import { ShieldCheck, Facebook, Twitter, Instagram, Mail, Phone, MapPin } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="bg-slate-900 text-slate-300 py-12 border-t border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Company Info */}
          <div className="col-span-1 md:col-span-1">
            <h3 className="text-white text-lg font-bold mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              ProStore
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-4">
              {t('footerDesc')}
            </p>
            <div className="flex gap-4">
              <a href="https://facebook.com/prostorelaos" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-indigo-400 transition-colors"><Facebook size={18} /></a>
              <a href="https://twitter.com/prostorelaos" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-sky-400 transition-colors"><Twitter size={18} /></a>
              <a href="https://instagram.com/prostorelaos" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-rose-400 transition-colors"><Instagram size={18} /></a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('quickLinks')}</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><a href="#" className="hover:text-emerald-400 transition-colors">{t('home')}</a></li>
              <li><a href="#" className="hover:text-emerald-400 transition-colors">{t('products')}</a></li>
              <li><a href="#" className="hover:text-emerald-400 transition-colors">{t('aboutUs')}</a></li>
              <li><a href="#" className="hover:text-emerald-400 transition-colors">{t('contact')}</a></li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('contactUs')}</h4>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-3">
                <MapPin size={16} className="mt-0.5 text-emerald-500" />
                <span>{t('location')}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone size={16} className="text-emerald-500" />
                <span>+856 20 5555 5555</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail size={16} className="text-emerald-500" />
                <span>support@prostore.la</span>
              </li>
            </ul>
          </div>

          {/* Security & Newsletter */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('security')}</h4>
            <div className="flex items-center gap-2 text-emerald-400 mb-4 bg-emerald-500/10 p-3 rounded-lg border border-emerald-500/20">
              <ShieldCheck size={24} />
              <div>
                <p className="font-medium text-sm">{t('sslSecured')}</p>
                <p className="text-xs text-emerald-500/80">{t('dataProtected')}</p>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              {t('encryptionDesc')}
            </p>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-slate-500 text-sm">
            {t('copyright')}
          </p>
          <div className="flex gap-6 text-sm text-slate-500">
            <a href="#" className="hover:text-slate-300 transition-colors">{t('privacyPolicy')}</a>
            <a href="#" className="hover:text-slate-300 transition-colors">{t('termsOfService')}</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
