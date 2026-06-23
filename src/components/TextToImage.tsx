import React, { useState, useEffect, useRef } from 'react';
import { 
  Type, 
  Palette, 
  Download, 
  Sparkles, 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  RefreshCw, 
  Grid,
  FileDown
} from 'lucide-react';
import { TextTemplate, ProcessedResult } from '../types';
import { renderTextToImage } from '../utils/converter';
import { translations } from '../utils/translations';

interface TextToImageProps {
  addHistoryLog: (result: ProcessedResult) => void;
  isDarkMode: boolean;
  autoBackupEnabled: boolean;
  username: string;
  onBackupSuccess?: (item: any) => void;
  lang?: 'en' | 'bn';
}

const PRESET_GRADIENTS = [
  { name: 'Sunset Glow', from: '#f59e0b', to: '#e11d48', direction: 'to-r' as const },
  { name: 'Ocean Mist', from: '#06b6d4', to: '#3b82f6', direction: 'to-r' as const },
  { name: 'Aurora', from: '#10b981', to: '#8b5cf6', direction: 'to-tr' as const },
  { name: 'Cosmic Slate', from: '#1e293b', to: '#0f172a', direction: 'to-b' as const },
  { name: 'Royal Velvet', from: '#7c3aed', to: '#db2777', direction: 'to-br' as const },
  { name: 'Bubblegum', from: '#ff007f', to: '#7f00ff', direction: 'to-r' as const }
];

const PRESET_SOLID_COLORS = [
  { name: 'Matte Charcoal', color: '#1e293b' },
  { name: 'Clean White', color: '#ffffff' },
  { name: 'Warm Amber', color: '#f59e0b' },
  { name: 'Crimson Red', color: '#dc2626' },
  { name: 'Deep Indigo', color: '#4f46e5' },
  { name: 'Emerald Forest', color: '#059669' }
];

