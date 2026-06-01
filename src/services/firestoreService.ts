import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Transaction } from './storageService';

// ── Firestore paths ──

const userDoc = (uid: string) => doc(db, 'users', uid);
const txCol = (uid: string) => collection(db, 'users', uid, 'transactions');
const txDoc = (uid: string, txId: number) => doc(db, 'users', uid, 'transactions', String(txId));

// ── Transactions ──

export const firestoreSaveTransaction = async (uid: string, tx: Transaction) => {
  try {
    await setDoc(txDoc(uid, tx.id), { ...tx });
  } catch (err) {
    console.error('[Firestore] Save transaction failed:', err);
    throw err;
  }
};

export const firestoreRemoveTransaction = async (uid: string, txId: number) => {
  try {
    await deleteDoc(txDoc(uid, txId));
  } catch (err) {
    console.error('[Firestore] Remove transaction failed:', err);
    throw err;
  }
};

/** Delete ALL transactions from Firestore for a user */
export const firestoreClearAllTransactions = async (uid: string) => {
  try {
    const snap = await getDocs(txCol(uid));
    console.log(`[Firestore] Deleting ${snap.docs.length} transactions from cloud...`);
    const deletePromises = snap.docs.map(d => deleteDoc(d.ref));
    await Promise.all(deletePromises);
    console.log('[Firestore] All transactions deleted from cloud');
  } catch (err) {
    console.error('[Firestore] Clear all transactions failed:', err);
    throw err;
  }
};

export const firestoreGetTransactions = async (uid: string): Promise<Transaction[]> => {
  try {
    // Try with orderBy first, fallback to unordered if index missing
    let snap;
    try {
      snap = await getDocs(query(txCol(uid), orderBy('date', 'desc')));
    } catch (indexErr) {
      console.warn('[Firestore] orderBy failed (index may be missing), fetching unordered:', indexErr);
      snap = await getDocs(txCol(uid));
    }
    const txs = snap.docs.map(d => ({ id: Number(d.id), ...d.data() } as Transaction));
    console.log(`[Firestore] Fetched ${txs.length} transactions for uid ${uid.slice(0, 8)}...`);
    return txs;
  } catch (err) {
    console.error('[Firestore] Get transactions failed:', err);
    return [];
  }
};

export const firestoreListenTransactions = (
  uid: string,
  callback: (txs: Transaction[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  // Try ordered query, with error fallback to unordered
  const q = (() => {
    try {
      return query(txCol(uid), orderBy('date', 'desc'));
    } catch {
      return query(txCol(uid));
    }
  })();

  return onSnapshot(
    q,
    (snap) => {
      const txs = snap.docs.map(d => ({ id: Number(d.id), ...d.data() } as Transaction));
      console.log(`[Firestore] Listener received ${txs.length} transactions`);
      callback(txs);
    },
    (err) => {
      console.error('[Firestore] Listener error:', err);
      // Fallback: try unordered query
      if (err.code === 'failed-precondition') {
        console.warn('[Firestore] Retrying listener without orderBy...');
        return onSnapshot(
          query(txCol(uid)),
          (snap) => {
            const txs = snap.docs.map(d => ({ id: Number(d.id), ...d.data() } as Transaction));
            callback(txs);
          },
          (fallbackErr) => {
            console.error('[Firestore] Fallback listener also failed:', fallbackErr);
            onError?.(fallbackErr);
          }
        );
      }
      onError?.(err);
    }
  );
};

// ── User Profile / Settings ──

interface UserSettings {
  name?: string;
  email?: string;
  photoUrl?: string;
  budget?: number;
  currency?: string;
}

export const firestoreSaveUserSettings = async (uid: string, settings: UserSettings) => {
  await setDoc(userDoc(uid), settings, { merge: true });
};

export const firestoreGetUserSettings = async (uid: string): Promise<UserSettings> => {
  const snap = await getDoc(userDoc(uid));
  return snap.exists() ? (snap.data() as UserSettings) : {};
};

// ── Migration: localStorage → Firestore ──

export const migrateLocalToFirestore = async (uid: string) => {
  const migrated = localStorage.getItem(`fintrack_migrated_${uid}`);
  if (migrated) return; // already done

  try {
    // Migrate transactions
    const raw = localStorage.getItem('fintrack_transactions_v1');
    if (raw) {
      const txs: Transaction[] = JSON.parse(raw);
      console.log(`[Migration] Uploading ${txs.length} local transactions to Firestore...`);
      for (const tx of txs) {
        await firestoreSaveTransaction(uid, tx);
      }
    }

    // Migrate budget
    const budget = localStorage.getItem('fintrack_monthly_budget');
    if (budget) {
      await firestoreSaveUserSettings(uid, { budget: Number(budget) });
    }

    // Migrate profile
    const profile = localStorage.getItem('fintrack_profile');
    if (profile) {
      const p = JSON.parse(profile);
      await firestoreSaveUserSettings(uid, {
        name: p.name,
        email: p.email,
        photoUrl: p.photoUrl,
      });
    }

    localStorage.setItem(`fintrack_migrated_${uid}`, 'true');
    console.log('[Migration] Migration to Firestore complete');
  } catch (err) {
    console.error('[Migration] Migration failed', err);
  }
};
