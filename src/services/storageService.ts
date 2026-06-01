import {
  firestoreSaveTransaction,
  firestoreRemoveTransaction,
  firestoreGetTransactions,
  firestoreListenTransactions,
  firestoreClearAllTransactions,
} from './firestoreService';

export interface Transaction {
  id: number;
  amount: number;
  merchant: string;
  category: string;
  date: string;
  notes?: string;
  type?: 'expense' | 'income' | 'subscription';
}

const TRANSACTIONS_KEY = 'fintrack_transactions_v1';
const BUDGET_KEY = 'fintrack_monthly_budget';
const PROFILE_KEY = 'fintrack_profile';
const NOTIFICATIONS_KEY = 'fintrack_notifications';

/** Get the current Firebase uid from localStorage (set by AuthContext) */
const getUid = (): string | null => localStorage.getItem('fintrack_uid');

// ── Transactions ──

export const getTransactions = (): Transaction[] => {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Transaction[];
  } catch (e) {
    console.error('getTransactions error', e);
    return [];
  }
};

export const saveTransaction = (tx: Transaction) => {
  try {
    const all = getTransactions();
    const filtered = all.filter(t => t.id !== tx.id);
    filtered.unshift(tx);
    localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(filtered));
    try { window.dispatchEvent(new Event('fintrack:updated')); } catch (e) {}

    // Sync to Firestore — direct import, no dynamic import
    const uid = getUid();
    if (uid) {
      firestoreSaveTransaction(uid, tx).catch(err => {
        console.error('[storageService] Firestore save failed, will retry on next sync:', err);
      });
    }
  } catch (e) {
    console.error('saveTransaction error', e);
  }
};

export const removeTransaction = (id: number) => {
  try {
    const all = getTransactions();
    const filtered = all.filter(t => t.id !== id);
    localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(filtered));
    try { window.dispatchEvent(new Event('fintrack:updated')); } catch (e) {}

    // Sync to Firestore — direct import
    const uid = getUid();
    if (uid) {
      firestoreRemoveTransaction(uid, id).catch(err => {
        console.error('[storageService] Firestore remove failed:', err);
      });
    }
  } catch (e) {
    console.error('removeTransaction error', e);
  }
};

// ── Budget ──

export const getMonthlyBudget = (): number => {
  try {
    const val = localStorage.getItem(BUDGET_KEY);
    return val ? Number(val) : 4000;
  } catch { return 4000; }
};

export const setMonthlyBudget = (amount: number) => {
  localStorage.setItem(BUDGET_KEY, String(amount));
  try { window.dispatchEvent(new Event('fintrack:updated')); } catch (e) {}
};

// ── Profile ──

export interface UserProfile {
  name: string;
  email: string;
  photoUrl: string;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'User',
  email: '',
  photoUrl: '',
};

export const getProfile = (): UserProfile => {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch { return DEFAULT_PROFILE; }
};

export const saveProfile = (profile: Partial<UserProfile>) => {
  try {
    const current = getProfile();
    const updated = { ...current, ...profile };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
    try { window.dispatchEvent(new Event('fintrack:profile-updated')); } catch (e) {}
  } catch (e) {
    console.error('saveProfile error', e);
  }
};

// ── Notifications ──

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'budget' | 'transaction' | 'tip' | 'alert';
}

export const getNotifications = (): AppNotification[] => {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY);
    if (!raw) return generateDefaultNotifications();
    return JSON.parse(raw) as AppNotification[];
  } catch { return []; }
};

export const saveNotifications = (notifs: AppNotification[]) => {
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifs));
};

export const addNotification = (notif: Omit<AppNotification, 'id' | 'time' | 'read'>) => {
  const all = getNotifications();
  all.unshift({
    ...notif,
    id: Date.now(),
    time: new Date().toISOString(),
    read: false,
  });
  saveNotifications(all.slice(0, 50)); // keep max 50
};

export const markNotificationRead = (id: number) => {
  const all = getNotifications();
  const updated = all.map(n => n.id === id ? { ...n, read: true } : n);
  saveNotifications(updated);
};

export const markAllNotificationsRead = () => {
  const all = getNotifications();
  saveNotifications(all.map(n => ({ ...n, read: true })));
};