export default function TextToImage({ 
  addHistoryLog, 
  isDarkMode,
  autoBackupEnabled,
  username,
  onBackupSuccess,
  lang = 'en'
}: TextToImageProps) {
  const t = translations[lang];

  const [template, setTemplate] = useState<TextTemplate>({
    text: lang === 'en' ? '“The light of knowledge never fades, it only spreads.”\n\n- PicToPDF Converter' : '“জ্ঞানের আলো কখনো নিভে যায় না, এটি কেবল ছড়াতে থাকে।”\n\n- PicToPDF Converter',
    textColor: '#ffffff',
    bgColor: '#1e293b',
    fontSize: 24,
    fontFamily: 'Space Grotesk',
    textAlign: 'center',
    padding: 24,
    borderRadius: 16,
    shadow: true,
    gradient: PRESET_GRADIENTS[0] // start with gradient preset
  });

  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<'PNG' | 'JPG' | 'WEBP'>('PNG');

  // Generate preview image on template changes
  useEffect(() => {
    let active = true;
    const generate = async () => {
      const dataUrl = await renderTextToImage(template);
      if (active) {
        setImagePreviewUrl(dataUrl);
      }
    };
    generate();
    return () => { active = false; };
  }, [template]);

  const selectGradient = (grad: typeof PRESET_GRADIENTS[0] | undefined) => {
    setTemplate(prev => ({
      ...prev,
      gradient: grad,
      bgColor: grad ? '' : '#1e293b', // clear solid color if gradient chosen
      textColor: grad && grad.name === 'Clean White' ? '#1e293b' : '#ffffff' // flip color for white presets
    }));
  };

  const selectSolidColor = (color: string) => {
    setTemplate(prev => ({
      ...prev,
      gradient: undefined,
      bgColor: color,
      textColor: color === '#ffffff' ? '#1e293b' : '#ffffff'
    }));
  };

  const handleDownloadImage = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    
    // Tiny processing delay to give cool feel
    setTimeout(async () => {
      try {
        const dataUrl = await renderTextToImage(template);
        if (!dataUrl) throw new Error('Render canvas empty');

        const formatExt = exportFormat.toLowerCase();
        const baseName = `TextToImage_${Date.now().toString().substring(8)}`;
        const targetName = `${baseName}.${formatExt}`;

        // Create virtual download anchor
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = targetName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // Calculate size approximately
        const approxSize = Math.round((dataUrl.length - 22) * 3 / 4);

        const resultItem: ProcessedResult = {
          id: Math.random().toString(36).substring(2, 9),
          originalName: 'Text Entry',
          originalSize: template.text.length,
          newName: targetName,
          newSize: approxSize,
          format: exportFormat === 'PNG' ? 'PNG' : exportFormat === 'JPG' ? 'JPG' : 'WEBP',
          dataUrl: dataUrl,
          timestamp: new Date().toLocaleTimeString(),
          status: 'success'
        };

        addHistoryLog(resultItem);

        // Auto backup upload if active
        if (autoBackupEnabled && username && onBackupSuccess) {
          try {
            const backupItem = {
              id: resultItem.id,
              fileName: resultItem.newName,
              fileSize: resultItem.newSize,
              format: resultItem.format,
              timestamp: new Date().toLocaleString('bn-BD'),
              dataUrl: resultItem.dataUrl
            };
            await fetch('/api/backup/save', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username, backupItem })
            });
            onBackupSuccess(backupItem);
          } catch (e) {
            console.error("Auto backup text image failed", e);
          }
        }

        setIsGenerating(false);
      } catch (err: any) {
        console.error("Failed to export image", err);
        setIsGenerating(false);
        setErrorMessage(lang === 'en' ? 'An error occurred during image export: ' + err.message : 'ছবিটি সেভ করার সময় সমস্যা হয়েছে: ' + err.message);
      }
    }, 600);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4 text-slate-100" id="text-image-container">
      
      {/* Intro instructions */}
      <div className="bg-[#0c0c0c] p-4 rounded-2xl border border-white/5" id="text-image-intro">
        <h2 className="serif text-lg font-light text-[#D4AF37]">{t.textImgHeader}</h2>
        <p className="text-xs text-[#E0E0E0]/60 mt-1 leading-relaxed">
          {t.textImgSub}
        </p>
      </div>

      {/* Visual Canvas Card Display Mockup */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-[#E0E0E0]/60 block px-1 uppercase tracking-widest">
          {lang === 'en' ? 'Live Preview Image' : 'লাইভ ইমেজ প্রিভিউ (Live Preview Image)'}
        </label>
        {imagePreviewUrl ? (
          <div className="relative border border-white/10 rounded-3xl overflow-hidden shadow-lg bg-[#0c0c0c] group">
            <img 
              src={imagePreviewUrl} 
              alt="Text Canvas Preview" 
              className="w-full object-contain aspect-video"
            />
            <div className="absolute top-2.5 right-2.5 bg-[#D4AF37] text-black text-[9px] px-2.5 py-0.5 rounded-full font-bold shadow-md">
              HD 16:9
            </div>
          </div>
        ) : (
          <div className="aspect-video w-full rounded-3xl bg-[#0c0c0c] animate-pulse border border-white/10 flex items-center justify-center">
            <span className="text-xs text-[#E0E0E0]/40">{lang === 'en' ? 'Rendering preview...' : 'রেন্ডারিং প্রিভিউ...'}</span>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-2xl text-xs text-rose-400 font-semibold" id="image-error-banner">
          {errorMessage}
        </div>
      )}

      {/* Editor inputs */}
      <div className="bg-[#0c0c0c] rounded-3xl p-4 border border-white/10 flex flex-col gap-3">
        
        {/* Input Text Box */}
        <div>
          <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
            {lang === 'en' ? 'Enter your quote, status, or text' : 'আপনার বাণী, স্ট্যাটাস বা পোস্ট লিখুন'}
          </label>
          <textarea
            placeholder={lang === 'en' ? 'Type your quote or message here...' : 'আপনার বাণী বা যেকোনো টেক্সট এখানে লিখুন...'}
            rows={3}
            value={template.text}
            onChange={(e) => setTemplate(prev => ({ ...prev, text: e.target.value }))}
            className="w-full py-2.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none resize-none text-[#E0E0E0] placeholder-white/20 h-24"
            id="image-text-content"
          ></textarea>
        </div>

        {/* Alignment & Fonts */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
              {lang === 'en' ? 'Font Family' : 'ফন্ট স্টাইল'}
            </label>
            <select
              value={template.fontFamily}
              onChange={(e: any) => setTemplate(prev => ({ ...prev, fontFamily: e.target.value }))}
              className="w-full py-2.5 px-2 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0] [&>option]:bg-[#0c0c0c] [&>option]:text-[#E0E0E0]"
              id="img-text-font"
            >
              <option value="Space Grotesk">Space Grotesk</option>
              <option value="Inter">Inter (Clean)</option>
              <option value="JetBrains Mono">JetBrains Mono</option>
              <option value="Georgia">Georgia (Serif)</option>
              <option value="Arial">Arial (Standard)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
              {lang === 'en' ? 'Text Alignment' : 'টেক্সট অ্যালাইনমেন্ট'}
            </label>
            <div className="grid grid-cols-3 gap-1 bg-white/5 border border-white/10 rounded-xl p-1" id="img-align-selectors">
              {(['left', 'center', 'right'] as const).map(align => (
                <button
                  key={align}
                  type="button"
                  onClick={() => setTemplate(prev => ({ ...prev, textAlign: align }))}
                  className={`py-1 rounded-lg text-xs flex items-center justify-center transition ${
                    template.textAlign === align
                      ? 'bg-[#D4AF37] text-black font-bold shadow-sm'
                      : 'text-[#E0E0E0]/60 hover:text-[#E0E0E0]'
                  }`}
                >
                  {align === 'left' && <AlignLeft size={14} />}
                  {align === 'center' && <AlignCenter size={14} />}
                  {align === 'right' && <AlignRight size={14} />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Font size customizer */}
        <div>
          <div className="flex justify-between text-xs font-semibold mb-1">
            <span className="text-[#E0E0E0]/60">{lang === 'en' ? 'Adjust Font Size' : 'লেখা ছোট-বড় করুন (Font Size)'}</span>
            <span className="text-[#D4AF37] font-bold">{template.fontSize} px</span>
          </div>
          <input 
            type="range"
            min="12"
            max="44"
            step="1"
            value={template.fontSize}
            onChange={(e) => setTemplate(prev => ({ ...prev, fontSize: parseInt(e.target.value) }))}
            className="w-full accent-[#D4AF37] cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
            id="text-size-slider"
          />
        </div>
      </div>

      {/* Preset color backgrounds */}
      <div className="bg-[#0c0c0c] rounded-3xl p-4 border border-white/10 flex flex-col gap-2.5">
        <span className="serif text-sm font-light text-[#D4AF37] flex items-center gap-1.5 tracking-wide">
          <Palette size={14} />
          {lang === 'en' ? 'Background Presets' : 'ব্যাকগ্রাউন্ড থিম (Background Presets)'}
        </span>

        {/* Gradients row scroll */}
        <p className="text-[10px] text-[#E0E0E0]/60 font-semibold uppercase tracking-widest">{lang === 'en' ? 'Linear Gradients:' : 'লিনিয়ার গ্রেডিয়েন্ট (Linear Gradients):'}</p>
        <div className="flex gap-2 overflow-x-auto pb-1 select-none scrollbar-thin" id="gradient-presets">
          {PRESET_GRADIENTS.map((grad, i) => (
            <button
              key={i}
              onClick={() => selectGradient(grad)}
              style={{ background: `linear-gradient(${grad.direction === 'to-r' ? 'to right' : grad.direction === 'to-b' ? 'to bottom' : 'to top right'}, ${grad.from}, ${grad.to})` }}
              className={`w-10 h-10 rounded-xl shrink-0 border-2 transition transform active:scale-95 ${
                template.gradient?.name === grad.name ? 'border-[#D4AF37] scale-105' : 'border-transparent'
              }`}
              title={grad.name}
            ></button>
          ))}
        </div>

        {/* Solid Color list */}
        <p className="text-[10px] text-[#E0E0E0]/60 font-semibold uppercase tracking-widest mt-1">{lang === 'en' ? 'Solid Colors:' : 'এক কালার সলিড (Solid Colors):'}</p>
        <div className="flex gap-2 overflow-x-auto pb-1 select-none scrollbar-thin" id="solid-presets">
          {PRESET_SOLID_COLORS.map((solid, i) => (
            <button
              key={i}
              onClick={() => selectSolidColor(solid.color)}
              style={{ backgroundColor: solid.color }}
              className={`w-10 h-10 rounded-xl shrink-0 border-2 transition transform active:scale-95 ${
                !template.gradient && template.bgColor === solid.color ? 'border-[#D4AF37] scale-105' : 'border-transparent'
              }`}
              title={solid.name}
            ></button>
          ))}
        </div>
      </div>

      {/* Choose export target image format */}
      <div className="bg-[#0c0c0c] rounded-3xl p-4 border border-white/10 flex items-center justify-between gap-3" id="img-export-format-card">
        <span className="text-xs font-semibold text-[#E0E0E0]/60 uppercase tracking-widest">
          {lang === 'en' ? 'Desired Image Format:' : 'কাঙ্ক্ষিত ইমেজ ফরম্যাট:'}
        </span>
        <div className="flex gap-1 bg-white/5 border border-white/10 rounded-xl p-1" id="export-format-selectors">
          {(['PNG', 'JPG', 'WEBP'] as const).map(fmt => (
            <button
              key={fmt}
              type="button"
              onClick={() => setExportFormat(fmt)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                exportFormat === fmt
                  ? 'bg-[#D4AF37] text-black shadow-sm'
                  : 'text-[#E0E0E0]/60 hover:text-[#E0E0E0]'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Main Download Image button */}
      {isGenerating ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-center gap-2.5" id="text-img-spinner">
          <RefreshCw size={16} className="animate-spin text-[#D4AF37]" />
          <span className="text-xs font-bold text-[#D4AF37]">{lang === 'en' ? 'Generating Image...' : 'ইমেজ তৈরি করা হচ্ছে...'}</span>
        </div>
      ) : (
        <button
          onClick={handleDownloadImage}
          disabled={!template.text.trim()}
          className="w-full py-3.5 bg-[#D4AF37] hover:bg-[#c39e2f] text-black rounded-2xl font-bold text-sm shadow-md transition-all duration-300 flex items-center justify-center gap-2"
          id="btn-download-text-image"
        >
          <FileDown size={17} />
          {lang === 'en' ? `Download Image (${exportFormat})` : `ইমেজ ডাউনলোড করুন (${exportFormat})`}
        </button>
      )}

    </div>
  );
}
