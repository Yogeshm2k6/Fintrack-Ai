import { useState, useEffect, useRef } from 'react';
import { Bell, BellRing, Wallet, ChevronRight, Download, Trash2, Lock, Moon, Sun, Camera, User, Target, DollarSign, LogOut } from 'lucide-react';
import { CURRENCIES } from '../App';
import LockScreen from '../components/LockScreen';
import { getMonthlyBudget, setMonthlyBudget, getProfile, saveProfile, clearAllData, getTransactions, type UserProfile } from '../services/storageService';
import { useAuth } from '../contexts/AuthContext';

const Toggle = ({ active, onChange }: { active: boolean, onChange: () => void }) => (
  <button
    onClick={onChange}
    className={`w-12 h-6 rounded-full relative transition-colors duration-300 ease-in-out focus:outline-none ${
      active ? 'bg-primary' : 'bg-surface-container-highest'
    }`}
  >
    <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-sm transition-transform duration-300 ease-in-out ${
      active ? 'translate-x-6' : 'translate-x-0.5'
    }`} />
  </button>
);

interface SettingsScreenProps {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  currency: typeof CURRENCIES[0];
  setCurrency: (currency: typeof CURRENCIES[0]) => void;
  appLockEnabled: boolean;
  setAppLockEnabled: (enabled: boolean) => void;
}

export default function SettingsScreen({
  isDarkMode,
  toggleDarkMode,
  currency,
  setCurrency,
  appLockEnabled,
  setAppLockEnabled
}: SettingsScreenProps) {
  const [profile, setProfile] = useState<UserProfile>(getProfile());
  const [budget, setBudget] = useState(getMonthlyBudget());
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showLockScreen, setShowLockScreen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, logout } = useAuth();

  const [toggles, setToggles] = useState(() => {
    try {
      const saved = localStorage.getItem('fintrack_notif_toggles');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      txAlerts: true,
      weeklyReport: true,
      unusualSpending: true,
      budgetAlert: true,
    };
  });

  useEffect(() => {
    localStorage.setItem('fintrack_notif_toggles', JSON.stringify(toggles));
  }, [toggles]);

  const handleToggle = (key: keyof typeof toggles) => {
    setToggles((prev: typeof toggles) => ({ ...prev, [key]: !prev[key] }));
  };

  // Profile photo handler
  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500000) {
      alert('Photo too large. Please use an image under 500KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      saveProfile({ photoUrl: dataUrl });
      setProfile(getProfile());
    };
    reader.readAsDataURL(file);
  };

  const openProfileModal = () => {
    setProfileName(profile.name);
    setProfileEmail(profile.email);
    setShowProfileModal(true);
  };

  const saveProfileChanges = () => {
    saveProfile({ name: profileName, email: profileEmail });
    setProfile(getProfile());
    setShowProfileModal(false);
  };

  const openBudgetModal = () => {
    setBudgetInput(budget.toString());
    setShowBudgetModal(true);
  };

  const saveBudget = () => {
    const val = parseFloat(budgetInput);
    if (val > 0) {
      setMonthlyBudget(val);
      setBudget(val);
    }
    setShowBudgetModal(false);
  };

  const handleExportData = () => {
    try {
      const tx = getTransactions();
      const data = JSON.stringify({ transactions: tx, budget, profile, exportDate: new Date().toISOString() }, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fintrack-export-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed', e);
      alert('Export failed. Please try again.');
    }
  };

  const handleClearData = () => {
    if (confirm('Clear all app data? This cannot be undone.')) {
      clearAllData();
      alert('All app data cleared');
      window.location.reload();
    }
  };

  const handleAppLockToggle = () => {
    setShowLockScreen(true);
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  if (showLockScreen) {
    return (
      <LockScreen
        isSettingPin={!appLockEnabled}
        onPinSet={(pin) => {
          localStorage.setItem('app_pin', pin);
          setAppLockEnabled(true);
          setShowLockScreen(false);
        }}
        onUnlock={() => {
          setAppLockEnabled(false);
          localStorage.removeItem('app_pin');
          setShowLockScreen(false);
        }}
        onCancel={() => setShowLockScreen(false)}
      />
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 pt-4 pb-32 space-y-6 relative">
      {/* ── Profile Section ── */}
      <section className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-3xl p-6 border border-outline-variant/10 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="relative">
            {profile.photoUrl ? (
              <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-md">
                <img alt="Profile" className="w-full h-full object-cover" src={profile.photoUrl} />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-xl shadow-md">
                {getInitials(profile.name || 'U')}
              </div>
            )}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-7 h-7 bg-primary text-on-primary rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
          </div>
          <div className="flex-1">
            <h2 className="font-bold text-lg text-on-surface">{user?.displayName || profile.name || 'User'}</h2>
            <p className="text-xs text-on-surface-variant">{user?.email || profile.email || ''}</p>
          </div>
          <button
            onClick={openProfileModal}
            className="px-4 py-2 rounded-xl border border-outline-variant/20 text-xs font-bold text-primary hover:bg-primary/5 transition-colors"
          >
            Edit
          </button>
        </div>
      </section>

      {/* ── Monthly Budget ── */}
      <section>
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-outline mb-2 block px-2">Budget</span>
        <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm border border-outline-variant/10">
          <button
            onClick={openBudgetModal}
            className="w-full p-5 flex items-center justify-between hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center">
                <Target className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-on-surface">Monthly Budget</p>
                <p className="text-xs text-on-surface-variant">Set your spending limit</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-on-surface-variant">
              <span className="font-bold text-primary">{currency.symbol}{budget.toLocaleString()}</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </section>

      {/* ── Notifications ── */}
      <section>
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-outline mb-2 block px-2">Notifications</span>
        <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm border border-outline-variant/10">
          {[
            { key: 'txAlerts' as const, icon: Bell, label: 'Transaction Alerts', desc: 'Get notified for each transaction' },
            { key: 'budgetAlert' as const, icon: BellRing, label: 'Budget Alerts', desc: 'Alert when budget exceeds 50%, 80%, 100%' },
            { key: 'weeklyReport' as const, icon: Wallet, label: 'Weekly Report', desc: 'Get weekly spending summary' },
            { key: 'unusualSpending' as const, icon: BellRing, label: 'Unusual Spending', desc: 'Alert on unusual patterns' },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={item.key} className={`p-4 flex items-center justify-between ${idx < 3 ? 'border-b border-outline-variant/5' : ''}`}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-primary/5 rounded-xl flex items-center justify-center">
                    <Icon className="w-4.5 h-4.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-on-surface">{item.label}</p>
                    <p className="text-[10px] text-on-surface-variant">{item.desc}</p>
                  </div>
                </div>
                <Toggle active={toggles[item.key]} onChange={() => handleToggle(item.key)} />
              </div>
            );
          })}
        </div>
      </section>

      {/* ── App Settings ── */}
      <section>
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-outline mb-2 block px-2">App</span>
        <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm border border-outline-variant/10">
          {/* Currency */}
          <button
            onClick={() => setShowCurrencyModal(true)}
            className="w-full p-4 flex items-center justify-between hover:bg-surface-container-low transition-colors border-b border-outline-variant/5"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl flex items-center justify-center">
                <DollarSign className="w-4.5 h-4.5 text-yellow-600" />
              </div>
              <span className="text-sm font-semibold text-on-surface">Default Currency</span>
            </div>
            <div className="flex items-center gap-2 text-on-surface-variant">
              <span className="text-sm font-bold">{currency.symbol} {currency.code}</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          {/* Dark Mode */}
          <div className="p-4 flex items-center justify-between border-b border-outline-variant/5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl flex items-center justify-center">
                {isDarkMode ? <Moon className="w-4.5 h-4.5 text-indigo-500" /> : <Sun className="w-4.5 h-4.5 text-yellow-500" />}
              </div>
              <span className="text-sm font-semibold text-on-surface">Dark Mode</span>
            </div>
            <Toggle active={isDarkMode} onChange={toggleDarkMode} />
          </div>

          {/* App Lock */}
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-red-50 dark:bg-red-900/20 rounded-xl flex items-center justify-center">
                <Lock className="w-4.5 h-4.5 text-red-500" />
              </div>
              <div>
                <span className="text-sm font-semibold text-on-surface block">App Lock</span>
                <span className="text-[10px] text-on-surface-variant">{appLockEnabled ? 'PIN enabled' : 'Set a 4-digit PIN'}</span>
              </div>
            </div>
            <Toggle active={appLockEnabled} onChange={handleAppLockToggle} />
          </div>
        </div>
      </section>

      {/* ── Account ── */}
      <section>
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-outline mb-2 block px-2">Account</span>
        <div className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm border border-outline-variant/10">
          <button
            onClick={handleExportData}
            className="w-full p-4 flex items-center justify-between hover:bg-surface-container-low transition-colors border-b border-outline-variant/5"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-blue-50 dark:bg-blue-900/20 rounded-xl flex items-center justify-center">
                <Download className="w-4.5 h-4.5 text-blue-500" />
              </div>
              <span className="text-sm font-semibold text-on-surface">Export Data</span>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant" />
          </button>
          <button
            onClick={handleClearData}
            className="w-full p-4 flex items-center justify-between hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-red-50 dark:bg-red-900/20 rounded-xl flex items-center justify-center">
                <Trash2 className="w-4.5 h-4.5 text-red-500" />
              </div>
              <span className="text-sm font-semibold text-on-surface group-hover:text-red-500 transition-colors">Clear All Data</span>
            </div>
            <ChevronRight className="w-4 h-4 text-red-400" />
          </button>
        </div>
      </section>

      {/* ── Logout ── */}
      <section>
        <button
          onClick={async () => {
            if (confirm('Are you sure you want to log out?')) {
              await logout();
            }
          }}
          className="w-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center gap-3 hover:bg-red-500/20 transition-colors"
        >
          <LogOut className="w-5 h-5 text-red-500" />
          <span className="text-sm font-bold text-red-500">Log Out</span>
        </button>
      </section>

      <div className="text-center text-[10px] text-on-surface-variant/40 pt-2 pb-4">
        FinTrack AI v2.0.0 • Signed in as {user?.email || 'Guest'}
      </div>

      {/* ── Currency Modal ── */}
      {showCurrencyModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowCurrencyModal(false)}>
          <div className="bg-surface rounded-3xl p-6 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-xl mb-4">Select Currency</h3>
            <div className="space-y-2">
              {CURRENCIES.map(c => (
                <button
                  key={c.code}
                  onClick={() => { setCurrency(c); setShowCurrencyModal(false); }}
                  className={`w-full flex items-center justify-between p-4 rounded-xl transition-all ${
                    currency.code === c.code
                      ? 'bg-primary/10 text-primary ring-1 ring-primary'
                      : 'hover:bg-surface-container-low text-on-surface'
                  }`}
                >
                  <span className="font-medium">{c.label}</span>
                  <span className="font-bold">{c.symbol} {c.code}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setShowCurrencyModal(false)} className="w-full mt-4 py-3 font-bold text-outline hover:text-on-surface transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── Budget Modal ── */}
      {showBudgetModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowBudgetModal(false)}>
          <div className="bg-surface rounded-3xl p-6 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-xl mb-2">Set Monthly Budget</h3>
            <p className="text-xs text-on-surface-variant mb-5">Set your monthly spending limit. You'll get alerts as you approach it.</p>
            <div className="relative mb-5">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-2xl text-primary">{currency.symbol}</span>
              <input
                type="number"
                value={budgetInput}
                onChange={e => setBudgetInput(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-surface-container-low rounded-xl text-2xl font-extrabold text-on-surface outline-none focus:ring-2 focus:ring-primary text-center"
                placeholder="0"
                autoFocus
              />
            </div>
            {/* Quick presets */}
            <div className="flex gap-2 mb-5">
              {[2000, 5000, 10000, 20000, 50000].map(v => (
                <button
                  key={v}
                  onClick={() => setBudgetInput(v.toString())}
                  className={`flex-1 py-2 rounded-lg text-[10px] font-bold transition-all ${
                    budgetInput === v.toString() ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {v >= 1000 ? `${v / 1000}K` : v}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowBudgetModal(false)} className="flex-1 py-3 font-bold text-outline hover:text-on-surface bg-surface-container-low rounded-xl transition-colors">
                Cancel
              </button>
              <button onClick={saveBudget} className="flex-1 py-3 font-bold bg-primary text-on-primary rounded-xl hover:opacity-90 transition-opacity">
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Profile Edit Modal ── */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowProfileModal(false)}>
          <div className="bg-surface rounded-3xl p-6 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-xl mb-5">Edit Profile</h3>

            <div className="flex justify-center mb-5">
              <div className="relative">
                {profile.photoUrl ? (
                  <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-md">
                    <img alt="Profile" className="w-full h-full object-cover" src={profile.photoUrl} />
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-2xl shadow-md">
                    {getInitials(profileName || 'U')}
                  </div>
                )}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-8 h-8 bg-primary text-on-primary rounded-full flex items-center justify-center shadow-md"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold opacity-60 mb-1.5 uppercase tracking-wider">Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
                  <input
                    type="text"
                    value={profileName}
                    onChange={e => setProfileName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-surface-container-low rounded-xl border border-outline-variant/20 text-on-surface font-medium outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Your name"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold opacity-60 mb-1.5 uppercase tracking-wider">Email</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={e => setProfileEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-surface-container-low rounded-xl border border-outline-variant/20 text-on-surface font-medium outline-none focus:ring-2 focus:ring-primary"
                  placeholder="your@email.com"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowProfileModal(false)} className="flex-1 py-3 font-bold text-outline hover:text-on-surface bg-surface-container-low rounded-xl transition-colors">
                Cancel
              </button>
              <button onClick={saveProfileChanges} className="flex-1 py-3 font-bold bg-primary text-on-primary rounded-xl hover:opacity-90 transition-opacity">
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
