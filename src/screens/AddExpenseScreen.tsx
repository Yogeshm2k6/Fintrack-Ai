import { useState, useEffect, useRef } from 'react';
import { registerSmsListener, unregisterSmsListener } from '../services/smsService';
import { Utensils, ShoppingBag, Stethoscope, Film, Car, Receipt, ShoppingCart, LayoutGrid, Calendar, Sparkles, ArrowRight, MessageSquare, Camera as CameraIcon } from 'lucide-react';
import { saveTransaction } from '../services/storageService';
import { GoogleGenAI } from '@google/genai';
import { CURRENCIES } from '../App';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';

const categories = [
  { id: 'food', icon: Utensils, label: 'Food' },
  { id: 'retail', icon: ShoppingBag, label: 'Retail' },
  { id: 'health', icon: Stethoscope, label: 'Health' },
  { id: 'leisure', icon: Film, label: 'Leisure' },
  { id: 'travel', icon: Car, label: 'Travel' },
  { id: 'bills', icon: Receipt, label: 'Bills' },
  { id: 'grocery', icon: ShoppingCart, label: 'Grocery' },
  { id: 'other', icon: LayoutGrid, label: 'Other' },
];

interface AddExpenseScreenProps {
  currency: typeof CURRENCIES[0];
}

export default function AddExpenseScreen({ currency }: AddExpenseScreenProps) {
  const [amount, setAmount] = useState('');
  const [activeCategory, setActiveCategory] = useState('food');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  
  const [showSmsParser, setShowSmsParser] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState('');

  interface SmsItem {
    id: number;
    message: string;
    amount: number;
    merchant: string;
    category: string;
    selected: boolean;
  }

  const [smsList, setSmsList] = useState<SmsItem[]>([]);

  const handleParseSms = async (textToParse: string = smsText) => {
    if (!textToParse.trim()) return;
    setIsParsing(true);
    setParseError('');
    setSmsText(textToParse);
    setShowSmsParser(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
      const prompt = `Extract expense details from this SMS. Return ONLY a valid JSON object (no markdown, no backticks) with these keys:
      - amount: number (the absolute amount spent, e.g. 150.50)
      - merchant: string (the name of the store, person, or service)
      - category: string (must be exactly one of: 'food', 'retail', 'health', 'leisure', 'travel', 'bills', 'grocery', 'other')
      - date: string (must be in 'YYYY-MM-DD' format, use today if not specified)
      
      SMS: "${textToParse}"`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });
      
      const cleanText = (response.text || '{}').replace(/```json\n?|\n?```/g, '').trim();
      const data = JSON.parse(cleanText);
      
      if (data.amount) setAmount(data.amount.toString());
      if (data.category && categories.some(c => c.id === data.category)) {
        setActiveCategory(data.category);
      }
      if (data.merchant) setNotes(data.merchant);
      if (data.date) setDate(data.date);
      
      setShowSmsParser(false);
      setSmsText('');
    } catch (error) {
      console.error("Failed to parse SMS", error);
      setParseError("Could not parse the SMS. Please check the text and try again.");
    } finally {
      setIsParsing(false);
    }
  };

  const parseSMSOffline = (message: string) => {
    const amountMatch = message.match(/(₹|Rs\.?|INR)\s?([0-9,]+\.?[0-9]*)/i);
    const amount = amountMatch ? parseFloat(amountMatch[2].replace(/,/g, '')) : 0;

    let merchant = "Unknown";
    const merchantMatch = message.match(/at\s([A-Za-z0-9\s]+)/i);
    if (merchantMatch) merchant = merchantMatch[1].trim();

    let category = "other";
    if (/zomato|swiggy|restaurant|cafe/i.test(message)) category = "food";
    else if (/amazon|flipkart/i.test(message)) category = "retail";
    else if (/uber|ola|fuel|petrol/i.test(message)) category = "travel";
    else if (/electricity|bill|recharge/i.test(message)) category = "bills";

    return { amount, merchant, category };
  };

  // Register global SMS listener (from services/smsService)
  useEffect(() => {
    const handler = (messages: string[]) => {
      if (!messages || messages.length === 0) return;
      const msg = messages[0]; // take latest
      const data = parseSMSOffline(msg);

      if (data.amount) setAmount(data.amount.toString());
      if (data.merchant) setNotes(data.merchant);
      if (data.category) setActiveCategory(data.category);
    };

    registerSmsListener(handler);
    return () => unregisterSmsListener(handler);
  }, []);

  // Auto-add selected parsed SMS items (placeholder for saving to DB or state)
  useEffect(() => {
    smsList.forEach(item => {
      if (item.selected && item.amount > 0) {
        console.log("Auto adding expense:", item);

        // Here you can: save to database OR update global state
      }
    });
  }, [smsList]);

  const processImageWithAI = async (dataUrl: string) => {
    setIsParsing(true);
    setParseError('');
    try {
      // Basic compression
      const compressed = await new Promise<string>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ratio = Math.min(1, 800 / img.width);
          canvas.width = img.width * ratio;
          canvas.height = img.height * ratio;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });

      const base64Match = compressed.match(/^data:image\/(\w+);base64,(.+)$/);
      if (!base64Match) throw new Error('Invalid image data');
      
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{
          role: 'user',
          parts: [
            { inlineData: { mimeType: `image/${base64Match[1]}`, data: base64Match[2] } },
            { text: 'Extract: amount (number), merchant (string), category (food/retail/health/leisure/travel/bills/grocery/other). Return JSON only.' },
          ],
        }],
        config: { responseMimeType: 'application/json' },
      });
      
      const cleanText = (response.text || '{}').replace(/```json\n?|\n?```/g, '').trim();
      const data = JSON.parse(cleanText);
      if (data.amount) setAmount(data.amount.toString());
      if (data.merchant) setNotes(data.merchant);
      if (data.category && categories.some(c => c.id === data.category)) setActiveCategory(data.category);
    } catch (err: any) {
      console.error('AI extraction failed', err);
      setParseError(`AI Error: ${err?.message || String(err)}`);
    } finally {
      setIsParsing(false);
    }
  };

  return (
    <main className="max-w-xl mx-auto px-6 pt-8 pb-32">
      {/* SMS Parser Toggle */}
      <div className="mb-8 flex justify-end">
        <button 
          onClick={() => setShowSmsParser(!showSmsParser)}
          className="flex items-center gap-2 px-4 py-2 bg-secondary-container/30 text-secondary rounded-full font-label text-xs font-bold uppercase tracking-wider hover:bg-secondary-container/50 transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          {showSmsParser ? 'Manual Entry' : 'Auto-fill from SMS'}
        </button>
      </div>

      {showSmsParser && (
        <section className="mb-10 p-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm">
          <h3 className="font-headline font-bold text-on-surface mb-2">Paste Bank SMS</h3>
          <p className="text-xs text-on-surface-variant mb-4 font-body">Paste your transaction SMS below and AI will automatically extract the amount, category, and merchant.</p>
          <textarea
            value={smsText}
            onChange={(e) => setSmsText(e.target.value)}
            placeholder={`e.g. Spent ${currency.symbol}45.50 at Starbucks on 10/23/23 via card ending 1234`}
            className="w-full bg-surface-container-low border-none rounded-xl p-4 text-on-surface font-body focus:ring-2 focus:ring-secondary shadow-inner resize-none outline-none mb-4"
            rows={4}
          />
          <div className="mb-4">
            <label className="block text-[11px] font-semibold mb-2">Scan Bill (Camera)</label>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  try {
                    const photo = await CapCamera.getPhoto({ quality: 80, resultType: CameraResultType.DataUrl, source: CameraSource.Camera });
                    if (photo && photo.dataUrl) processImageWithAI(photo.dataUrl);
                  } catch (err) {
                    console.warn('Capacitor Camera failed, using fallback', err);
                    // Fallback: trigger hidden file input with capture
                    const fallbackInput = document.getElementById('camera-fallback-add') as HTMLInputElement;
                    if (fallbackInput) fallbackInput.click();
                  }
                }}
                className="px-4 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <CameraIcon className="w-4 h-4" />
                Capture Bill
              </button>
              {/* Hidden camera fallback */}
              <input
                id="camera-fallback-add"
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => processImageWithAI(String(reader.result));
                  reader.readAsDataURL(file);
                }}
              />
              <input
                type="file"
                accept="image/*"
                className="text-xs"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => processImageWithAI(String(reader.result));
                  reader.readAsDataURL(file);
                }}
              />
            </div>
          </div>
          {parseError && <p className="text-red-500 text-xs mb-4 font-bold">{parseError}</p>}
          <button 
            onClick={() => handleParseSms(smsText)}
            disabled={isParsing || !smsText.trim()}
            className="w-full bg-secondary text-on-secondary font-headline font-bold py-3 rounded-xl hover:bg-secondary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isParsing ? (
              <span className="animate-pulse">Parsing SMS...</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Extract Details</span>
              </>
            )}
          </button>
        </section>
      )}

      {smsList.length > 0 && (
        <section className="mb-8">
          <h3 className="font-bold mb-4">Detected Transactions</h3>

          <div className="space-y-3">
            {smsList.map(item => (
              <div key={item.id} className="p-4 bg-surface-container-low rounded-xl flex justify-between items-center">

                <div>
                  <p className="text-sm font-semibold">{item.merchant}</p>
                  <p className="text-xs opacity-70">{item.message.slice(0, 40)}...</p>
                  <p className="text-sm font-bold">{currency.symbol}{item.amount}</p>
                </div>

                <button
                  onClick={() => {
                    setSmsList(prev =>
                      prev.map(i =>
                        i.id === item.id ? { ...i, selected: !i.selected } : i
                      )
                    );
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-bold ${
                    item.selected ? 'bg-green-500 text-white' : 'bg-gray-300'
                  }`}
                >
                  {item.selected ? "✔ Added" : "Add"}
                </button>

              </div>
            ))}
          </div>
        </section>
      )}

      {/* Amount Input Section */}
      <section className="mb-12 text-center">
        <label className="block font-label text-[10px] font-medium uppercase tracking-[0.1em] text-outline mb-2">Transaction Amount</label>
        <div className="flex items-center justify-center gap-2">
          <span className="text-3xl font-headline font-extrabold text-primary-container">{currency.symbol}</span>
          <input 
            autoFocus={!showSmsParser}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full max-w-[240px] text-6xl font-headline font-extrabold text-primary border-none bg-transparent focus:ring-0 text-center placeholder:text-surface-variant outline-none" 
            placeholder="0.00" 
            type="number" 
            step="0.01"
          />
        </div>
      </section>

      {/* Category Grid */}
      <section className="mb-10">
        <h2 className="font-headline font-bold text-lg mb-6 text-on-surface">Select Category</h2>
        <div className="grid grid-cols-4 gap-4">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button 
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`flex flex-col items-center gap-3 p-4 rounded-xl transition-colors ${
                  isActive 
                    ? 'bg-primary-container/20 text-primary' 
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                <div className={`w-12 h-12 flex items-center justify-center rounded-full shadow-sm ${
                  isActive ? 'bg-white' : 'bg-surface-container-lowest'
                }`}>
                  <Icon className={isActive ? 'text-primary' : ''} />
                </div>
                <span className="font-label text-[11px] font-semibold uppercase tracking-wider">{cat.label}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Form Fields */}
      <section className="space-y-6">
        <div className="group">
          <label className="block font-label text-[11px] font-semibold uppercase tracking-wider text-outline mb-2">Date of Transaction</label>
          <div className="relative flex items-center">
            <Calendar className="absolute left-4 text-on-surface-variant w-5 h-5" />
            <input 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-surface-container-lowest border-none rounded-xl py-4 pl-12 pr-4 text-on-surface font-body focus:ring-2 focus:ring-primary-container shadow-sm outline-none" 
              type="date" 
            />
          </div>
        </div>

        <div>
          <label className="block font-label text-[11px] font-semibold uppercase tracking-wider text-outline mb-2">Additional Notes</label>
          <div className="relative">
            <textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-surface-container-lowest border-none rounded-xl p-4 text-on-surface font-body focus:ring-2 focus:ring-primary-container shadow-sm resize-none outline-none" 
              placeholder="What was this for?" 
              rows={3}
            ></textarea>
          </div>
        </div>
      </section>

      {/* AI Insight */}
      <div className="mt-8 p-5 rounded-xl bg-gradient-to-br from-primary to-primary-container text-on-primary shadow-lg">
        <div className="flex items-start gap-4">
          <div className="bg-white/10 p-2 rounded-lg backdrop-blur-sm">
            <Sparkles className="w-5 h-5 text-secondary-container" />
          </div>
          <div>
            <h4 className="font-headline font-bold text-sm text-white">Intelligence Suggestion</h4>
            <p className="font-body text-xs text-white/80 mt-1 leading-relaxed">
              This seems like your weekly dinner outing. Based on your trend, you have {currency.symbol}42.00 remaining in your Food budget.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 w-full px-6 pb-8 pt-4 bg-gradient-to-t from-surface via-surface/90 to-transparent" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}>
        <button
          onClick={() => {
            const tx = {
              id: Date.now(),
              amount: parseFloat(amount) || 0,
              merchant: notes || '',
              category: activeCategory || 'other',
                  // normalize date: prefer an ISO string; if user-entered date fails parsing, use now
                  date: (() => {
                    const parsed = new Date(date || '');
                    return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
                  })(),
              notes,
              type: 'expense' as const,
            };
            saveTransaction(tx);
            // simple feedback
            alert('Expense saved');
          }}
          className="w-full bg-primary text-on-primary font-headline font-bold py-5 rounded-xl shadow-[0_8px_32px_rgba(0,26,72,0.15)] hover:bg-primary-container transition-all active:scale-[0.98] duration-150 flex items-center justify-center gap-2"
        >
          <span>Save Expense</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </main>
  );
}
