import { useState, useRef } from 'react';
import { Camera as CameraIcon, Upload, X, Sparkles, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { saveTransaction } from '../services/storageService';
import { CURRENCIES } from '../App';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';

interface ScanBillSheetProps {
  currency: typeof CURRENCIES[0];
  onClose: () => void;
}

export default function ScanBillSheet({ currency, onClose }: ScanBillSheetProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{
    amount: number;
    merchant: string;
    items: string[];
    date: string;
    total: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  /** Compress image by drawing to a smaller canvas */
  const compressImage = (dataUrl: string, maxWidth = 800): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  const processImage = async (dataUrl: string) => {
    setIsProcessing(true);
    setError('');
    setPreviewUrl(dataUrl);

    try {
      // Compress the image for faster upload
      const compressed = await compressImage(dataUrl, 800);
      const base64Match = compressed.match(/^data:image\/(\w+);base64,(.+)$/);

      if (base64Match) {
        try {
          const { GoogleGenAI } = await import('@google/genai');
          const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
          const mimeType = `image/${base64Match[1]}`;
          const base64Data = base64Match[2];

          const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: [{
              role: 'user',
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                { text: 'Extract from this bill: amount (number), merchant (string), items (string[], max 5), date (YYYY-MM-DD), category (food/travel/bills/recharge/shopping/health/entertainment/grocery/fuel/other). Return JSON only.' },
              ],
            }],
            config: { responseMimeType: 'application/json' },
          });

          const cleanText = (response.text || '{}').replace(/```json\n?|\n?```/g, '').trim();
          const data = JSON.parse(cleanText);
          setResult({
            amount: Number(data.amount) || 0,
            merchant: data.merchant || 'Unknown',
            items: data.items || [],
            date: data.date || new Date().toISOString().split('T')[0],
            total: `${currency.symbol}${(Number(data.amount) || 0).toLocaleString()}`,
          });

          if (data.amount > 0) {
            saveTransaction({
              id: Date.now(),
              amount: Number(data.amount),
              merchant: data.merchant || 'Scanned Bill',
              category: data.category || 'other',
              date: new Date(data.date || Date.now()).toISOString(),
              notes: `Bill scan: ${(data.items || []).join(', ')}`,
            });
            try { window.dispatchEvent(new Event('fintrack:updated')); } catch(e) {}
          }
          setIsProcessing(false);
          return;
        } catch (aiErr: any) {
          console.warn('AI extraction failed:', aiErr);
          setError(`AI Error: ${aiErr?.message || String(aiErr)}`);
        }
      } else {
        setError('Could not process the image. Please try a different photo.');
      }
    } catch (err) {
      console.error('Processing failed', err);
      setError('Something went wrong. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const cameraInputRef = useRef<HTMLInputElement>(null);

  const captureFromCamera = async () => {
    try {
      // Try Capacitor Camera plugin first (works in native APK)
      const photo = await CapCamera.getPhoto({
        quality: 85,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        width: 1200,
        height: 1600,
      });
      if (photo?.dataUrl) {
        await processImage(photo.dataUrl);
      }
    } catch (err) {
      console.warn('Capacitor Camera failed, falling back to HTML input:', err);
      // Fallback: trigger HTML file input with capture="environment" (opens camera on mobile)
      if (cameraInputRef.current) {
        cameraInputRef.current.click();
      } else {
        setError('Camera not available. Try uploading a photo instead.');
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (reader.result) {
        await processImage(String(reader.result));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-end justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Backdrop */}
      <motion.div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      {/* Sheet */}
      <motion.div
        className="relative w-full max-w-lg bg-surface rounded-t-3xl shadow-2xl overflow-hidden"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        {/* Header Gradient */}
        <div className="bg-gradient-to-r from-violet-500 to-purple-600 p-6 pb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white text-lg font-bold">Scan Bill</h3>
            <button onClick={onClose} className="text-white/70 hover:text-white p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-white/70 text-sm">
            Capture or upload a bill photo and we'll automatically extract the amount and details.
          </p>
        </div>

        <div className="p-6 pb-10" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}>
          {/* Processing State */}
          {isProcessing && (
            <div className="flex flex-col items-center py-10">
              <div className="relative mb-4">
                <Loader2 className="w-12 h-12 text-purple-500 animate-spin" />
                <Sparkles className="w-5 h-5 text-yellow-500 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <p className="font-bold text-sm">Analyzing your bill…</p>
              <p className="text-xs opacity-50 mt-1">Using AI to extract details</p>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Bill preview"
                  className="mt-4 max-h-32 rounded-xl shadow-md object-contain"
                />
              )}
            </div>
          )}

          {/* Result */}
          {result && !isProcessing && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-yellow-500" />
                <span className="text-xs font-bold text-green-600 uppercase tracking-wider">Bill Extracted Successfully!</span>
              </div>

              <div className="bg-surface-container-low rounded-2xl p-5">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <p className="text-xs opacity-50">Merchant</p>
                    <p className="font-bold text-lg">{result.merchant}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs opacity-50">Total</p>
                    <p className="font-extrabold text-2xl text-primary">{result.total}</p>
                  </div>
                </div>

                <div className="mb-3">
                  <p className="text-xs opacity-50 mb-1">Date</p>
                  <p className="text-sm font-semibold">
                    {new Date(result.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                </div>

                {result.items.length > 0 && (
                  <div>
                    <p className="text-xs opacity-50 mb-1">Items</p>
                    <div className="space-y-1">
                      {result.items.map((item, i) => (
                        <p key={i} className="text-xs bg-surface-container rounded-lg px-3 py-1.5">{item}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs text-green-600 font-semibold text-center">✅ Saved to your expenses</p>

              <div className="flex gap-3">
                <button
                  onClick={() => { setResult(null); setPreviewUrl(null); }}
                  className="flex-1 py-3 bg-surface-container-low rounded-xl font-bold text-sm hover:bg-surface-container transition-colors"
                >
                  Scan Another
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 py-3 bg-primary text-on-primary rounded-xl font-bold text-sm hover:opacity-90 transition-opacity"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Initial State — Camera/Upload Buttons */}
          {!isProcessing && !result && (
            <>
              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-xl text-xs font-semibold mb-4">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Camera Button */}
                <button
                  onClick={captureFromCamera}
                  className="flex flex-col items-center gap-3 p-8 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 rounded-2xl border-2 border-dashed border-violet-300 dark:border-violet-700 hover:border-violet-400 transition-all group"
                >
                  <div className="w-14 h-14 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
                    <CameraIcon className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-sm">Camera</p>
                    <p className="text-[10px] opacity-50">Take a photo</p>
                  </div>
                </button>

                {/* Hidden camera fallback input (opens native camera on mobile) */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {/* Upload Button */}
                <label className="flex flex-col items-center gap-3 p-8 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 rounded-2xl border-2 border-dashed border-blue-300 dark:border-blue-700 hover:border-blue-400 transition-all group cursor-pointer">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
                    <Upload className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-sm">Upload</p>
                    <p className="text-[10px] opacity-50">From gallery</p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <p className="text-center text-[10px] opacity-40">
                Supports receipts, invoices, and bills in English & Hindi
              </p>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
