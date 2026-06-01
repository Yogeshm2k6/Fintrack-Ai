import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function AuthScreen() {
  const { login, signup, loginWithGoogle, error, clearError } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleMode = () => {
    setMode(mode === 'login' ? 'signup' : 'login');
    clearError();
    setEmail('');
    setPassword('');
    setName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (mode === 'signup') {
        await signup(email, password, name);
      } else {
        await login(email, password);
      }
    } catch {
      // error handled in context
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await loginWithGoogle();
    } catch {
      // handled
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-screen">
      {/* Layered animated background */}
      <div className="auth-bg">
        <div className="auth-bg-gradient" />
        <div className="auth-bg-mesh" />
        
        {/* Animated floating particles */}
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="auth-particle"
            style={{
              width: 60 + i * 30,
              height: 60 + i * 30,
              left: `${10 + i * 15}%`,
              top: `${5 + (i % 3) * 30}%`,
            }}
            animate={{
              y: [0, -20 - i * 5, 0],
              x: [0, 10 + i * 3, 0],
              scale: [1, 1.1, 1],
              opacity: [0.15, 0.3, 0.15],
            }}
            transition={{ duration: 5 + i * 1.5, repeat: Infinity, ease: 'easeInOut', delay: i * 0.5 }}
          />
        ))}
        
        {/* Glowing ring */}
        <motion.div
          className="auth-glow-ring"
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        />
      </div>

      {/* Content */}
      <div className="auth-content">
        {/* Logo + Branding */}
        <motion.div
          className="auth-brand"
          initial={{ opacity: 0, y: -40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="auth-logo"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <img src="/logo.png" alt="FinTrack AI" className="auth-logo-img" />
            <div className="auth-logo-glow" />
          </motion.div>
          <h1 className="auth-title">FinTrack AI</h1>
          <p className="auth-subtitle">Your smart financial companion</p>
          
          {/* Feature pills */}
          <motion.div
            className="auth-features"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {['📊 AI Insights', '📸 Scan Bills', '💰 Track Budget'].map((f, i) => (
              <motion.span
                key={f}
                className="auth-feature-pill"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.6 + i * 0.15 }}
              >
                {f}
              </motion.span>
            ))}
          </motion.div>
        </motion.div>

        {/* Glass Card */}
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Tab Switcher */}
          <div className="auth-tabs">
            {(['login', 'signup'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => { if (tab !== mode) toggleMode(); }}
                className={`auth-tab ${mode === tab ? 'auth-tab-active' : ''}`}
              >
                {tab === 'login' ? 'Log In' : 'Sign Up'}
                {mode === tab && (
                  <motion.div className="auth-tab-indicator" layoutId="authTab" />
                )}
              </button>
            ))}
          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -10, height: 0 }}
                className="auth-error"
              >
                <span>⚠️</span> {error}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="auth-form">
            {/* Name (signup only) */}
            <AnimatePresence>
              {mode === 'signup' && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 14 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  className="auth-field-wrap"
                >
                  <div className="auth-field">
                    <User className="auth-field-icon" />
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required
                      className="auth-input"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Email */}
            <div className="auth-field">
              <Mail className="auth-field-icon" />
              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="auth-input"
              />
            </div>

            {/* Password */}
            <div className="auth-field">
              <Lock className="auth-field-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
                className="auth-input"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="auth-eye-btn"
              >
                {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
              </button>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={isSubmitting}
              className="auth-submit"
              whileTap={{ scale: 0.97 }}
            >
              {isSubmitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {mode === 'login' ? 'Log In' : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </form>

          {/* Divider */}
          <div className="auth-divider">
            <div className="auth-divider-line" />
            <span className="auth-divider-text">or continue with</span>
            <div className="auth-divider-line" />
          </div>

          {/* Google Sign-In */}
          <motion.button
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="auth-google"
            whileTap={{ scale: 0.97 }}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            <span>Google</span>
          </motion.button>

          {/* Toggle mode text */}
          <p className="auth-toggle-text">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
            <button onClick={toggleMode} className="auth-toggle-btn">
              {mode === 'login' ? ' Sign Up' : ' Log In'}
            </button>
          </p>
        </motion.div>

        {/* Footer */}
        <motion.p
          className="auth-footer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          Protected with enterprise-grade encryption 🔒
        </motion.p>
      </div>

      <style>{`
        .auth-screen {
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
          font-family: 'Inter', system-ui, sans-serif;
        }

        .auth-bg {
          position: absolute;
          inset: 0;
        }

        .auth-bg-gradient {
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, #1a0533 0%, #0f0a2e 25%, #1e1145 50%, #0d1b3e 75%, #0a0f1f 100%);
        }

        .auth-bg-mesh {
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse at 20% 20%, rgba(139, 92, 246, 0.15) 0%, transparent 50%),
            radial-gradient(ellipse at 80% 80%, rgba(59, 130, 246, 0.1) 0%, transparent 50%),
            radial-gradient(ellipse at 50% 50%, rgba(168, 85, 247, 0.08) 0%, transparent 60%);
        }

        .auth-particle {
          position: absolute;
          border-radius: 50%;
          background: linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(59, 130, 246, 0.15));
          filter: blur(20px);
        }

        .auth-glow-ring {
          position: absolute;
          top: -150px;
          right: -150px;
          width: 400px;
          height: 400px;
          border-radius: 50%;
          border: 1px solid rgba(139, 92, 246, 0.15);
          box-shadow: inset 0 0 60px rgba(139, 92, 246, 0.05);
        }

        .auth-content {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 400px;
          padding: 24px;
        }

        .auth-brand {
          text-align: center;
          margin-bottom: 32px;
        }

        .auth-logo {
          position: relative;
          width: 88px;
          height: 88px;
          margin: 0 auto 16px;
          border-radius: 28px;
          overflow: hidden;
          background: linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(59, 130, 246, 0.15));
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: 0 20px 60px rgba(139, 92, 246, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.05) inset;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .auth-logo-img {
          width: 64px;
          height: 64px;
          object-fit: contain;
          filter: drop-shadow(0 2px 8px rgba(0,0,0,0.3));
        }

        .auth-logo-glow {
          position: absolute;
          inset: -2px;
          border-radius: 30px;
          background: linear-gradient(135deg, rgba(139, 92, 246, 0.4), rgba(6, 182, 212, 0.3));
          z-index: -1;
          filter: blur(15px);
          opacity: 0.5;
        }

        .auth-title {
          font-size: 32px;
          font-weight: 800;
          color: white;
          letter-spacing: -0.5px;
          margin-bottom: 4px;
          background: linear-gradient(135deg, #fff 30%, #c4b5fd 70%, #93c5fd 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .auth-subtitle {
          color: rgba(255, 255, 255, 0.45);
          font-size: 14px;
          font-weight: 500;
        }

        .auth-features {
          display: flex;
          justify-content: center;
          gap: 8px;
          margin-top: 16px;
          flex-wrap: wrap;
        }

        .auth-feature-pill {
          font-size: 11px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.6);
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 100px;
          padding: 5px 12px;
          backdrop-filter: blur(10px);
        }

        .auth-card {
          background: rgba(255, 255, 255, 0.06);
          backdrop-filter: blur(40px);
          border-radius: 28px;
          padding: 28px 24px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 25px 80px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
        }

        .auth-tabs {
          display: flex;
          background: rgba(255, 255, 255, 0.06);
          border-radius: 16px;
          padding: 4px;
          margin-bottom: 24px;
          position: relative;
        }

        .auth-tab {
          flex: 1;
          padding: 11px 0;
          border-radius: 13px;
          font-size: 14px;
          font-weight: 700;
          color: rgba(255, 255, 255, 0.45);
          background: transparent;
          border: none;
          cursor: pointer;
          position: relative;
          z-index: 1;
          transition: color 0.3s;
        }

        .auth-tab-active {
          color: #1e1145;
        }

        .auth-tab-indicator {
          position: absolute;
          inset: 0;
          background: white;
          border-radius: 13px;
          z-index: -1;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .auth-error {
          background: rgba(239, 68, 68, 0.12);
          border: 1px solid rgba(239, 68, 68, 0.25);
          border-radius: 14px;
          padding: 12px 14px;
          color: #fca5a5;
          font-size: 12px;
          font-weight: 600;
          margin-bottom: 16px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .auth-field-wrap {
          overflow: hidden;
        }

        .auth-field {
          position: relative;
          display: flex;
          align-items: center;
        }

        .auth-field-icon {
          position: absolute;
          left: 16px;
          width: 18px;
          height: 18px;
          color: rgba(255, 255, 255, 0.3);
          pointer-events: none;
        }

        .auth-input {
          width: 100%;
          padding: 14px 16px 14px 48px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 14px;
          color: white;
          font-size: 14px;
          font-weight: 500;
          outline: none;
          transition: all 0.3s;
        }

        .auth-input::placeholder {
          color: rgba(255, 255, 255, 0.3);
        }

        .auth-input:focus {
          border-color: rgba(139, 92, 246, 0.5);
          background: rgba(255, 255, 255, 0.08);
          box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.1);
        }

        .auth-eye-btn {
          position: absolute;
          right: 14px;
          color: rgba(255, 255, 255, 0.3);
          background: none;
          border: none;
          cursor: pointer;
          padding: 4px;
          display: flex;
          transition: color 0.2s;
        }

        .auth-eye-btn:hover {
          color: rgba(255, 255, 255, 0.6);
        }

        .auth-submit {
          width: 100%;
          padding: 15px;
          background: linear-gradient(135deg, #8B5CF6, #6366F1, #3B82F6);
          color: white;
          font-size: 15px;
          font-weight: 800;
          border: none;
          border-radius: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 4px;
          box-shadow: 0 8px 30px rgba(139, 92, 246, 0.35);
          transition: all 0.3s;
          letter-spacing: 0.2px;
        }

        .auth-submit:hover {
          box-shadow: 0 12px 40px rgba(139, 92, 246, 0.5);
          transform: translateY(-1px);
        }

        .auth-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .auth-divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 22px 0;
        }

        .auth-divider-line {
          flex: 1;
          height: 1px;
          background: rgba(255, 255, 255, 0.08);
        }

        .auth-divider-text {
          color: rgba(255, 255, 255, 0.3);
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 1px;
          white-space: nowrap;
        }

        .auth-google {
          width: 100%;
          padding: 13px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 14px;
          color: white;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          transition: all 0.3s;
        }

        .auth-google:hover {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.2);
        }

        .auth-google:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .auth-toggle-text {
          text-align: center;
          color: rgba(255, 255, 255, 0.35);
          font-size: 13px;
          margin-top: 20px;
          font-weight: 500;
        }

        .auth-toggle-btn {
          color: #a78bfa;
          font-weight: 700;
          background: none;
          border: none;
          cursor: pointer;
          padding: 0;
          font-size: 13px;
          transition: color 0.2s;
        }

        .auth-toggle-btn:hover {
          color: #c4b5fd;
        }

        .auth-footer {
          text-align: center;
          color: rgba(255, 255, 255, 0.2);
          font-size: 11px;
          margin-top: 24px;
          font-weight: 500;
        }
      `}</style>
    </div>
  );
}
