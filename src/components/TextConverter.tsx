import React, { useState } from 'react';
import { 
  FileText, 
  Lock, 
  Unlock, 
  Download, 
  Eye, 
  EyeOff, 
  Sparkles, 
  FileLock, 
  CheckCircle2, 
  ShieldAlert,
  ChevronRight,
  RefreshCw,
  FolderOpen
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { encryptPdfWithPassword, decryptPdfWithPassword } from '../utils/converter';
import { ProcessedResult } from '../types';
import { translations } from '../utils/translations';

interface TextConverterProps {
  addHistoryLog: (result: ProcessedResult) => void;
  isDarkMode: boolean;
  autoBackupEnabled: boolean;
  username: string;
  onBackupSuccess?: (item: any) => void;
  lang?: 'en' | 'bn';
}

export default function TextConverter({ 
  addHistoryLog, 
  isDarkMode,
  autoBackupEnabled,
  username,
  onBackupSuccess,
  lang = 'en'
}: TextConverterProps) {
  const t = translations[lang];

  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [fontSize, setFontSize] = useState<number>(14);
  const [fontFamily, setFontFamily] = useState<'Helvetica' | 'Courier' | 'Times'>('Helvetica');
  const [margin, setMargin] = useState<number>(30);
  
  // Password protection states
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSecured, setIsSecured] = useState(false);

  // Conversion output states
  const [isProcessing, setIsProcessing] = useState(false);
  const [convertedResult, setConvertedResult] = useState<ProcessedResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Safe Decrypt simulation tools
  const [decryptInputFile, setDecryptInputFile] = useState<string | null>(null);
  const [decryptFileName, setDecryptFileName] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [decryptedDataUrl, setDecryptedDataUrl] = useState<string | null>(null);
  const [decryptError, setDecryptError] = useState(false);

  // Handle converting typed text to a PDF document
  const handleTextToPdf = async () => {
    setErrorMessage(null);
    if (!text.trim()) {
      setErrorMessage(t.errorEmptyText);
      return;
    }

    setIsProcessing(true);
    setConvertedResult(null);

    setTimeout(async () => {
      try {
        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'pt',
          format: 'a4'
        });

        const docWidth = doc.internal.pageSize.getWidth();
        const docHeight = doc.internal.pageSize.getHeight();
        const maxLineWidth = docWidth - (margin * 2);

        // Set up document metadata and font
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(fontSize);

        // Render Title if specified
        let currentY = margin + 20;
        if (title.trim()) {
          doc.setFontSize(fontSize + 6);
          doc.setFont(fontFamily, 'bold');
          doc.text(title.trim(), margin, currentY);
          doc.setFont(fontFamily, 'normal');
          doc.setFontSize(fontSize);
          currentY += (fontSize * 2) + 10;
        }

        // Split text by lines and wrap paragraph lines neatly to fit page margins
        const sourceLines = text.split('\n');
        const wrappedLines: string[] = [];

        sourceLines.forEach((para) => {
          if (!para.trim()) {
            wrappedLines.push(''); // spacing for empty line breaks
            return;
          }
          const wraps = doc.splitTextToSize(para, maxLineWidth);
          wrappedLines.push(...wraps);
        });

        // Loop draw lines
        const lineHeight = fontSize * 1.4;
        wrappedLines.forEach((line) => {
          if (currentY + lineHeight > (docHeight - margin)) {
            doc.addPage();
            currentY = margin + 20;
          }
          if (line !== '') {
            doc.text(line, margin, currentY);
          }
          currentY += lineHeight;
        });

        // Output raw data
        let pdfDataUrl = doc.output('datauristring');
        let pdfBlob = doc.output('blob');
        let pdfSize = pdfBlob.size;

        const originalName = (title.trim() || 'Typed_Document') + '.pdf';
        let targetName = originalName;

        // Apply Password protection envelope encryption if configured
        if (password.trim()) {
          pdfDataUrl = encryptPdfWithPassword(pdfDataUrl, password.trim());
          pdfSize = Math.round(pdfDataUrl.length * 3 / 4); // update size approximation
          targetName = `${originalName.substring(0, originalName.lastIndexOf('.'))}_protected.pdf`;
        }

        const result: ProcessedResult = {
          id: Math.random().toString(36).substring(2, 9),
          originalName: lang === 'en' ? 'Typed Plain Text' : 'টাইপকৃত প্লেইন টেক্সট',
          originalSize: text.length,
          newName: targetName,
          newSize: pdfSize,
          format: 'PDF',
          dataUrl: pdfDataUrl,
          timestamp: new Date().toLocaleTimeString(),
          status: 'success'
        };

        setConvertedResult(result);
        addHistoryLog(result);

        // Auto-backup to Express cloud storage
        if (autoBackupEnabled && username && onBackupSuccess) {
          try {
            const backupItem = {
              id: result.id,
              fileName: result.newName,
              fileSize: result.newSize,
              format: result.format,
              timestamp: new Date().toLocaleString('bn-BD'),
              dataUrl: result.dataUrl
            };
            await fetch('/api/backup/save', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username, backupItem })
            });
            onBackupSuccess(backupItem);
          } catch (e) {
            console.error("Auto backup text PDF failed", e);
          }
        }

        setIsProcessing(false);
      } catch (err: any) {
        console.error("Text to PDF generation failed", err);
        setIsProcessing(false);
        setErrorMessage(lang === 'en' ? 'An error occurred during PDF conversion: ' + err.message : 'পিডিএফ কনভার্ট করার সময় সমস্যা হয়েছে: ' + err.message);
      }
    }, 800);
  };

  const downloadPdf = () => {
    if (!convertedResult) return;
    const link = document.createElement('a');
    link.href = convertedResult.dataUrl;
    link.download = convertedResult.newName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Safe file reader simulation for password locked files in app
  const handleDecryptFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setDecryptFileName(file.name);
      setDecryptError(false);
      setDecryptedDataUrl(null);
      
      const reader = new FileReader();
      reader.onload = (evt) => {
        setDecryptInputFile(evt.target?.result as string);
      };
      reader.readAsText(file); // Reading the encrypted custom b64 data envelope
    }
  };

  const handleUnlockFile = () => {
    if (!decryptInputFile || !unlockPassword) return;
    
    const unseal = decryptPdfWithPassword(decryptInputFile, unlockPassword);
    if (unseal.success && unseal.dataUrl) {
      setDecryptedDataUrl(unseal.dataUrl);
      setDecryptError(false);
    } else {
      setDecryptError(true);
      setDecryptedDataUrl(null);
    }
  };

  const downloadUnlockedFile = () => {
    if (!decryptedDataUrl) return;
    const cleanName = decryptFileName.replace('_protected', '_unlocked');
    const link = document.createElement('a');
    link.href = decryptedDataUrl;
    link.download = cleanName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4 text-slate-100" id="text-converter-container">
      
      {/* Intro instructions */}
      <div className="bg-[#0c0c0c] p-4 rounded-2xl border border-white/5" id="text-converter-intro">
        <h2 className="serif text-lg font-light text-[#D4AF37]">{t.textConvHeader}</h2>
        <p className="text-xs text-[#E0E0E0]/60 mt-1 leading-relaxed">
          {t.textConvSub}
        </p>
      </div>

      {/* Tab Selector Inside: Editor styled with Glass and Charcoal */}
      <div className="bg-[#0c0c0c] rounded-3xl p-4 border border-white/10 flex flex-col gap-3">
        
        {/* Document Title Header */}
        <div>
          <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
            {lang === 'en' ? 'Document Title / Filename' : 'পিডিএফ এর শিরোনাম (Document Title)'}
          </label>
          <input 
            type="text"
            placeholder={lang === 'en' ? 'Enter document title or filename...' : 'ফাইল বা আর্тикеলের শিরোনাম দিন...'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full py-2.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0] placeholder-white/20"
            id="text-pdf-title"
          />
        </div>

        {errorMessage && (
          <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl flex items-center gap-2 text-xs text-rose-400" id="text-error-banner">
            <span className="font-semibold">{errorMessage}</span>
          </div>
        )}

        {/* Text Area Editor */}
        <div>
          <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
            {lang === 'en' ? 'Type or Paste Text Content' : 'আপনার প্যারাগ্রাফ বা টেক্সট টাইপ করুন'}
          </label>
          <textarea
            placeholder={lang === 'en' ? 'Type or paste the plain text here you wish to convert to PDF...' : 'এখানে আপনার টেক্সট পেস্ট করুন অথবা টাইপ করুন যা আপনি পিডিএফে রূপান্তর করতে চান...'}
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full py-2.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none resize-none text-[#E0E0E0] placeholder-white/20 h-40"
            id="text-pdf-content"
          ></textarea>
        </div>

        {/* Typography Configuration & Margins */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div>
            <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
              {lang === 'en' ? 'Font Family' : 'ফন্ট নির্বাচন'}
            </label>
            <select
              value={fontFamily}
              onChange={(e: any) => setFontFamily(e.target.value)}
              className="w-full py-2.5 px-2 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0] [&>option]:bg-[#0c0c0c] [&>option]:text-[#E0E0E0]"
              id="pdf-font-family"
            >
              <option value="Helvetica">Helvetica (Standard)</option>
              <option value="Courier">Courier (Mono Type)</option>
              <option value="Times">Times New Roman</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#E0E0E0]/60 block mb-1 uppercase tracking-widest">
              {lang === 'en' ? 'Font Size (pt)' : 'ফন্ট সাইজ (Size pt)'}
            </label>
            <input 
              type="number"
              min="10"
              max="28"
              value={fontSize}
              onChange={(e) => setFontSize(parseInt(e.target.value) || 12)}
              className="w-full py-2.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0]"
              id="pdf-font-size"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-[#E0E0E0]/60">{lang === 'en' ? 'Page Margins' : 'পৃষ্ঠার মার্জিন স্পেস (Page Margins)'}</span>
          <span className="text-[#D4AF37] font-bold">{margin} pt</span>
        </div>
        <input 
          type="range"
          min="15"
          max="60"
          step="5"
          value={margin}
          onChange={(e) => setMargin(parseInt(e.target.value))}
          className="w-full accent-[#D4AF37] cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
          id="margin-slider"
        />
      </div>

      {/* Password Protection Security Lock Card */}
      <div className="bg-[#0c0c0c] rounded-3xl p-4 border border-white/10 flex flex-col gap-3" id="password-lock-card">
        <div className="flex items-center justify-between">
          <h4 className="serif text-base font-light text-[#D4AF37] tracking-wide flex items-center gap-1.5">
            <Lock size={14} />
            {lang === 'en' ? 'Password Protection (Security Lock)' : 'পাসওয়ার্ড প্রোটেকশন (Security Lock)'}
          </h4>
          <span className="text-[10px] bg-red-500/10 text-rose-400 px-2.5 py-0.5 rounded-full border border-rose-500/20 font-bold">
            {lang === 'en' ? 'Secured' : 'নিরাপত্তা নিশ্চিত'}
          </span>
        </div>

        <p className="sans text-xs text-[#E0E0E0]/60">
          {lang === 'en' ? 'Want to secure your PDF? Type a password below to auto-encrypt the file so it cannot be opened without it.' : 'আপনার পিডিএফটি সুরক্ষিত করতে চান? নিচে পাসওয়ার্ড দিলে ফাইলটি অটো-এনক্রিপ্ট হয়ে যাবে এবং পাসওয়ার্ড ছাড়া খোলা যাবে না।'}
        </p>

        <div className="relative font-sans">
          <input 
            type={showPassword ? "text" : "password"}
            placeholder={lang === 'en' ? 'e.g. admin123' : 'যেমন: admin123'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full py-2.5 pl-3 pr-10 bg-white/5 border border-white/10 rounded-xl text-xs font-semibold focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none text-[#E0E0E0] placeholder-white/20"
            id="pdf-security-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#E0E0E0]/40 hover:text-[#D4AF37] transition"
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>

      {/* Trigger Button and Active Spinner */}
      {isProcessing ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-center gap-2.5" id="text-pdf-spinner">
          <RefreshCw size={16} className="animate-spin text-[#D4AF37]" />
          <span className="text-xs font-bold text-[#D4AF37]">{lang === 'en' ? 'Generating PDF...' : 'পিডিএফ জেনারেট করা হচ্ছে...'}</span>
        </div>
      ) : (
        <button
          onClick={handleTextToPdf}
          disabled={!text.trim()}
          className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-all duration-300 shadow-md flex items-center justify-center gap-2 ${
            !text.trim()
              ? 'bg-white/5 text-[#E0E0E0]/20 cursor-not-allowed border border-white/10'
              : 'bg-[#D4AF37] hover:bg-[#c39e2f] text-black shadow-lg shadow-[#D4AF37]/20 active:scale-[0.98]'
          }`}
          id="btn-convert-text-pdf"
        >
          <FileText size={17} />
          {password.trim() 
            ? (lang === 'en' ? 'Create Secured Locked PDF' : 'সুরক্ষিত লক পিডিএফ তৈরি করুন') 
            : (lang === 'en' ? 'Create PDF from Text' : 'টেক্সটকে পিডিএফ করুন')}
        </button>
      )}

      {/* Conversion Result Block */}
      {convertedResult && (
        <div className="bg-emerald-950/10 border border-emerald-900/40 rounded-2xl p-4 flex flex-col gap-3" id="text-result-card">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
            <CheckCircle2 size={15} />
            <span>{lang === 'en' ? 'PDF Generation Successful!' : 'পিডিএফ তৈরি সফল হয়েছে!'}</span>
          </div>

          <div className="bg-[#0c0c0c] p-3 rounded-xl border border-white/5 flex items-center justify-between gap-4">
            <div className="overflow-hidden">
              <p className="font-bold text-xs text-[#E0E0E0] truncate">
                {convertedResult.newName}
              </p>
              <p className="text-[10px] text-[#E0E0E0]/60 mt-0.5">
                {lang === 'en' ? 'Size: ' : 'সাইজ: '}{Math.round(convertedResult.newSize / 1024 * 10) / 10} KB • {password.trim() ? (lang === 'en' ? '🔒 Locked File' : '🔒 লকড ফাইল') : (lang === 'en' ? '🔓 Unlocked' : '🔓 আনলকড')}
              </p>
            </div>
            <button
              onClick={downloadPdf}
              className="bg-[#D4AF37] hover:bg-[#c39e2f] text-black px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 shrink-0"
              id="btn-download-text-pdf"
            >
              <Download size={13} />
              {lang === 'en' ? 'Download' : 'ডাউনলোড'}
            </button>
          </div>
        </div>
      )}

      {/* In-App PDF Safe Decrypter Vault tab section */}
      <div className="border-t border-white/10 pt-4 mt-1 flex flex-col gap-3">
        <h4 className="serif text-sm font-light text-[#E0E0E0]/60 uppercase tracking-wider flex items-center gap-1.5">
          <FolderOpen size={14} className="text-[#D4AF37]" />
          {lang === 'en' ? 'Secured PDF Decrypter (App Vault)' : 'সুরক্ষিত ফাইল আনলকার (App PDF Vault)'}
        </h4>

        <div className="bg-[#0c0c0c] p-4 rounded-3xl border border-white/10 flex flex-col gap-3" id="in-app-unlocker">
          <p className="sans text-xs text-[#E0E0E0]/60">
            {lang === 'en' ? 'Select any secured PDF file protected with our app, enter the password and unlock it directly here.' : 'আমাদের অ্যাপ দিয়ে লক করা সুরক্ষিত (.pdf) ফাইল সিলেক্ট করে পাসওয়ার্ড দিয়ে এখানে সরাসরি আনলক করে ডাউনলোড করতে পারবেন।'}
          </p>

          <input 
            type="file" 
            accept=".pdf"
            onChange={handleDecryptFileUpload}
            className="text-xs block w-full text-[#E0E0E0]/60 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-semibold file:bg-white/5 file:text-[#D4AF37] file:border file:border-white/10 file:cursor-pointer"
            id="vault-file-uploader"
          />

          {decryptFileName && (
            <div className="flex flex-col gap-2 pt-2.5 border-t border-white/5 font-sans">
              <p className="text-[10px] font-bold text-[#D4AF37] truncate">
                {lang === 'en' ? 'Selected File: ' : 'সিলেক্ট করা ফাইল: '}{decryptFileName}
              </p>

              <div className="flex gap-2">
                <input 
                  type="password"
                  placeholder={lang === 'en' ? 'Enter password...' : 'পাসওয়ার্ড দিন...'}
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  className="flex-1 py-1.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs outline-none text-[#E0E0E0] font-semibold"
                  id="vault-unlock-pass"
                />
                <button
                  onClick={handleUnlockFile}
                  className="bg-[#D4AF37] hover:bg-[#c39e2f] text-black px-4 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 shrink-0"
                  id="btn-unlock-vault-file"
                >
                  <Unlock size={12} />
                  {lang === 'en' ? 'Unlock' : 'আনলক করুন'}
                </button>
              </div>

              {decryptError && (
                <p className="text-[10px] font-semibold text-rose-400 flex items-center gap-1 mt-1">
                  <ShieldAlert size={12} />
                  {lang === 'en' ? 'Incorrect Password! Please try again.' : 'পাসওয়ার্ড ভুল হয়েছে! আবার চেষ্টা করুন।'}
                </p>
              )}

              {decryptedDataUrl && (
                <div className="bg-emerald-950/20 border border-emerald-900/40 p-2.5 rounded-xl flex items-center justify-between text-[11px] mt-1">
                  <span className="text-[#D4AF37] font-bold">{lang === 'en' ? 'File unlocked successfully!' : 'ফাইল আনলকড হয়েছে!'}</span>
                  <button
                    onClick={downloadUnlockedFile}
                    className="bg-[#D4AF37] hover:bg-[#c39e2f] text-black px-3.5 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1 transition"
                    id="btn-download-vault-file"
                  >
                    <Download size={11} />
                    {lang === 'en' ? 'Save File' : 'সংরক্ষণ করুন'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