function generateDefaultNotifications(): AppNotification[] {
  const now = Date.now();
  return [
    { id: now - 1, title: '🎉 Welcome to FinTrack AI!', message: 'Start tracking your expenses by adding transactions or scanning bills.', time: new Date(now - 60000).toISOString(), read: false, type: 'tip' },
    { id: now - 2, title: '💡 Tip: Scan Your Bills', message: 'Use the camera button to quickly scan and extract bill details using AI.', time: new Date(now - 120000).toISOString(), read: false, type: 'tip' },
    { id: now - 3, title: '📊 Set Your Budget', message: 'Go to Settings to set your monthly budget and get alerts when you exceed it.', time: new Date(now - 180000).toISOString(), read: false, type: 'alert' },
  ];
}

// ── Firestore Sync ──

/** Flag to prevent listener from creating infinite re-merge loops */
let _listenerWriting = false;

/**
 * Pull all transactions from Firestore and merge into localStorage.
 * Firestore data takes priority for duplicate IDs.
 */
export const syncFromFirestore = async (uid: string): Promise<void> => {
  try {
    console.log('[sync] Starting Firestore sync for uid:', uid.slice(0, 8) + '...');
    const remoteTxs = await firestoreGetTransactions(uid);
    const localTxs = getTransactions();

    if (remoteTxs.length === 0 && localTxs.length === 0) {
      console.log('[sync] No data on either side');
      return;
    }

    // Build a map: Firestore wins for duplicate IDs
    const merged = new Map<number, Transaction>();
    for (const tx of localTxs) merged.set(tx.id, tx);
    for (const tx of remoteTxs) merged.set(tx.id, tx); // overwrite local

    const result = Array.from(merged.values())
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(result));
    try { window.dispatchEvent(new Event('fintrack:updated')); } catch (e) {}
    console.log(`[sync] Merged ${remoteTxs.length} remote + ${localTxs.length} local → ${result.length} total`);

    // Push any local-only transactions to Firestore
    const remoteIds = new Set(remoteTxs.map(t => t.id));
    const localOnly = localTxs.filter(t => !remoteIds.has(t.id));
    if (localOnly.length > 0) {
      console.log(`[sync] Uploading ${localOnly.length} local-only transactions to Firestore...`);
      for (const tx of localOnly) {
        await firestoreSaveTransaction(uid, tx).catch(console.error);
      }
    }
  } catch (e) {
    console.error('[sync] syncFromFirestore error:', e);
  }
};

/**
 * Start a real-time Firestore listener that keeps localStorage in sync.
 * Returns an unsubscribe function.
 */
export const startFirestoreListener = (uid: string): (() => void) => {
  console.log('[sync] Starting real-time listener for uid:', uid.slice(0, 8) + '...');

  const unsub = firestoreListenTransactions(
    uid,
    (remoteTxs) => {
      // Prevent re-merge loops
      if (_listenerWriting) return;
      _listenerWriting = true;

      try {
        const localTxs = getTransactions();
        const merged = new Map<number, Transaction>();
        for (const tx of localTxs) merged.set(tx.id, tx);
        for (const tx of remoteTxs) merged.set(tx.id, tx);

        const result = Array.from(merged.values())
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(result));
        try { window.dispatchEvent(new Event('fintrack:updated')); } catch (e) {}
      } finally {
        // Small delay to prevent rapid re-triggers
        setTimeout(() => { _listenerWriting = false; }, 500);
      }
    },
    (err) => {
      console.error('[sync] Listener error:', err);
    }
  );

  return unsub;
};

// ── Clear All ──

export const clearAllData = () => {
  try {
    // Clear localStorage
    localStorage.removeItem(TRANSACTIONS_KEY);
    localStorage.removeItem('fintrack_sms_cache_v2');

    // Also delete from Firestore so data doesn't sync back
    const uid = getUid();
    if (uid) {
      firestoreClearAllTransactions(uid).catch(err => {
        console.error('[storageService] Failed to clear Firestore data:', err);
      });
      // Reset migration flag so it doesn't re-upload empty data
      localStorage.removeItem(`fintrack_migrated_${uid}`);
    }

    console.info('All app data cleared (local + cloud)');
    try {
      window.dispatchEvent(new Event('fintrack:cleared'));
    } catch (e) {}
  } catch (e) {
    console.error('clearAllData error', e);
  }
};

export default {
  getTransactions,
  saveTransaction,
  removeTransaction,
  getMonthlyBudget,
  setMonthlyBudget,
  getProfile,
  saveProfile,
  getNotifications,
  addNotification,
  markNotificationRead,
  markAllNotificationsRead,
  syncFromFirestore,
  startFirestoreListener,
  clearAllData,
};
