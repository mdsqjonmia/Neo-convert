import React, { useState, useEffect } from 'react';
import { Smartphone, Monitor, Wifi, Battery, Signal, ArrowRightLeft } from 'lucide-react';

interface MobileFrameProps {
  children: React.ReactNode;
  isDarkMode: boolean;
}

export default function MobileFrame({ children, isDarkMode }: MobileFrameProps) {
  const [isMobileMode, setIsMobileMode] = useState(true);
  const [time, setTime] = useState('');

  // Update clock in the simulated status bar
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12; // key 0 as 12
      setTime(`${hours}:${minutes} ${ampm}`);
    };
    updateClock();
    const interval = setInterval(updateClock, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#050505] text-[#E0E0E0] p-4 transition-colors duration-300">
      
      {/* View Mode Toggle Switcher */}
      <div className="mb-4 flex gap-2 z-10 font-sans">
        <button
          onClick={() => setIsMobileMode(true)}
          className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition ${
            isMobileMode
              ? 'bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20 font-bold'
              : 'bg-[#121212] hover:bg-[#1a1a1a] text-[#E0E0E0]/80 border border-white/10'
          }`}
          id="btn-mode-mobile"
        >
          <Smartphone size={14} />
          মোবাইল ভিউ (Mobile App)
        </button>
        <button
          onClick={() => setIsMobileMode(false)}
          className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition ${
            !isMobileMode
              ? 'bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20 font-bold'
              : 'bg-[#121212] hover:bg-[#1a1a1a] text-[#E0E0E0]/80 border border-white/10'
          }`}
          id="btn-mode-desktop"
        >
          <Monitor size={14} />
          ডেস্কটপ রেসপন্সিভ
        </button>
      </div>

      {isMobileMode ? (
        /* Modern Smartphone Bezel Chassis */
        <div 
          className="relative w-full max-w-[410px] h-[840px] bg-[#0c0c0c] rounded-[50px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] border-[12px] border-[#161616] overflow-hidden flex flex-col ring-8 ring-[#D4AF37]/10"
          id="mobile-phone-wrapper"
        >
          {/* Punch Hole Notch / Speaker Bezel */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-[#161616] rounded-b-2xl z-50 flex items-center justify-center">
            <div className="w-12 h-1 bg-slate-800 rounded-full mb-1"></div>
            <div className="w-2.5 h-2.5 bg-slate-800/80 rounded-full absolute right-6 top-1.5 border border-slate-900"></div>
          </div>

          {/* Smartphone simulated Status Bar */}
          <div className="h-10 bg-[#050505] flex items-center justify-between px-7 pt-2.5 text-xs font-sans font-semibold select-none text-[#E0E0E0] z-40 transition-colors duration-300 border-b border-white/5">
            <span>{time}</span>
            <div className="flex items-center gap-1.5">
              <Signal size={13} className="text-[#D4AF37]" />
              <Wifi size={13} className="text-[#D4AF37]" />
              <div className="flex items-center gap-0.5">
                <span className="text-[10px] opacity-80">98%</span>
                <Battery size={14} className="text-[#D4AF37]" />
              </div>
            </div>
          </div>

          {/* Actual Application Content */}
          <div className="flex-1 overflow-hidden relative flex flex-col bg-[#050505]">
            {children}
          </div>

          {/* Home Button Indicator Pill Bar */}
          <div className="h-6 bg-[#050505] flex items-center justify-center pb-2 z-40 transition-colors duration-300">
            <div className="w-28 h-1 bg-[#D4AF37]/30 rounded-full"></div>
          </div>
        </div>
      ) : (
        /* Responsive Desktop Dashboard Container */
        <div 
          className="w-full max-w-5xl h-[800px] bg-[#0c0c0c] rounded-2xl shadow-2xl border border-white/10 overflow-hidden flex flex-col"
          id="desktop-dashboard-wrapper"
        >
          {/* Top Bar for Desktop Window Mode */}
          <div className="h-12 bg-[#050505] border-b border-white/10 flex items-center justify-between px-6 select-none transition-colors duration-300 font-sans">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-red-500/80 rounded-full"></div>
              <div className="w-3 h-3 bg-[#D4AF37]/80 rounded-full"></div>
              <div className="w-3 h-3 bg-emerald-500/80 rounded-full"></div>
              <span className="ml-2 text-xs font-medium text-[#E0E0E0]/60 serif italic tracking-wide">PicToPDF Converter Pro</span>
            </div>
            <div className="text-xs font-semibold text-[#E0E0E0]/60 flex items-center gap-2">
              <span className="px-2 py-0.5 bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 rounded text-[10px]">ENGINE LIVE</span>
              <span>{time}</span>
            </div>
          </div>
          
          <div className="flex-1 overflow-hidden relative flex flex-col bg-[#050505]">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
