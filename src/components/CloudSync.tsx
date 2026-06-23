import React, { useState, useEffect } from 'react';
import { 
  Cloud, 
  CloudLightning, 
  User, 
  Lock, 
  Key, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw, 
  ToggleLeft, 
  ToggleRight, 
  Download, 
  Trash2, 
  ShieldCheck,
  ServerCrash
} from 'lucide-react';
import { CloudBackupState, CloudBackupItem } from '../types';
import { translations } from '../utils/translations';

interface CloudSyncProps {
  backupState: CloudBackupState;
  setBackupState: React.Dispatch<React.SetStateAction<CloudBackupState>>;
  isDarkMode: boolean;
  historyLogsLength: number;
  lang?: 'en' | 'bn';
}

export default function CloudSync({ 
  backupState, 
  setBackupState, 
  isDarkMode,
  historyLogsLength,
  lang = 'en'
}: CloudSyncProps) {
  const t = translations[lang];

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cloudItemsList, setCloudItemsList] = useState<Omit<CloudBackupItem, 'dataUrl'>[]>([]);

  // Fetch light list of cloud backups for authenticated users
  const fetchCloudBackups = async (user: string) => {
    try {
      const res = await fetch(`/api/backup/list?username=${encodeURIComponent(user)}`);
      if (res.ok) {
        const data = await res.json();
        setCloudItemsList(data.backups || []);
        setBackupState(prev => ({
          ...prev,
          autoBackupEnabled: data.autoBackupEnabled ?? true
        }));
      }
    } catch (e) {
      console.error("Failed to load cloud backup list", e);
    }
  };

  useEffect(() => {
    if (backupState.isLoggedIn) {
      fetchCloudBackups(backupState.username);
    }
  }, [backupState.isLoggedIn]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorMessage(lang === 'en' ? 'Please fill in both username and password!' : 'ইউজারনেম এবং পাসওয়ার্ড পূরণ করুন!');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    const url = isRegistering ? "/api/auth/register" : "/api/auth/login";

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password: password.trim() })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || (lang === 'en' ? 'Authentication failed!' : 'অথেনটিকেশন ব্যর্থ হয়েছে!'));
      }

      if (isRegistering) {
        setSuccessMessage(lang === 'en' ? 'Account created successfully! Please login now.' : 'অ্যাকাউন্ট তৈরি সফল হয়েছে! এখন লগইন করুন।');
        setIsRegistering(false);
      } else {
        setBackupState({
          isLoggedIn: true,
          username: data.username,
          autoBackupEnabled: data.autoBackupEnabled ?? true,
          savedItems: []
        });
        setSuccessMessage(lang === 'en' ? `Welcome, ${data.username}! Cloud client connected.` : `স্বাগতম, ${data.username}! ক্লাউড ক্লায়েন্ট কানেক্টেড।`);
      }
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleAutoBackup = async () => {
    const nextVal = !backupState.autoBackupEnabled;
    setBackupState(prev => ({ ...prev, autoBackupEnabled: nextVal }));
    
    if (backupState.isLoggedIn) {
      try {
        await fetch('/api/backup/toggle-auto', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: backupState.username, enabled: nextVal })
        });
      } catch (e) {
        console.error("Auto backup toggle sync failed", e);
      }
    }
  };

  const handleDownloadCloudFile = async (id: string, fileName: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/backup/download/${id}?username=${encodeURIComponent(backupState.username)}`);
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || (lang === 'en' ? 'Download failed!' : 'ডাউনলোড ব্যর্থ হয়েছে'));
      }

      if (data.backup && data.backup.dataUrl) {
        const link = document.createElement('a');
        link.href = data.backup.dataUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      setErrorMessage(lang === 'en' ? 'Could not download file: ' + err.message : "ফাইল ডাউনলোড করা যায়নি: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteCloudFile = async (id: string) => {
    try {
      setErrorMessage(null);
      const res = await fetch('/api/backup/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: backupState.username, id })
      });
      if (res.ok) {
        setCloudItemsList(prev => prev.filter(item => item.id !== id));
        setSuccessMessage(lang === 'en' ? 'File successfully deleted from cloud.' : 'ফাইলটি সফলভাবে মুছে ফেলা হয়েছে।');
      }
    } catch (e: any) {
      console.error("Failed to delete cloud item", e);
      setErrorMessage(lang === 'en' ? 'Could not delete file.' : 'ফাইলটি মুছে ফেলা যায়নি।');
    }
  };

  const handleLogout = () => {
    setBackupState({
      isLoggedIn: false,
      username: '',
      autoBackupEnabled: true,
      savedItems: []
    });
    setSuccessMessage(lang === 'en' ? 'Logged out successfully.' : 'লগআউট সফল হয়েছে।');
    setUsername('');
    setPassword('');
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4 text-slate-100" id="cloud-sync-container">
      
      {/* Upper Cloud Illustration Card */}
      <div className="bg-[#0c0c0c] border border-white/10 p-4 rounded-3xl flex items-center gap-4">
        <div className="w-12 h-12 bg-[#D4AF37]/10 border border-[#D4AF37]/20 text-[#D4AF37] rounded-full flex items-center justify-center shrink-0">
          <Cloud size={24} />
        </div>
        <div>
          <h3 className="serif text-sm font-light text-[#E0E0E0]">
            {lang === 'en' ? 'Auto-Backup & Cloud Storage' : 'অটো-ব্যাকআপ এবং ক্লাউড স্টোরেজ'}
          </h3>
          <p className="sans text-xs text-[#E0E0E0]/60 mt-0.5">
            {lang === 'en' ? 'Every converted PDF and image can be securely stored on our cloud backup server.' : 'আপনার জেনারেট করা প্রতিটি পিডিএফ এবং ইমেজ স্বয়ংক্রিয়ভাবে ক্লাউড সার্ভারে নিরাপদ ব্যাকআপ থাকবে।'}
          </p>
        </div>
      </div>

      {/* Auth Portal Panel */}
      {!backupState.isLoggedIn ? (
        <div className="bg-[#0c0c0c] border border-white/10 rounded-3xl p-4 flex flex-col gap-4" id="cloud-auth-portal">
          <div className="border-b border-white/5 pb-2 flex items-center gap-1.5">
            <User size={14} className="text-[#D4AF37]" />
            <h4 className="text-xs font-semibold text-[#E0E0E0]/60 uppercase tracking-widest">
              {isRegistering ? (lang === 'en' ? 'Create a New Cloud Account' : 'নতুন ক্লাউড অ্যাকাউন্ট তৈরি করুন') : (lang === 'en' ? 'Login to Cloud Storage' : 'ক্লাউড স্টোরেজে লগইন করুন')}
            </h4>
          </div>

          {errorMessage && (
            <div className="bg-rose-500/10 border border-rose-500/20 p-2 rounded-xl text-xs text-rose-400 flex items-center gap-1.5 font-semibold">
              <AlertCircle size={14} className="shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="bg-[#D4AF37]/10 border border-[#D4AF37]/20 p-2 rounded-xl text-xs text-[#D4AF37] flex items-center gap-1.5 font-semibold">
              <CheckCircle size={14} className="shrink-0 text-[#D4AF37]" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3 font-sans">
            <div>
              <label className="text-[10px] font-semibold text-[#E0E0E0]/60 uppercase tracking-widest block mb-1">
                {lang === 'en' ? 'Username' : 'ইউজারনেম (Username)'}
              </label>
              <input 
                type="text"
                placeholder={lang === 'en' ? 'Enter username...' : 'আপনার নাম বা আইডি দিন'}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full py-2.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs outline-none focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] text-[#E0E0E0] font-semibold"
                id="cloud-username"
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold text-[#E0E0E0]/60 uppercase tracking-widest block mb-1">
                {lang === 'en' ? 'Password' : 'পাসওয়ার্ড (Password)'}
              </label>
              <input 
                type="password"
                placeholder={lang === 'en' ? 'Enter password...' : 'পাসওয়ার্ড লিখুন'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full py-2.5 px-3 bg-white/5 border border-white/10 rounded-xl text-xs outline-none focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] text-[#E0E0E0] font-semibold"
                id="cloud-password"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-[#D4AF37] hover:bg-[#c39e2f] text-black font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-lg shadow-[#D4AF37]/20 active:scale-[0.98] mt-2"
              id="btn-submit-auth"
            >
              {isLoading ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : isRegistering ? (
                (lang === 'en' ? 'Register Account' : "অ্যাকাউন্ট রেজিস্টার করুন")
              ) : (
                (lang === 'en' ? 'Log In to Server' : "সার্ভারে লগইন করুন")
              )}
            </button>
          </form>

          {/* Switch registering state toggle button */}
          <button
            type="button"
            onClick={() => {
              setIsRegistering(!isRegistering);
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className="text-[11px] text-[#D4AF37] hover:text-[#c39e2f] font-semibold text-center"
            id="btn-switch-register"
          >
            {isRegistering ? (lang === 'en' ? 'Already have an account? Login' : "ইতিমধ্যে অ্যাকাউন্ট আছে? লগইন করুন") : (lang === 'en' ? 'Need an account? Register' : "নতুন অ্যাকাউন্ট খুলতে চান? রেজিস্টার করুন")}
          </button>
        </div>
      ) : (
        /* Authenticated Sync Center controls */
        <div className="flex flex-col gap-4 font-sans">
          
          {/* Status & Settings card */}
          <div className="bg-[#0c0c0c] border border-white/10 rounded-3xl p-4 flex flex-col gap-3" id="cloud-dashboard-panel">
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E0E0E0]">
                <ShieldCheck size={14} className="text-[#D4AF37]" />
                <span>{lang === 'en' ? `Cloud Session Active (${backupState.username})` : `ক্লাউড সেশন একটিভ (${backupState.username})`}</span>
              </div>
              <button 
                onClick={handleLogout}
                className="text-[11px] text-[#D4AF37] hover:text-[#c39e2f] font-semibold tracking-wide transition"
                id="btn-cloud-logout"
              >
                {lang === 'en' ? 'Log Out' : 'লগআউট'}
              </button>
            </div>

            {/* Auto backup switch settings */}
            <div className="flex items-center justify-between py-1">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-[#E0E0E0]">{lang === 'en' ? 'Convert Auto-Backup' : 'কনভার্ট অটো-ব্যাকআপ (Auto-Backup)'}</span>
                <span className="text-[10px] text-[#E0E0E0]/60 mt-0.5">{lang === 'en' ? 'Files automatically back up to cloud' : 'প্রতিটি কনভার্ট ফাইল ক্লাউডে সেভ হবে'}</span>
              </div>
              <button
                type="button"
                onClick={handleToggleAutoBackup}
                className="text-[#D4AF37] p-1"
                id="btn-toggle-auto-backup"
              >
                {backupState.autoBackupEnabled ? (
                  <ToggleRight size={34} className="text-[#D4AF37]" />
                ) : (
                  <ToggleLeft size={34} className="text-white/20" />
                )}
              </button>
            </div>
          </div>

          {/* List of saved file backups */}
          <div className="bg-[#0c0c0c] border border-white/10 rounded-3xl p-4 flex flex-col gap-3" id="cloud-files-explorer">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-xs font-semibold text-[#E0E0E0]/60 uppercase tracking-widest">
                {lang === 'en' ? `Files Saved on Cloud (${cloudItemsList.length})` : `ক্লাউডে সংরক্ষিত ফাইলসমূহ (${cloudItemsList.length})`}
              </span>
              <button
                onClick={() => fetchCloudBackups(backupState.username)}
                className="text-[#E0E0E0]/60 hover:text-[#D4AF37] transition"
                title={lang === 'en' ? 'Refresh' : 'রিফ্রেশ'}
                id="btn-refresh-cloud"
              >
                <RefreshCw size={12} />
              </button>
            </div>

            {cloudItemsList.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#E0E0E0]/40">
                {lang === 'en' ? 'No files in your cloud backup yet.' : 'ক্লাউড ব্যাকআপে এখনো কোনো ফাইল নেই।'}
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-white/5" id="cloud-backups-list">
                {cloudItemsList.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="overflow-hidden">
                      <p className="font-bold text-[#E0E0E0] truncate" title={item.fileName}>
                        {item.fileName}
                      </p>
                      <p className="text-[10px] text-[#E0E0E0]/50 mt-0.5">
                        {Math.round(item.fileSize / 1024 * 10) / 10} KB • {item.timestamp}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleDownloadCloudFile(item.id, item.fileName)}
                        className="p-2 text-[#D4AF37] hover:bg-white/5 rounded-xl transition"
                        title={lang === 'en' ? 'Restore / Download' : 'রিস্টোর/ডাউনলোড'}
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteCloudFile(item.id)}
                        className="p-2 text-rose-400 hover:bg-white/5 rounded-xl transition"
                        title={lang === 'en' ? 'Delete' : 'ডিলিট'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
