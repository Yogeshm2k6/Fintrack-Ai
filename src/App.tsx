import { useState, useEffect } from 'react';
import { MessageSquare, Camera, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import TopBar from './components/TopBar';
import BottomNav from './components/BottomNav';
import HomeScreen from './screens/HomeScreen';
import HistoryScreen from './screens/HistoryScreen';
import MessagesScreen from './screens/MessagesScreen';
import InsightsScreen from './screens/InsightsScreen';
import AddExpenseScreen from './screens/AddExpenseScreen';
import SettingsScreen from './screens/SettingsScreen';
import LockScreen from './components/LockScreen';
import ChatBot from './components/ChatBot';
import SplashScreen from './components/SplashScreen';
import ScanBillSheet from './components/ScanBillSheet';
import AuthScreen from './screens/AuthScreen';
import { migrateLocalToFirestore } from './services/firestoreService';
import { syncFromFirestore, startFirestoreListener } from './services/storageService';

export const CURRENCIES = [
  { symbol: '$', code: 'USD', label: 'US Dollar' },
  { symbol: '₹', code: 'INR', label: 'Indian Rupee' },
  { symbol: '€', code: 'EUR', label: 'Euro' },
  { symbol: '£', code: 'GBP', label: 'British Pound' },
];

function AppContent() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('home');
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [currency, setCurrency] = useState(() => {
    const saved = localStorage.getItem('currency');
    if (saved) {
      const found = CURRENCIES.find(c => c.code === saved);
      if (found) return found;
    }
    return CURRENCIES[0];
  });

  const [appLockEnabled, setAppLockEnabled] = useState(() => {
    return localStorage.getItem('app_lock_enabled') === 'true';
  });
  const [isLocked, setIsLocked] = useState(appLockEnabled);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem('currency', currency.code);
  }, [currency]);

  useEffect(() => {
    localStorage.setItem('app_lock_enabled', String(appLockEnabled));
  }, [appLockEnabled]);

  // Store uid for storageService Firestore sync & run migration
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    let unsubListener: (() => void) | null = null;
    let cancelled = false;

    if (user) {
      localStorage.setItem('fintrack_uid', user.uid);
      setIsSyncing(true);

      // Run migration + sync in parallel for speed
      const doSync = async () => {
        try {
          // 1. Migrate any local data to Firestore (only runs once per uid)
          await migrateLocalToFirestore(user.uid);
        } catch (err) {
          console.error('[App] Migration error (non-fatal):', err);
        }

        try {
          // 2. Pull all Firestore data into localStorage
          await syncFromFirestore(user.uid);
        } catch (err) {
          console.error('[App] Sync error (non-fatal):', err);
        }

        if (!cancelled) {
          setIsSyncing(false);

          // 3. Start real-time listener for ongoing sync
          try {
            unsubListener = startFirestoreListener(user.uid);
          } catch (err) {
            console.error('[App] Listener error (non-fatal):', err);
          }
        }
      };

      doSync();
    } else {
      localStorage.removeItem('fintrack_uid');
      setIsSyncing(false);
    }

    return () => {
      cancelled = true;
      if (unsubListener) unsubListener();
    };
  }, [user]);

  const toggleDarkMode = () => setIsDarkMode(!isDarkMode);

  // Loading state
  if (loading) {
    return (
      <div className="h-[100dvh] bg-surface flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not logged in → show auth screen
  if (!user) {
    return <AuthScreen />;
  }

  if (isLocked && !showSplash) {
    return <LockScreen onUnlock={() => setIsLocked(false)} />;
  }

  // Show camera FAB on these tabs
  const showCameraFab = activeTab === 'home' || activeTab === 'messages' || activeTab === 'history';

  return (
    <div className="h-[100dvh] bg-surface text-on-surface font-body transition-colors duration-300 overflow-hidden flex flex-col">
      <AnimatePresence>
        {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      </AnimatePresence>

      <main className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col">
        {activeTab === 'add' ? (
          <TopBar title="Add Expense" showClose={true} onClose={() => setActiveTab('home')} />
        ) : activeTab === 'settings' ? (
          <TopBar title="Settings" showClose={true} onClose={() => setActiveTab('home')} />
        ) : (
          <TopBar title="FinTrack Ai" onProfileClick={() => setActiveTab('settings')} />
        )}

        {/* Sync indicator */}
        {isSyncing && (
          <div className="flex items-center justify-center gap-2 py-2 bg-primary/10 text-primary text-xs font-semibold">
            <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            Syncing your data from cloud...
          </div>
        )}

        <div className="flex-1 pb-6">
          {activeTab === 'home' && <HomeScreen currency={currency} />}
          {activeTab === 'messages' && <MessagesScreen />}
          {activeTab === 'history' && <HistoryScreen currency={currency} />}
          {activeTab === 'add' && <AddExpenseScreen currency={currency} />}
          {activeTab === 'insights' && <InsightsScreen currency={currency} />}
          {activeTab === 'settings' && (
            <SettingsScreen 
              isDarkMode={isDarkMode} 
              toggleDarkMode={toggleDarkMode}
              currency={currency}
              setCurrency={setCurrency}
              appLockEnabled={appLockEnabled}
              setAppLockEnabled={setAppLockEnabled}
            />
          )}
        </div>

        {activeTab !== 'add' && activeTab !== 'settings' && (
          <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
        )}
      </main>

      {/* ── Floating Action Buttons ── */}
      {activeTab !== 'add' && !isChatOpen && !isScanOpen && (
        <div className="absolute bottom-28 right-5 flex flex-col gap-3 z-40">
          {/* Scan Bill FAB — always visible, prominent */}
          {showCameraFab && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.1 }}
              onClick={() => setIsScanOpen(true)}
              className="w-14 h-14 bg-gradient-to-br from-violet-500 to-purple-600 text-white rounded-full shadow-lg shadow-purple-500/30 flex items-center justify-center hover:shadow-xl transition-shadow"
            >
              <Camera className="w-6 h-6" />
            </motion.button>
          )}

          {/* Chat FAB */}
          {activeTab === 'home' && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              onClick={() => setIsChatOpen(true)}
              className="w-14 h-14 bg-primary text-on-primary rounded-full shadow-lg flex items-center justify-center hover:bg-primary-container hover:text-on-primary-container transition-colors"
            >
              <MessageSquare className="w-6 h-6" />
            </motion.button>
          )}
        </div>
      )}

      {/* ChatBot overlay */}
      {isChatOpen && activeTab === 'home' && <ChatBot onClose={() => setIsChatOpen(false)} />}

      {/* Scan Bill Sheet */}
      <AnimatePresence>
        {isScanOpen && (
          <ScanBillSheet
            currency={currency}
            onClose={() => setIsScanOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
