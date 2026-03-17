import React from 'react';
import { 
  Fingerprint, Search, Share2, Brain, Network, 
  CheckCircle2, ArrowRight, Globe, Linkedin, 
  Facebook, Instagram, Youtube, Twitter
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '../i18n/LanguageContext';

export default function OPOFramework() {
  const { t } = useLanguage();

  const pillars = [
    {
      id: 'pillar1',
      title: t('pillar1'),
      desc: t('pillar1Desc'),
      icon: Fingerprint,
      color: 'bg-indigo-500',
      details: [
        'Handle/Username @YourName',
        'Visual Branding (Profile, Colors)',
        'Bio/Description with Keywords'
      ]
    },
    {
      id: 'pillar2',
      title: t('pillar2'),
      desc: t('pillar2Desc'),
      icon: Search,
      color: 'bg-emerald-500',
      details: [
        'E-E-A-T Principle',
        'Google Business Profile',
        'Backlinks & Authority',
        'LinkedIn & About.me'
      ]
    },
    {
      id: 'pillar3',
      title: t('pillar3'),
      desc: t('pillar3Desc'),
      icon: Share2,
      color: 'bg-rose-500',
      details: [
        'Keyword-Rich Captions',
        'Alt Text for Images',
        'Engagement Signals'
      ]
    },
    {
      id: 'pillar4',
      title: t('pillar4'),
      desc: t('pillar4Desc'),
      icon: Brain,
      color: 'bg-amber-500',
      details: [
        'Knowledge Base Inclusion',
        'Structured Data (Schema)',
        'Niche Authority'
      ]
    }
  ];

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-8 md:p-12 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/4 w-96 h-96 bg-indigo-500/20 blur-[100px] rounded-full"></div>
        <div className="relative z-10 max-w-3xl">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-widest mb-6"
          >
            <Network className="w-3.5 h-3.5" />
            Digital Identity Strategy
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-5xl font-extrabold mb-6 tracking-tight"
          >
            {t('opoStrategy')}
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg text-slate-400 leading-relaxed"
          >
            {t('opoDesc')}
          </motion.p>
        </div>
      </div>

      {/* Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((pillar, index) => (
          <motion.div
            key={pillar.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition-all group"
          >
            <div className={`w-14 h-14 ${pillar.color} rounded-2xl flex items-center justify-center text-white mb-6 shadow-lg group-hover:scale-110 transition-transform`}>
              <pillar.icon className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-3">{pillar.title}</h3>
            <p className="text-slate-500 text-sm mb-6 leading-relaxed">{pillar.desc}</p>
            
            <ul className="space-y-3">
              {pillar.details.map((detail, i) => (
                <li key={i} className="flex items-center gap-3 text-sm text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  {detail}
                </li>
              ))}
            </ul>
          </motion.div>
        ))}
      </div>

      {/* Ecosystem Section */}
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-br from-slate-50 to-white p-8 md:p-12 rounded-3xl border border-slate-200 shadow-sm"
      >
        <div className="flex flex-col md:flex-row gap-12 items-center">
          <div className="flex-1 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-widest">
              <Network className="w-3.5 h-3.5" />
              {t('ecosystem')}
            </div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              {t('ecosystem')}
            </h2>
            <p className="text-slate-600 leading-relaxed">
              {t('ecosystemDesc')}
            </p>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
                <h4 className="font-bold text-slate-900 mb-1">Central Hub</h4>
                <p className="text-xs text-slate-500">Linktree or Personal Website</p>
              </div>
              <div className="p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
                <h4 className="font-bold text-slate-900 mb-1">Cross-Promotion</h4>
                <p className="text-xs text-slate-500">Omnichannel Digital Footprint</p>
              </div>
            </div>
          </div>

          <div className="w-full md:w-1/3 flex flex-wrap justify-center gap-4">
            {[Facebook, Instagram, Youtube, Twitter, Linkedin, Globe].map((Icon, i) => (
              <div key={i} className="w-16 h-16 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:border-indigo-200 transition-all">
                <Icon className="w-8 h-8" />
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Action Bar */}
      <div className="flex justify-center pt-8">
        <button className="bg-indigo-600 text-white px-8 py-4 rounded-full font-bold shadow-xl hover:bg-indigo-700 hover:scale-105 transition-all flex items-center gap-3">
          Start Your OPO Journey <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
