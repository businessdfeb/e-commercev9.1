import React from 'react';
import { motion } from 'framer-motion';
import { Megaphone } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useMarketing } from './MarketingContext';

export default function NewsTicker() {
  const { t } = useLanguage();
  const { newsItems } = useMarketing();

  const activeNews = newsItems.filter(item => item.active).map(item => item.content);

  if (activeNews.length === 0) return null;

  // Duplicate items to ensure smooth infinite loop
  const duplicatedItems = [...activeNews, ...activeNews, ...activeNews];

  return (
    <div className="bg-indigo-900 text-white py-2 overflow-hidden relative z-30 border-b border-indigo-800">
      <div className="max-w-7xl mx-auto flex items-center">
        <div className="bg-indigo-800 px-4 py-1 rounded-r-full absolute left-0 z-10 shadow-md flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-yellow-400 animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-wider">{t('news')}</span>
        </div>
        
        <div className="flex overflow-hidden w-full mask-gradient-x">
          <motion.div
            className="flex whitespace-nowrap gap-16 pl-32"
            animate={{ x: [0, -1000] }}
            transition={{
              x: {
                repeat: Infinity,
                repeatType: "loop",
                duration: 20,
                ease: "linear",
              },
            }}
          >
            {duplicatedItems.map((item, index) => (
              <span key={index} className="text-sm font-medium flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full"></span>
                {item}
              </span>
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
