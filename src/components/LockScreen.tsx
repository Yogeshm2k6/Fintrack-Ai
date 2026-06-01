import { useState, useEffect } from 'react';
import { Lock, Delete } from 'lucide-react';

interface LockScreenProps {
  onUnlock: () => void;
  isSettingPin?: boolean;
  onPinSet?: (pin: string) => void;
  onCancel?: () => void;
}

export default function LockScreen({ onUnlock, isSettingPin, onPinSet, onCancel }: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [step, setStep] = useState(isSettingPin ? 'enter' : 'verify');
  const [firstPin, setFirstPin] = useState('');

  const handlePress = (num: string) => {
    if (pin.length < 4) {
      setPin(prev => prev + num);
      setError(false);
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
    setError(false);
  };

  useEffect(() => {
    if (pin.length === 4) {
      setTimeout(() => {
        if (isSettingPin) {
          if (step === 'enter') {
            setFirstPin(pin);
            setPin('');
            setStep('confirm');
          } else if (step === 'confirm') {
            if (pin === firstPin) {
              onPinSet?.(pin);
            } else {
              setError(true);
              setPin('');
              setStep('enter');
            }
          }
        } else {
          // Verify PIN
          const savedPin = localStorage.getItem('app_pin');
          if (pin === savedPin) {
            onUnlock();
          } else {
            setError(true);
            setPin('');
          }
        }
      }, 200);
    }
  }, [pin, isSettingPin, step, firstPin, onUnlock, onPinSet]);

  let title = 'Enter PIN';
  if (isSettingPin) {
    title = step === 'enter' ? 'Create PIN' : 'Confirm PIN';
  }

  return (
    <div className="fixed inset-0 bg-surface z-[100] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 bg-primary-container/20 text-primary rounded-full flex items-center justify-center mb-6">
        <Lock className="w-8 h-8" />
      </div>
      
      <h1 className="font-headline text-2xl font-bold text-on-surface mb-2">{title}</h1>
      <p className={`font-body text-sm mb-8 ${error ? 'text-error' : 'text-on-surface-variant'}`}>
        {error ? 'PIN does not match. Try again.' : 'Enter your 4-digit PIN'}
      </p>

      <div className="flex gap-4 mb-12">
        {[0, 1, 2, 3].map(i => (
          <div 
            key={i} 
            className={`w-4 h-4 rounded-full transition-colors ${
              i < pin.length ? 'bg-primary' : 'bg-surface-container-highest'
            } ${error ? 'bg-error' : ''}`}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6 max-w-[280px] w-full">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
          <button
            key={num}
            onClick={() => handlePress(num.toString())}
            className="w-16 h-16 rounded-full bg-surface-container-lowest text-on-surface font-headline text-2xl font-bold flex items-center justify-center shadow-sm active:scale-95 transition-transform"
          >
            {num}
          </button>
        ))}
        <div className="flex items-center justify-center">
          {isSettingPin && onCancel && (
            <button onClick={onCancel} className="text-sm font-label font-bold text-on-surface-variant uppercase tracking-wider active:scale-95 transition-transform">
              Cancel
            </button>
          )}
        </div>
        <button
          onClick={() => handlePress('0')}
          className="w-16 h-16 rounded-full bg-surface-container-lowest text-on-surface font-headline text-2xl font-bold flex items-center justify-center shadow-sm active:scale-95 transition-transform"
        >
          0
        </button>
        <button
          onClick={handleDelete}
          className="w-16 h-16 rounded-full text-on-surface-variant flex items-center justify-center active:scale-95 transition-transform"
        >
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
