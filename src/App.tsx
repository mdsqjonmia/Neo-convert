import { useState, useEffect } from 'react';
import { 
  FileImage, 
  FileText, 
  Image, 
  History, 
  Cloud, 
  Moon, 
  Sun, 
  Sparkles,
  Layers,
  FileDigit
} from 'lucide-react';
import MobileFrame from './components/MobileFrame';
import ImageConverter from './components/ImageConverter';
import TextConverter from './components/TextConverter';
import TextToImage from './components/TextToImage';
import HistoryLog from './components/HistoryLog';
import CloudSync from './components/CloudSync';
import { ConverterFile, ProcessedResult, CloudBackupState, ActiveTab } from './types';
import { translations } from './utils/translations';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('image-pdf');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [lang, setLang] = useState<'en' | 'bn'>('en'); // Default language is English as requested
  
  // App state persistent caches
  const [files, setFiles] = useState<ConverterFile[]>([]);
  const [historyLogs, setHistoryLogs] = useState<ProcessedResult[]>([]);
  const [backupState, setBackupState] = useState<CloudBackupState>({
    isLoggedIn: false,
    username: '',
    autoBackupEnabled: true,
    savedItems: []
  });

  // Load configuration and theme from localStorage on start
  useEffect(() => {
    const savedTheme = localStorage.getItem('pic_pdf_dark_theme');
    if (savedTheme === 'true') {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    }

    const savedLang = localStorage.getItem('pic_pdf_lang');
    if (savedLang === 'bn') {
      setLang('bn');
    } else {
      setLang('en');
    }

    const savedLogs = localStorage.getItem('pic_pdf_logs');
    if (savedLogs) {
      try {
        setHistoryLogs(JSON.parse(savedLogs));
      } catch (e) {
        console.error("Failed to parse local logs", e);
      }
    }

    const savedSession = localStorage.getItem('pic_pdf_session');
    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);
        setBackupState(session);
      } catch (e) {
        console.error("Failed to parse local session", e);
      }
    }
  }, []);

  // Update localStorage helper on changes
  const addHistoryLog = (result: ProcessedResult) => {
    setHistoryLogs(prev => {
      const next = [result, ...prev];
      // Cap at 50 logs locally to avoid cache bloating
      if (next.length > 50) next.pop();
      localStorage.setItem('pic_pdf_logs', JSON.stringify(next));
      return next;
    });
  };

  const clearHistoryLogs = () => {
    setHistoryLogs([]);
    localStorage.removeItem('pic_pdf_logs');
  };

  // Safe handler to update sync status list on backup success
  const onBackupSuccess = (backupItem: any) => {
    setBackupState(prev => {
      const nextSaved = [backupItem, ...prev.savedItems];
      if (nextSaved.length > 30) nextSaved.pop();
      const updated = { ...prev, savedItems: nextSaved, lastBackupTime: new Date().toLocaleString() };
      localStorage.setItem('pic_pdf_session', JSON.stringify(updated));
      return updated;
    });
  };

  useEffect(() => {
    if (backupState.isLoggedIn) {
      localStorage.setItem('pic_pdf_session', JSON.stringify(backupState));
    } else {
      localStorage.removeItem('pic_pdf_session');
    }
  }, [backupState]);

  // Toggle Dark Mode
  const toggleDarkMode = () => {
    const newVal = !isDarkMode;
    setIsDarkMode(newVal);
    if (newVal) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('pic_pdf_dark_theme', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('pic_pdf_dark_theme', 'false');
    }
  };

  const t = translations[lang];

  return (
    <MobileFrame isDarkMode={isDarkMode}>
      {/* App Header Bar in Sophisticated Dark */}
      <header className="h-14 bg-[#0c0c0c] border-b border-white/10 px-4 flex items-center justify-between z-30 transition-colors duration-300 shadow-lg shrink-0">
        <div className="flex items-center gap-2 select-none">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#D4AF37] to-[#8A6D3B] flex items-center justify-center text-[#050505] font-serif font-bold shadow-md shadow-[#D4AF37]/10">
            N
          </div>
          <div>
            <h1 className="serif text-xl font-light tracking-tight text-[#E0E0E0]">
              Neo<span className="italic font-semibold accent-text">Convert</span>
            </h1>
            <p className="sans text-[8px] uppercase tracking-[0.2em] text-[#E0E0E0]/40">
              {t.appSubName}
            </p>
          </div>
        </div>

        {/* Header Action Tools */}
        <div className="flex items-center gap-1.5 font-sans">
          {/* Cloud Active Badge */}
          {backupState.isLoggedIn && (
            <span className="text-[9px] font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 rounded-full border border-[#D4AF37]/20 shrink-0">
              ☁️ {t.cloudConnected}
            </span>
          )}

          {/* Language Switcher Button */}
          <button 
            onClick={() => {
              const newLang = lang === 'en' ? 'bn' : 'en';
              setLang(newLang);
              localStorage.setItem('pic_pdf_lang', newLang);
            }}
            className="text-[10px] font-bold text-black bg-[#D4AF37] px-2.5 py-1 rounded-xl hover:bg-[#c39e2f] transition shrink-0 uppercase tracking-wider"
          >
            {t.langToggle}
          </button>
        </div>
      </header>

      {/* Main Container Area with dynamic rendered Views */}
      <main className="flex-1 overflow-hidden relative flex flex-col bg-[#050505] transition-colors duration-300">
        {activeTab === 'image-pdf' && (
          <ImageConverter 
            files={files} 
            setFiles={setFiles} 
            addHistoryLog={addHistoryLog} 
            isDarkMode={isDarkMode}
            autoBackupEnabled={backupState.isLoggedIn && backupState.autoBackupEnabled}
            username={backupState.username}
            onBackupSuccess={onBackupSuccess}
            lang={lang}
          />
        )}
        
        {activeTab === 'text-pdf' && (
          <TextConverter 
            addHistoryLog={addHistoryLog} 
            isDarkMode={isDarkMode}
            autoBackupEnabled={backupState.isLoggedIn && backupState.autoBackupEnabled}
            username={backupState.username}
            onBackupSuccess={onBackupSuccess}
            lang={lang}
          />
        )}

        {activeTab === 'text-image' && (
          <TextToImage 
            addHistoryLog={addHistoryLog} 
            isDarkMode={isDarkMode}
            autoBackupEnabled={backupState.isLoggedIn && backupState.autoBackupEnabled}
            username={backupState.username}
            onBackupSuccess={onBackupSuccess}
            lang={lang}
          />
        )}

        {activeTab === 'history' && (
          <HistoryLog 
            logs={historyLogs} 
            clearLogs={clearHistoryLogs} 
            isDarkMode={isDarkMode}
            lang={lang}
          />
        )}

        {activeTab === 'cloud' && (
          <CloudSync 
            backupState={backupState} 
            setBackupState={setBackupState} 
            isDarkMode={isDarkMode}
            historyLogsLength={historyLogs.length}
            lang={lang}
          />
        )}
      </main>

      {/* Bottom Smartphone Navigation Menu Bar styled with Gold & Charcoal */}
      <nav className="h-16 bg-[#0c0c0c] border-t border-white/10 px-2 flex items-center justify-around z-30 transition-colors duration-300 shadow-2xl shrink-0 select-none font-sans">
        
        {/* Tab 1: Image PDF */}
        <button
          onClick={() => setActiveTab('image-pdf')}
          className={`flex flex-col items-center justify-center gap-1 w-14 py-1 rounded-xl transition-all duration-300 ${
            activeTab === 'image-pdf'
              ? 'text-[#D4AF37] font-bold scale-105'
              : 'text-[#E0E0E0]/40 hover:text-[#E0E0E0]/80'
          }`}
          id="tab-image-pdf"
        >
          <div className="relative">
            <FileImage size={18} />
            {files.length > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[#D4AF37] text-black text-[8px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center border border-[#0c0c0c]">
                {files.length}
              </span>
            )}
          </div>
          <span className="text-[9px] tracking-tight">{t.tabImagePdf}</span>
        </button>

        {/* Tab 2: Text PDF */}
        <button
          onClick={() => setActiveTab('text-pdf')}
          className={`flex flex-col items-center justify-center gap-1 w-14 py-1 rounded-xl transition-all duration-300 ${
            activeTab === 'text-pdf'
              ? 'text-[#D4AF37] font-bold scale-105'
              : 'text-[#E0E0E0]/40 hover:text-[#E0E0E0]/80'
          }`}
          id="tab-text-pdf"
        >
          <FileText size={18} />
          <span className="text-[9px] tracking-tight">{t.tabTextPdf}</span>
        </button>

        {/* Tab 3: Text to Image */}
        <button
          onClick={() => setActiveTab('text-image')}
          className={`flex flex-col items-center justify-center gap-1 w-14 py-1 rounded-xl transition-all duration-300 ${
            activeTab === 'text-image'
              ? 'text-[#D4AF37] font-bold scale-105'
              : 'text-[#E0E0E0]/40 hover:text-[#E0E0E0]/80'
          }`}
          id="tab-text-image"
        >
          <Image size={18} />
          <span className="text-[9px] tracking-tight">{t.tabTextImg}</span>
        </button>

        {/* Tab 4: History */}
        <button
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center justify-center gap-1 w-14 py-1 rounded-xl transition-all duration-300 ${
            activeTab === 'history'
              ? 'text-[#D4AF37] font-bold scale-105'
              : 'text-[#E0E0E0]/40 hover:text-[#E0E0E0]/80'
          }`}
          id="tab-history"
        >
          <div className="relative">
            <History size={18} />
            {historyLogs.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#D4AF37] w-2 h-2 rounded-full border border-[#0c0c0c] animate-pulse"></span>
            )}
          </div>
          <span className="text-[9px] tracking-tight">{t.tabHistory}</span>
        </button>

        {/* Tab 5: Cloud Backups */}
        <button
          onClick={() => setActiveTab('cloud')}
          className={`flex flex-col items-center justify-center gap-1 w-14 py-1 rounded-xl transition-all duration-300 ${
            activeTab === 'cloud'
              ? 'text-[#D4AF37] font-bold scale-105'
              : 'text-[#E0E0E0]/40 hover:text-[#E0E0E0]/80'
          }`}
          id="tab-cloud"
        >
          <Cloud size={18} />
          <span className="text-[9px] tracking-tight">{t.tabCloud}</span>
        </button>

      </nav>
    </MobileFrame>
  );
}
