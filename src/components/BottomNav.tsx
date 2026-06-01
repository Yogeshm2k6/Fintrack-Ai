import { motion, AnimatePresence } from 'motion/react';
import React from 'react';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

/* ─── Premium custom SVG icons with filled (active) & outlined (inactive) ─── */

const HomeOutline = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 10.5L12 3l9 7.5V21a1 1 0 01-1 1h-5v-6a1 1 0 00-1-1h-4a1 1 0 00-1 1v6H4a1 1 0 01-1-1V10.5z" />
  </svg>
);
const HomeFilled = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none">
    <path d="M12.707 2.293a1 1 0 00-1.414 0l-9 9A1 1 0 003 13h1v8a1 1 0 001 1h5a1 1 0 001-1v-6h2v6a1 1 0 001 1h5a1 1 0 001-1v-8h1a1 1 0 00.707-1.707l-9-9z" />
  </svg>
);

const SmsOutline = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H7l-4 4V6a2 2 0 012-2z" />
    <path d="M8 10h.01M12 10h.01M16 10h.01" strokeWidth="2.5" />
  </svg>
);
const SmsFilled = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none">
    <path d="M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H7.414L3 22.414V6a2 2 0 012-2z" />
    <circle cx="8" cy="10" r="1.2" fill="#fff" />
    <circle cx="12" cy="10" r="1.2" fill="#fff" />
    <circle cx="16" cy="10" r="1.2" fill="#fff" />
  </svg>
);

const HistoryOutline = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15 15" strokeWidth="2" />
  </svg>
);
const HistoryFilled = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none">
    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z" />
    <path d="M12 6.5a1 1 0 011 1v4.086l2.707 2.707a1 1 0 01-1.414 1.414l-3-3A1 1 0 0111 12V7.5a1 1 0 011-1z" fill="#fff" />
  </svg>
);

const InsightsOutline = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="12" width="4" height="9" rx="1" />
    <rect x="10" y="8" width="4" height="13" rx="1" />
    <rect x="17" y="4" width="4" height="17" rx="1" />
    <path d="M4 7L10 4l6 3 5-3" strokeWidth="1.5" />
  </svg>
);
const InsightsFilled = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none">
    <rect x="3" y="12" width="4" height="9" rx="1.5" opacity="0.7" />
    <rect x="10" y="8" width="4" height="13" rx="1.5" opacity="0.85" />
    <rect x="17" y="4" width="4" height="17" rx="1.5" />
    <path d="M4 7L10 4l6 3 5-3" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const navItems = [
  { id: 'home', label: 'Home', outlineIcon: HomeOutline, filledIcon: HomeFilled },
  { id: 'messages', label: 'SMS', outlineIcon: SmsOutline, filledIcon: SmsFilled },
  { id: 'add', label: '', isFab: true, outlineIcon: HomeOutline, filledIcon: HomeFilled },
  { id: 'history', label: 'History', outlineIcon: HistoryOutline, filledIcon: HistoryFilled },
  { id: 'insights', label: 'Insights', outlineIcon: InsightsOutline, filledIcon: InsightsFilled },
];

export default function BottomNav({ activeTab, setActiveTab }: BottomNavProps) {
  return (
    <nav className="sticky bottom-0 w-full z-50">
      <div className="mx-3 mb-4 bg-white/95 dark:bg-[#1a1d2e]/90 backdrop-blur-2xl rounded-[26px] shadow-[0_-2px_20px_rgba(0,0,0,0.08),0_4px_16px_rgba(0,0,0,0.05)] dark:shadow-[0_-2px_24px_rgba(0,0,0,0.4)] border border-slate-200/60 dark:border-white/5 px-1 py-1.5">
        <div className="flex items-center justify-around">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;

            /* ── Center FAB ── */
            if (item.isFab) {
              return (
                <motion.button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  whileTap={{ scale: 0.82 }}
                  className="relative -mt-7 z-10 mx-1"
                >
                  {/* Outer glow ring */}
                  <motion.div
                    className="absolute -inset-1 rounded-[22px]"
                    animate={isActive ? {
                      boxShadow: '0 0 24px 6px rgba(139, 92, 246, 0.35), 0 0 8px 2px rgba(99, 102, 241, 0.2)',
                    } : {
                      boxShadow: '0 4px 16px rgba(139, 92, 246, 0.25)',
                    }}
                    transition={{ duration: 0.35 }}
                  />

                  <motion.div
                    animate={isActive ? { rotate: 135, scale: 1.08 } : { rotate: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 18 }}
                    className="w-[52px] h-[52px] rounded-[18px] bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center relative overflow-hidden"
                  >
                    {/* Shimmer */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/20 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </motion.div>
                </motion.button>
              );
            }

            /* ── Regular nav items ── */
            const OutlineIcon = item.outlineIcon;
            const FilledIcon = item.filledIcon;

            return (
              <motion.button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                whileTap={{ scale: 0.82 }}
                className="relative flex flex-col items-center justify-center py-1.5 px-2.5 min-w-[54px] group"
              >
                {/* Animated background pill */}
                <AnimatePresence>
                  {isActive && (
                    <motion.div
                      layoutId="nav-active-pill"
                      className="absolute inset-x-1 inset-y-0 rounded-2xl"
                      style={{
                        background: 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))',
                      }}
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.7 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                    />
                  )}
                </AnimatePresence>

                {/* Icon container */}
                <motion.div
                  animate={isActive
                    ? { y: -3, scale: 1.18 }
                    : { y: 0, scale: 1 }
                  }
                  transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                  className="relative z-10 mb-0.5"
                >
                  <div className={`transition-colors duration-250 ${
                    isActive
                      ? 'text-indigo-500 dark:text-violet-400'
                      : 'text-slate-500 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-400'
                  }`}>
                    {isActive ? <FilledIcon /> : <OutlineIcon />}
                  </div>

                  {/* Glowing dot */}
                  <AnimatePresence>
                    {isActive && (
                      <motion.div
                        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                        style={{
                          background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                          boxShadow: '0 0 6px 2px rgba(99,102,241,0.4)',
                        }}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 22, delay: 0.05 }}
                      />
                    )}
                  </AnimatePresence>
                </motion.div>

                {/* Label */}
                <motion.span
                  animate={isActive
                    ? { opacity: 1, y: -1 }
                    : { opacity: 0.6, y: 0 }
                  }
                  transition={{ duration: 0.2 }}
                  className={`text-[9px] font-extrabold tracking-wide relative z-10 ${
                    isActive
                      ? 'text-indigo-600 dark:text-violet-400'
                      : 'text-slate-500 dark:text-slate-500'
                  }`}
                >
                  {item.label}
                </motion.span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
