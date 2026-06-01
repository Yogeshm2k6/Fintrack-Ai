import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string;
  signup: (email: string, password: string, name: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  const signup = async (email: string, password: string, name: string) => {
    setError('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      setUser({ ...cred.user }); // force re-render with updated name
    } catch (err: any) {
      const msg = err?.code === 'auth/email-already-in-use' ? 'This email is already registered. Try logging in.'
        : err?.code === 'auth/weak-password' ? 'Password must be at least 6 characters.'
        : err?.code === 'auth/invalid-email' ? 'Please enter a valid email address.'
        : err?.message || 'Signup failed. Please try again.';
      setError(msg);
      throw err;
    }
  };

  const login = async (email: string, password: string) => {
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      const msg = err?.code === 'auth/invalid-credential' ? 'Incorrect email or password.'
        : err?.code === 'auth/user-not-found' ? 'No account found with this email.'
        : err?.code === 'auth/wrong-password' ? 'Incorrect password.'
        : err?.code === 'auth/too-many-requests' ? 'Too many failed attempts. Try again later.'
        : err?.message || 'Login failed. Please try again.';
      setError(msg);
      throw err;
    }
  };

  const loginWithGoogle = async () => {
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      // Don't show error if user simply closed the popup
      if (err?.code !== 'auth/popup-closed-by-user') {
        setError(err?.message || 'Google sign-in failed.');
      }
      throw err;
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const clearError = () => setError('');

  return (
    <AuthContext.Provider value={{ user, loading, error, signup, login, loginWithGoogle, logout, clearError }}>
      {children}
    </AuthContext.Provider>
  );
}
