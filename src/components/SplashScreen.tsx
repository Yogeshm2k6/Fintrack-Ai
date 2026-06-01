import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export default function SplashScreen({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 2500); // 2.5 seconds total
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div 
      className="fixed inset-0 z-[200] bg-surface flex flex-col items-center justify-center"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
    >
      <div className="flex items-center gap-4">
        {/* Logo Icon */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.2 }}
          className="relative w-20 h-20 bg-surface-container-highest rounded-3xl flex items-center justify-center shadow-sm"
        >
          <svg width="64" height="64" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="lineGradient" x1="20" y1="75" x2="70" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#3B82F6" />
                <stop offset="1" stopColor="#22C55E" />
              </linearGradient>
            </defs>
            
            {/* Target Outer Ring */}
            <motion.circle 
              cx="70" cy="30" r="18" 
              stroke="#22C55E" strokeWidth="2" strokeOpacity="0.3"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            />
            
            {/* Target Crosshairs */}
            <motion.path 
              d="M70 4V12M70 48V56M44 30H52M88 30H96" 
              stroke="#22C55E" strokeWidth="4" strokeLinecap="round"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1, duration: 0.3 }}
            />
            
            {/* Target Center */}
            <motion.circle 
              cx="70" cy="30" r="10" 
              fill="#22C55E"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.9 }}
            />

            {/* Line Chart */}
            <motion.path 
              d="M20 75L35 55L45 65L70 30" 
              stroke="url(#lineGradient)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1, delay: 0.4, ease: "easeInOut" }}
            />
          </svg>
        </motion.div>

        {/* Text and Badge */}
        <div className="flex items-center gap-2">
          <motion.h1 
            className="text-5xl font-headline font-black text-primary tracking-tight"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            FinTrack
          </motion.h1>
          <motion.div
            className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#22C55E] flex items-center justify-center shadow-sm"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", delay: 1.1 }}
          >
            <span className="text-white font-headline font-bold text-xl">AI</span>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
