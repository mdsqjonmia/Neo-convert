import React, { useState, useRef } from 'react';
import { 
  FileImage, 
  Trash2, 
  Sliders, 
  Download, 
  Plus, 
  CheckCircle, 
  AlertTriangle, 
  HelpCircle, 
  Grid, 
  FileDown, 
  Minimize2,
  Maximize2,
  RefreshCw,
  CopyX
} from 'lucide-react';
import { ConverterFile, ConversionSettings, ProcessedResult } from '../types';
import { fileToConverterFile, processImage } from '../utils/converter';
import { jsPDF } from 'jspdf';
import { translations } from '../utils/translations';

interface ImageConverterProps {
  files: ConverterFile[];
  setFiles: React.Dispatch<React.SetStateAction<ConverterFile[]>>;
  addHistoryLog: (result: ProcessedResult) => void;
  isDarkMode: boolean;
  autoBackupEnabled: boolean;
  username: string;
  onBackupSuccess?: (item: any) => void;
  lang?: 'en' | 'bn';
}

export default function ImageConverter({ 
  files, 
  setFiles, 
  addHistoryLog, 
  isDarkMode,
  autoBackupEnabled,
  username,
  onBackupSuccess,
  lang = 'en'
}: ImageConverterProps) {
  const t = translations[lang];

  const [settings, setSettings] = useState<ConversionSettings>({
    format: 'PDF',
    quality: 0.8,
    keepAspectRatio: true,
    colorMode: 'original'
  });

  const [customMaxKB, setCustomMaxKB] = useState<string>('');
  const [customWidth, setCustomWidth] = useState<string>('');
  const [customHeight, setCustomHeight] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [processedResults, setProcessedResults] = useState<ProcessedResult[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle Drag & Drop
  const [isDragging, setIsDragging] = useState(false);
  
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileSelection(e.dataTransfer.files);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await handleFileSelection(e.target.files);
    }
  };

  // Convert FileList to Array and filter duplicate files
  const handleFileSelection = async (fileList: FileList) => {
    setErrorMessage(null);
    const selectedFiles = Array.from(fileList).filter(f => f.type.startsWith('image/'));
    
    if (selectedFiles.length === 0) {
      setErrorMessage(t.errorUploadOnlyImages);
      return;
    }

    const newConverterFiles: ConverterFile[] = [];
    let duplicatesSkippedCount = 0;
    const skippedNames: string[] = [];

    for (const file of selectedFiles) {
      const fileSignature = `${file.name}-${file.size}-${file.type}-${file.lastModified}`;
      
      // Check duplicate against existing loaded files
      const isDuplicateInLoaded = files.some(f => f.hash === fileSignature);
      const isDuplicateInNew = newConverterFiles.some(f => f.hash === fileSignature);

      if (isDuplicateInLoaded || isDuplicateInNew) {
        duplicatesSkippedCount++;
        skippedNames.push(file.name);
        continue;
      }

      try {
        const item = await fileToConverterFile(file);
        newConverterFiles.push(item);
      } catch (err) {
        console.error("File reading error for: ", file.name, err);
      }
    }

    if (newConverterFiles.length > 0) {
      setFiles(prev => [...prev, ...newConverterFiles]);
    }

    if (duplicatesSkippedCount > 0) {
      const msg = lang === 'bn' 
        ? `ডুপ্লিকেট ফাইল স্কিপ করা হয়েছে: ${skippedNames.slice(0, 2).join(', ')}${skippedNames.length > 2 ? ` এবং আরও ${skippedNames.length - 2}টি` : ''}`
        : `Duplicate files skipped: ${skippedNames.slice(0, 2).join(', ')}${skippedNames.length > 2 ? ` and ${skippedNames.length - 2} more` : ''}`;
      setDuplicateMessage(msg);
      setTimeout(() => setDuplicateMessage(null), 5000);

      // Log skipped duplicates into history
      skippedNames.forEach(name => {
        addHistoryLog({
          id: Math.random().toString(36).substring(2, 9),
          originalName: name,
          originalSize: 0,
          newName: name,
          newSize: 0,
          format: settings.format,
          dataUrl: '',
          timestamp: new Date().toLocaleTimeString(),
          status: 'failed',
          error: lang === 'bn' ? 'ডুপ্লিকেট ফাইল ( duplicate check failed )' : 'Duplicate file (duplicate check failed)',
          isDuplicate: true
        });
      });
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const clearAllFiles = () => {
    setFiles([]);
    setProcessedResults([]);
    setProgress(0);
  };

  // Main Conversion Orchestrator
  const startConversion = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setProgress(5);
    setProcessedResults([]);

    const limitBytes = customMaxKB ? parseInt(customMaxKB) * 1024 : undefined;
    const reqWidth = customWidth ? parseInt(customWidth) : undefined;
    const reqHeight = customHeight ? parseInt(customHeight) : undefined;

    try {
      if (settings.format === 'PDF') {
        // ---------------------------------------------------------------------
        // MULTI-PAGE PDF GENERATION
        // ---------------------------------------------------------------------
        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'px',
          format: 'a4'
        });

        const a4Width = doc.internal.pageSize.getWidth();
        const a4Height = doc.internal.pageSize.getHeight();

        for (let i = 0; i < files.length; i++) {
          const item = files[i];
          const pct = Math.round(((i + 1) / files.length) * 90);
          setProgress(pct);

          // Standardize image as highly optimized PNG or JPG first
          const processed = await processImage(
            item,
            settings.quality,
            'JPG', // Use JPG inside PDF for optimal compression
            reqWidth,
            reqHeight,
            settings.keepAspectRatio,
            limitBytes,
            settings.colorMode
          );

          // If not the first page, append new page
          if (i > 0) {
            doc.addPage();
          }

          // Calculate aspect ratio scaling to fit cleanly on A4 without distortion
          const imgWidth = processed.width;
          const imgHeight = processed.height;
          const ratio = imgWidth / imgHeight;

          let drawWidth = a4Width - 40; // 20px padding margins
          let drawHeight = drawWidth / ratio;

          if (drawHeight > (a4Height - 40)) {
            drawHeight = a4Height - 40;
            drawWidth = drawHeight * ratio;
          }

          const xOffset = (a4Width - drawWidth) / 2;
          const yOffset = (a4Height - drawHeight) / 2;

          doc.addImage(processed.dataUrl, 'JPEG', xOffset, yOffset, drawWidth, drawHeight);
        }

        setProgress(95);
        const pdfDataUrl = doc.output('datauristring');
        const pdfBlob = doc.output('blob');
        const pdfSize = pdfBlob.size;

        const combinedName = files.length === 1 
          ? files[0].name.substring(0, files[0].name.lastIndexOf('.')) + '.pdf'
          : `Merged_Documents_${Date.now().toString().substring(8)}.pdf`;

        const resultItem: ProcessedResult = {
          id: Math.random().toString(36).substring(2, 9),
          originalName: files.length === 1 ? files[0].name : (lang === 'bn' ? `${files.length}টি ইমেজ সংমিশ্রণ` : `${files.length} Images Merged`),
          originalSize: files.reduce((sum, f) => sum + f.size, 0),
          newName: combinedName,
          newSize: pdfSize,
          format: 'PDF',
          dataUrl: pdfDataUrl,
          timestamp: new Date().toLocaleTimeString(),
          status: 'success'
        };

        setProcessedResults([resultItem]);
        addHistoryLog(resultItem);

        // Auto-backup handler if configured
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
            console.error("Auto backup failed", e);
          }
        }

      } else {
        // ---------------------------------------------------------------------
        // INDIVIDUAL FORMAT CONVERSIONS (JPG, PNG, WEBP)
        // ---------------------------------------------------------------------
        const results: ProcessedResult[] = [];

        for (let i = 0; i < files.length; i++) {
          const item = files[i];
          const pct = Math.round(((i + 1) / files.length) * 90);
          setProgress(pct);

          const processed = await processImage(
            item,
            settings.quality,
            settings.format as 'JPG' | 'PNG' | 'WEBP',
            reqWidth,
            reqHeight,
            settings.keepAspectRatio,
            limitBytes,
            settings.colorMode
          );

          const originalBaseName = item.name.substring(0, item.name.lastIndexOf('.')) || item.name;
          const formatExt = settings.format.toLowerCase();
          const targetName = `${originalBaseName}_converted.${formatExt}`;

          const resultItem: ProcessedResult = {
            id: Math.random().toString(36).substring(2, 9),
            originalName: item.name,
            originalSize: item.size,
            newName: targetName,
            newSize: processed.size,
            format: settings.format,
            dataUrl: processed.dataUrl,
            timestamp: new Date().toLocaleTimeString(),
            status: 'success'
          };

          results.push(resultItem);
          addHistoryLog(resultItem);

          // Auto-backup synced individually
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
              console.error("Auto backup single item error", e);
            }
          }
        }

        setProcessedResults(results);
      }

      setProgress(100);
      setTimeout(() => setIsProcessing(false), 500);

    } catch (err: any) {
      console.error("Conversion execution error", err);
      setIsProcessing(false);
      setErrorMessage("দুঃখিত, কনভার্ট করার সময় সমস্যা হয়েছে: " + err.message);
    }
  };

  // Trigger individual processed download
  const downloadResult = (result: ProcessedResult) => {
    const link = document.createElement('a');
    link.href = result.dataUrl;
    link.download = result.newName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Format File Sizes beautifully
  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4 text-slate-100" id="image-converter-container">
      
      {/* Title & Description Intro section */}
      <div className="bg-[#0c0c0c] p-4 rounded-2xl border border-white/5" id="image-converter-intro">
        <h2 className="serif text-lg font-light text-[#D4AF37]">{t.imgConvHeader}</h2>
        <p className="text-xs text-[#E0E0E0]/60 mt-1 leading-relaxed">
          {t.imgConvSub}
        </p>
      </div>

      {/* Upper Drag Area styled with Glass and Gold Accent */}
      <div 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={triggerFileInput}
        className={`glass rounded-3xl p-6 text-center cursor-pointer transition duration-300 flex flex-col items-center justify-center gap-2 border-dashed border-2 ${
          isDragging 
            ? 'border-[#D4AF37] bg-white/5' 
            : 'border-white/10 hover:border-[#D4AF37]/50 bg-white/[0.02]'
        }`}
        id="drag-drop-zone"
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          multiple 
          accept="image/*" 
          className="hidden" 
          id="img-input-element"
        />
        <div className="w-12 h-12 rounded-full bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37] border border-[#D4AF37]/20">
          <FileImage size={24} />
        </div>
        <h3 className="serif text-lg font-light text-[#E0E0E0]">
          {lang === 'en' ? 'Select Images from Device' : 'মোবাইলের ইমেজ সিলেক্ট করুন'}
        </h3>
        <p className="sans text-xs text-[#E0E0E0]/60">
          {lang === 'en' ? 'Drag & drop here or click to browse files' : 'এখানে ড্র্যাগ করুন অথবা ক্লিক করে ফাইল বাছুন'}
        </p>
        <span className="text-[10px] bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 px-3 py-1 rounded-full font-semibold uppercase tracking-wider">
          {lang === 'en' ? 'JPG, PNG, WEBP, HEIC SUPPORTED' : 'JPG, PNG, WEBP, HEIC সাপোর্টেড'}
        </span>
      </div>

      {/* Duplicate warning toast */}
      {duplicateMessage && (
        <div className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl flex items-start gap-2 text-xs text-amber-400 animate-fade-in" id="dup-warning-banner">
          <CopyX size={15} className="mt-0.5 shrink-0 text-[#D4AF37]" />
          <span>{duplicateMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl flex items-start gap-2 text-xs text-rose-400 animate-fade-in" id="error-warning-banner">
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Selected Files List */}
      {files.length > 0 && (
        <div className="bg-[#0c0c0c] rounded-2xl p-3.5 border border-white/5 flex flex-col gap-2" id="selected-files-card">
          <div className="flex items-center justify-between px-1 border-b border-white/5 pb-2">
            <span className="text-xs font-bold text-[#E0E0E0]/60 uppercase tracking-widest">
              {lang === 'en' ? 'Attached Files' : 'সংযুক্ত ফাইলসমূহ'} ({files.length})
            </span>
            <button 
              onClick={clearAllFiles}
              className="text-[11px] text-rose-400 hover:text-rose-300 font-bold transition flex items-center gap-1"
              id="btn-clear-images"
            >
              {lang === 'en' ? 'Clear All' : 'সব মুছুন'}
            </button>
          </div>

          <div className="max-h-40 overflow-y-auto divide-y divide-white/5" id="loaded-items-list">
            {files.map((file, idx) => (
              <div key={file.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 overflow-hidden">
                  <img 
                    src={file.dataUrl} 
                    alt="thumb" 
                    className="w-10 h-10 object-cover rounded-lg border border-white/10 shrink-0 bg-white/5"
                  />
                  <div className="overflow-hidden">
                    <p className="font-semibold truncate text-[#E0E0E0]" title={file.name}>
                      {idx + 1}. {file.name}
                    </p>
                    <p className="text-[10px] text-[#E0E0E0]/50 mt-0.5">
                      {formatSize(file.size)} • {file.dimensions ? `${file.dimensions.width}x${file.dimensions.height}px` : (lang === 'en' ? 'Image' : 'ইমেজে')}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => removeFile(file.id)}
                  className="text-[#E0E0E0]/40 hover:text-rose-400 p-1.5 transition shrink-0"
                  title="Remove"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Customization Sliders & Targets Panel */}
      <div className="bg-[#0c0c0c] rounded-3xl p-4 border border-white/10 flex flex-col gap-3" id="config-settings-card">
        <h3 className="serif text-base font-light text-[#D4AF37] tracking-wide flex items-center gap-1.5">
          <Sliders size={14} />
          {lang === 'en' ? 'Customize Sizing & Format' : 'কনভার্শন এবং সাইজ কাস্টমাইজ করুন'}
        </h3>

        {/* Format Selector Row */}
        <div>
          <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1.5 uppercase tracking-widest">
            {lang === 'en' ? 'Target Output Format' : 'কাঙ্ক্ষিত ফরম্যাট (Output Format)'}
          </label>
          <div className="grid grid-cols-4 gap-1.5" id="output-format-selectors">
            {(['PDF', 'JPG', 'PNG', 'WEBP'] as const).map(fmt => (
              <button
                key={fmt}
                type="button"
                onClick={() => setSettings(prev => ({ ...prev, format: fmt }))}
                className={`py-2 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 border ${
                  settings.format === fmt
                    ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-lg shadow-[#D4AF37]/10'
                    : 'bg-white/5 border-white/10 text-[#E0E0E0] hover:bg-white/10'
                }`}
              >
                {fmt}
                {fmt === 'PDF' && <span className="text-[8px] opacity-75">{lang === 'en' ? 'Merge' : 'মার্জ করুন'}</span>}
              </button>
            ))}
          </div>
        </div>

        {/* Color Mode / Grading Filters */}
        <div>
          <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1.5 uppercase tracking-widest">
            {t.colorMode}
          </label>
          <div className="grid grid-cols-2 gap-1.5" id="color-mode-selectors">
            {(['original', 'grayscale', 'contrast', 'sepia'] as const).map(mode => {
              const label = mode === 'original' ? t.modeOriginal
                          : mode === 'grayscale' ? t.modeGrayscale
                          : mode === 'contrast' ? t.modeContrast
                          : t.modeSepia;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, colorMode: mode }))}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-center text-center border ${
                    settings.colorMode === mode
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37] shadow-lg shadow-[#D4AF37]/10'
                      : 'bg-white/5 border-white/10 text-[#E0E0E0] hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-[#E0E0E0]/40 mt-1 leading-normal">
            {t.colorModeSub}
          </p>
        </div>

        {/* Compression Quality Slider */}
        {settings.format !== 'PNG' && (
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-[#E0E0E0]/60">{lang === 'en' ? 'Compression Quality (Quality)' : 'কম্প্রেশন কোয়ালিটি (Quality)'}</span>
              <span className="text-[#D4AF37] font-bold">{Math.round(settings.quality * 100)}%</span>
            </div>
            <input 
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={settings.quality}
              onChange={(e) => setSettings(prev => ({ ...prev, quality: parseFloat(e.target.value) }))}
              className="w-full accent-[#D4AF37] cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
              id="quality-slider"
            />
          </div>
        )}

        {/* Target size / Dimensions expansion block */}
        <div className="border-t border-white/5 pt-3 flex flex-col gap-3">
          
          {/* Preset Standard Sizes for Jobs and Govt portals */}
          <div>
            <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1">
              {lang === 'en' ? 'Standard Sizing Presets' : 'স্ট্যান্ডার্ড সাইজ প্রিসেটসমূহ'}
            </label>
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'govt-photo') {
                  setCustomWidth('300');
                  setCustomHeight('300');
                } else if (val === 'govt-sig') {
                  setCustomWidth('300');
                  setCustomHeight('80');
                } else if (val === 'passport') {
                  setCustomWidth('413');
                  setCustomHeight('531');
                } else if (val === 'stamp') {
                  setCustomWidth('118');
                  setCustomHeight('150');
                } else if (val === 'us-passport') {
                  setCustomWidth('600');
                  setCustomHeight('600');
                } else if (val === 'fb-profile') {
                  setCustomWidth('180');
                  setCustomHeight('180');
                } else if (val === 'original') {
                  setCustomWidth('');
                  setCustomHeight('');
                }
              }}
              value={customWidth === '300' && customHeight === '300' ? 'govt-photo' :
                     customWidth === '300' && customHeight === '80' ? 'govt-sig' :
                     customWidth === '413' && customHeight === '531' ? 'passport' :
                     customWidth === '118' && customHeight === '150' ? 'stamp' :
                     customWidth === '600' && customHeight === '600' ? 'us-passport' :
                     customWidth === '180' && customHeight === '180' ? 'fb-profile' :
                     customWidth === '' && customHeight === '' ? 'original' : 'custom'}
              className="w-full py-2 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0] [&>option]:bg-[#0c0c0c] [&>option]:text-[#E0E0E0]"
              id="resize-preset-dropdown"
            >
              <option value="original">{lang === 'en' ? 'Original Size / Custom input' : 'মূল সাইজ / কাস্টম ইনপুট'}</option>
              <option value="govt-photo">{lang === 'en' ? 'Govt Job Photo (300 x 300 px)' : 'সরকারি চাকরির ছবি (৩০০ x ৩০০ px)'}</option>
              <option value="govt-sig">{lang === 'en' ? 'Govt Job Signature (300 x 80 px)' : 'সরকারি চাকরির স্বাক্ষর (৩০০ x ৮০ px)'}</option>
              <option value="passport">{lang === 'en' ? 'Passport Size (413 x 531 px)' : 'পাসপোর্ট সাইজ (৪১৩ x ৫৩১ px)'}</option>
              <option value="stamp">{lang === 'en' ? 'Stamp Size (118 x 150 px)' : 'স্ট্যাম্প সাইজ (১১৮ x ১৫০ px)'}</option>
              <option value="us-passport">{lang === 'en' ? 'US Passport Photo (600 x 600 px)' : 'ইউএস পাসপোর্ট ছবি (৬০০ x ৬০০ px)'}</option>
              <option value="fb-profile">{lang === 'en' ? 'Social Profile (180 x 180 px)' : 'সোশ্যাল প্রোফাইল (১৮০ x ১৮০ px)'}</option>
              <option value="custom" disabled>{lang === 'en' ? 'Custom Dimension Entered' : 'কাস্টম ডাইমেনশন দেওয়া হয়েছে'}</option>
            </select>
          </div>

          {/* Target File Size restriction */}
          <div>
            <label className="text-xs font-semibold text-[#E0E0E0]/60 flex items-center gap-1 mb-1">
              {lang === 'en' ? 'Max Target Size (Optional)' : 'সর্বোচ্চ টার্গেট সাইজ (ঐচ্ছিক)'}
              <span className="text-[10px] text-[#E0E0E0]/40 font-medium">({lang === 'en' ? 'will auto-compress' : 'অটো-কম্প্রেস হবে'})</span>
            </label>
            <div className="relative rounded-lg">
              <input 
                type="number"
                placeholder={lang === 'en' ? 'e.g. 200' : 'যেমন: 200'}
                value={customMaxKB}
                onChange={(e) => setCustomMaxKB(e.target.value)}
                className="w-full py-2 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none placeholder-white/20 text-[#E0E0E0]"
                id="target-size-kb"
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <span className="text-xs text-[#E0E0E0]/40 font-bold">KB</span>
              </div>
            </div>
          </div>

          {/* Width & Height Dimensions customization */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1">
                {lang === 'en' ? 'Resize Width (px)' : 'রিসাইজ প্রস্থ (Width px)'}
              </label>
              <input 
                type="number"
                placeholder={lang === 'en' ? 'Original width' : 'মূল সাইজ'}
                value={customWidth}
                onChange={(e) => setCustomWidth(e.target.value)}
                className="w-full py-2 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0]"
                id="resize-width"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1">
                {lang === 'en' ? 'Resize Height (px)' : 'রিসাইজ উচ্চতা (Height px)'}
              </label>
              <input 
                type="number"
                placeholder={lang === 'en' ? 'Original height' : 'মূল সাইজ'}
                value={customHeight}
                onChange={(e) => setCustomHeight(e.target.value)}
                className="w-full py-2 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0]"
                id="resize-height"
              />
            </div>
          </div>

          {/* Keep ratio option toggle */}
          {(customWidth || customHeight) && (
            <div className="flex items-center gap-2 mt-1">
              <input 
                type="checkbox"
                id="aspect-ratio-check"
                checked={settings.keepAspectRatio}
                onChange={(e) => setSettings(prev => ({ ...prev, keepAspectRatio: e.target.checked }))}
                className="rounded border-white/10 text-[#D4AF37] focus:ring-[#D4AF37] h-3.5 w-3.5"
              />
              <label htmlFor="aspect-ratio-check" className="text-[11px] font-semibold text-[#E0E0E0]/60">
                {lang === 'en' ? 'Maintain Original Aspect Ratio' : 'ইমেজের অরিজিনাল অনুপাত (Aspect Ratio) বজায় রাখুন'}
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Convert Active Process Indicator */}
      {isProcessing && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col gap-2.5" id="conversion-progress-card">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-[#D4AF37] flex items-center gap-1.5">
              <RefreshCw size={13} className="animate-spin" />
              {lang === 'en' ? 'Processing...' : 'প্রসেস করা হচ্ছে...'}
            </span>
            <span className="font-bold text-[#D4AF37]">{progress}%</span>
          </div>
          <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-gradient-to-r from-[#D4AF37] to-[#8A6D3B] h-full transition-all duration-300" 
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* Main Convert Trigger Button */}
      <button
        onClick={startConversion}
        disabled={files.length === 0 || isProcessing}
        className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-all duration-300 shadow-md flex items-center justify-center gap-2 ${
          files.length === 0 
            ? 'bg-white/5 text-[#E0E0E0]/20 cursor-not-allowed border border-white/10' 
            : isProcessing
              ? 'bg-[#D4AF37]/80 text-[#050505] cursor-wait opacity-80'
              : 'bg-[#D4AF37] hover:bg-[#c39e2f] text-[#050505] shadow-lg shadow-[#D4AF37]/20 active:scale-[0.98]'
        }`}
        id="btn-trigger-conversion"
      >
        <FileDown size={17} />
        {settings.format === 'PDF' 
          ? (lang === 'en' ? `Convert ${files.length} Images to PDF` : `${files.length}টি ইমেজকে পিডিএফ করুন`) 
          : (lang === 'en' ? `Convert Images (${settings.format})` : `ইমেজ কনভার্ট করুন (${settings.format})`)}
      </button>

      {/* Conversion Output Panel */}
      {processedResults.length > 0 && (
        <div className="bg-emerald-950/10 border border-emerald-900/40 rounded-2xl p-4 flex flex-col gap-3" id="processed-results-card">
          <h4 className="text-xs font-bold text-[#D4AF37] uppercase tracking-wider flex items-center gap-1.5">
            <CheckCircle size={14} />
            {lang === 'en' ? 'Conversion Successful!' : 'কনভার্ট সফল হয়েছে!'}
          </h4>

          <div className="divide-y divide-white/5" id="processed-items-list">
            {processedResults.map((result) => {
              const savings = result.originalSize ? Math.round(((result.originalSize - result.newSize) / result.originalSize) * 100) : 0;
              return (
                <div key={result.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="overflow-hidden">
                    <p className="font-bold text-[#E0E0E0] truncate" title={result.newName}>
                      {result.newName}
                    </p>
                    <p className="text-[10px] text-[#E0E0E0]/60">
                      {lang === 'en' ? 'Size: ' : 'সাইজ: '}<span className="font-semibold text-emerald-400">{formatSize(result.newSize)}</span>
                      {savings > 0 && (
                        <span className="ml-1.5 px-1 bg-emerald-950 text-emerald-400 rounded text-[9px] font-bold">
                          -{savings}% {lang === 'en' ? 'Size Reduced' : 'সাইজ হ্রাস'}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => downloadResult(result)}
                    className="bg-[#D4AF37] hover:bg-[#c39e2f] text-black px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1 shrink-0"
                    id={`btn-download-${result.id}`}
                  >
                    <Download size={12} />
                    {lang === 'en' ? 'Download' : 'ডাউনলোড'}
                  </button>
                </div>
              );
            })}
          </div>

          {autoBackupEnabled && username && (
            <p className="text-[10px] text-[#D4AF37] text-center font-semibold mt-1">
              {lang === 'en' ? '☁️ Auto-backed up to Cloud Dashboard!' : '☁️ ক্লাউড ড্যাশবোর্ডে অটো-ব্যাকআপ সম্পন্ন হয়েছে!'}
            </p>
          )}
        </div>
      )}

    </div>
  );
}
