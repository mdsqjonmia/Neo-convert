import React from 'react';
import { 
  History, 
  CheckCircle, 
  XCircle, 
  Trash2, 
  Download, 
  FileDown, 
  AlertTriangle 
} from 'lucide-react';
import { ProcessedResult } from '../types';
import { translations } from '../utils/translations';

interface HistoryLogProps {
  logs: ProcessedResult[];
  clearLogs: () => void;
  isDarkMode: boolean;
  lang?: 'en' | 'bn';
}

export default function HistoryLog({ logs, clearLogs, isDarkMode, lang = 'en' }: HistoryLogProps) {
  const t = translations[lang];
  
  // Format File Size
  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownloadResult = (result: ProcessedResult) => {
    if (!result.dataUrl) return;
    const link = document.createElement('a');
    link.href = result.dataUrl;
    link.download = result.newName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4 text-slate-100" id="history-log-container">
      
      {/* Intro Header info card */}
      <div className="bg-[#0c0c0c] p-4 rounded-2xl border border-white/5" id="history-log-intro">
        <h2 className="serif text-lg font-light text-[#D4AF37]">{t.historyHeader}</h2>
        <p className="text-xs text-[#E0E0E0]/60 mt-1 leading-relaxed">
          {t.historySub}
        </p>
      </div>

      {/* Logs Header */}
      <div className="flex justify-between items-center px-1">
        <h3 className="serif text-sm font-light text-[#E0E0E0]/80 uppercase tracking-wider flex items-center gap-1.5">
          <History size={14} className="text-[#D4AF37]" />
          {lang === 'en' ? 'Conversion History Log' : 'কনভার্শন হিস্টোরি লগ'}
        </h3>
        {logs.length > 0 && (
          <button 
            onClick={clearLogs}
            className="text-[11px] text-[#D4AF37] hover:text-[#c39e2f] font-semibold tracking-wide transition"
            id="btn-clear-history-logs"
          >
            {lang === 'en' ? 'Clear Log' : 'লগ মুছুন'}
          </button>
        )}
      </div>

      {logs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16 text-[#E0E0E0]/40">
          <History size={36} className="opacity-20 text-[#D4AF37]" />
          <p className="sans text-xs">{lang === 'en' ? 'No records in conversion history yet.' : 'হিস্টোরি লগে এখনো কোনো তথ্য নেই।'}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 font-sans" id="history-logs-list">
          {logs.map((log) => {
            const isSuccess = log.status === 'success';
            const sizeReduction = log.originalSize && log.newSize 
              ? Math.round(((log.originalSize - log.newSize) / log.originalSize) * 100) 
              : 0;

            return (
              <div 
                key={log.id} 
                className={`p-3.5 rounded-3xl border transition flex flex-col gap-2.5 ${
                  log.isDuplicate
                    ? 'bg-amber-950/10 border-amber-900/30'
                    : isSuccess 
                      ? 'bg-[#0c0c0c] border-white/10' 
                      : 'bg-rose-950/10 border-rose-900/30'
                }`}
              >
                {/* Log Header Row */}
                <div className="flex justify-between items-start gap-3">
                  <div className="flex items-start gap-2 overflow-hidden">
                    {log.isDuplicate ? (
                      <AlertTriangle size={15} className="text-amber-400 mt-0.5 shrink-0" />
                    ) : isSuccess ? (
                      <CheckCircle size={15} className="text-[#D4AF37] mt-0.5 shrink-0" />
                    ) : (
                      <XCircle size={15} className="text-rose-400 mt-0.5 shrink-0" />
                    )}
                    <div className="overflow-hidden">
                      <p className="font-bold text-xs text-[#E0E0E0] truncate" title={log.newName}>
                        {log.newName}
                      </p>
                      <p className="text-[10px] text-[#E0E0E0]/50 mt-0.5">
                        {lang === 'en' ? 'Original: ' : 'অরিজিনাল: '}{log.originalName} • {log.timestamp}
                      </p>
                    </div>
                  </div>

                  {/* Status Badges */}
                  <span className={`text-[9px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0 border ${
                    log.isDuplicate
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      : isSuccess 
                        ? 'bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/20' 
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                  }`}>
                    {log.isDuplicate 
                      ? (lang === 'en' ? 'Duplicate' : 'ডুপ্লিকেট') 
                      : isSuccess 
                        ? (lang === 'en' ? 'Success' : 'সফল') 
                        : (lang === 'en' ? 'Failed' : 'ব্যর্থ')}
                  </span>
                </div>

                {/* Log stats row */}
                {isSuccess && !log.isDuplicate && (
                  <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-white/5">
                    <div className="flex items-center gap-1.5 text-[#E0E0E0]/60">
                      <span>{lang === 'en' ? 'Size: ' : 'সাইজ: '}{formatSize(log.newSize)}</span>
                      {sizeReduction > 0 && (
                        <span className="font-semibold text-emerald-400">
                          {lang === 'en' ? `(-${sizeReduction}% size reduced)` : `(-${sizeReduction}% সাইজ হ্রাস)`}
                        </span>
                      )}
                    </div>
                    {log.dataUrl && (
                      <button
                        onClick={() => handleDownloadResult(log)}
                        className="text-[#D4AF37] hover:text-[#c39e2f] font-bold flex items-center gap-1 transition"
                      >
                        <Download size={11} />
                        {lang === 'en' ? 'Restore' : 'রিস্টোর'}
                      </button>
                    )}
                  </div>
                )}

                {/* Error log details */}
                {log.error && (
                  <div className="text-[10px] font-semibold text-rose-400 pt-1.5 border-t border-white/5">
                    {lang === 'en' ? 'Error: ' : 'ত্রুটি: '}{log.error}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
