import React, { useState, useEffect } from 'react';
import { useProducts } from '../ProductContext';

export function FlashSaleTimer() {
  const { flashSales } = useProducts();
  const [timeLeft, setTimeLeft] = useState({ h: 0, m: 0, s: 0 });
  const [activeSale, setActiveSale] = useState<any>(null);

  useEffect(() => {
    if (flashSales.length > 0) {
      // Find the sale ending soonest but still active
      const validSales = flashSales.filter((s: any) => new Date(s.end_time) > new Date());
      if (validSales.length > 0) {
        setActiveSale(validSales[0]);
      }
    }
  }, [flashSales]);

  useEffect(() => {
    if (!activeSale) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const end = new Date(activeSale.end_time).getTime();
      const diff = end - now;

      if (diff <= 0) {
        clearInterval(timer);
        setTimeLeft({ h: 0, m: 0, s: 0 });
      } else {
        const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft({ h, m, s });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [activeSale]);

  if (!activeSale) return null;

  return (
    <div className="flex gap-3 relative z-10">
      <TimerBlock value={timeLeft.h} label="Hrs" />
      <div className="text-white font-bold text-2xl mt-1">:</div>
      <TimerBlock value={timeLeft.m} label="Min" />
      <div className="text-white font-bold text-2xl mt-1">:</div>
      <TimerBlock value={timeLeft.s} label="Sec" />
    </div>
  );
}

function TimerBlock({ value, label }: { value: number, label: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="bg-white/20 backdrop-blur-md w-12 h-12 rounded-lg flex items-center justify-center text-white font-black text-xl border border-white/30 shadow-inner">
        {value.toString().padStart(2, '0')}
      </div>
      <span className="text-[10px] font-bold text-rose-100 uppercase mt-1 tracking-wider">{label}</span>
    </div>
  );
}
