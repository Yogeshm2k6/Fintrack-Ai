import { useEffect, useState, useCallback } from "react";
import { registerSmsListener, unregisterSmsListener } from "../services/smsService";
import { saveTransaction, removeTransaction } from "../services/storageService";
import { Calendar, Tag, X, Check, ChevronDown, Pencil } from "lucide-react";

const EXPENSE_CATEGORIES = [
  { id: "food", label: "🍔 Food", color: "#FF6B6B" },
  { id: "travel", label: "✈️ Travel", color: "#4ECDC4" },
  { id: "bills", label: "📄 Bills", color: "#45B7D1" },
  { id: "recharge", label: "📱 Recharge", color: "#96CEB4" },
  { id: "shopping", label: "🛍️ Shopping", color: "#DDA0DD" },
  { id: "health", label: "🏥 Health", color: "#98D8C8" },
  { id: "entertainment", label: "🎬 Entertainment", color: "#F7DC6F" },
  { id: "grocery", label: "🛒 Grocery", color: "#82E0AA" },
  { id: "fuel", label: "⛽ Fuel", color: "#F0B27A" },
  { id: "emi", label: "🏦 EMI/Loan", color: "#AED6F1" },
  { id: "education", label: "📚 Education", color: "#D7BDE2" },
  { id: "other", label: "📦 Other", color: "#BDC3C7" },
];

interface ExpenseItem {
  id: number;
  message: string;
  amount: number;
  merchant: string;
  category: string;
  date: string;
  reason: string;
  type: 'expense' | 'income';
  selected: boolean;
}

const SMS_CACHE_KEY = "fintrack_sms_cache_v2";

function loadCachedItems(): ExpenseItem[] {
  try {
    const raw = localStorage.getItem(SMS_CACHE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ExpenseItem[];
  } catch {
    return [];
  }
}

function saveCachedItems(items: ExpenseItem[]) {
  try {
    localStorage.setItem(SMS_CACHE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error("Failed to cache SMS items", e);
  }
}

function messageHash(msg: string): string {
  return msg.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 120);
}

/** Auto-detect category from SMS text */
function detectCategory(msg: string): string {
  const lower = msg.toLowerCase();
  if (/zomato|swiggy|restaurant|cafe|food|dominos|pizza|mcdonald|burger|kfc/i.test(lower)) return "food";
  if (/uber|ola|cab|taxi|train|irctc|flight|travel|makemytrip|goibibo/i.test(lower)) return "travel";
  if (/electricity|bill|broadband|wifi|gas|water|rent|maintenance/i.test(lower)) return "bills";
  if (/recharge|jio|airtel|vi|bsnl|prepaid|postpaid|mobile/i.test(lower)) return "recharge";
  if (/amazon|flipkart|myntra|ajio|shopping|retail/i.test(lower)) return "shopping";
  if (/hospital|pharmacy|medical|doctor|clinic|health|apollo|medicine/i.test(lower)) return "health";
  if (/netflix|hotstar|prime|movie|theatre|spotify|gaming/i.test(lower)) return "entertainment";
  if (/grocery|bigbasket|blinkit|zepto|instamart|dmart/i.test(lower)) return "grocery";
  if (/fuel|petrol|diesel|hp|indian oil|bharat|shell/i.test(lower)) return "fuel";
  if (/emi|loan|installment|hdfc|icici|sbi|axis|bank/i.test(lower)) return "emi";
  if (/school|college|tuition|course|udemy|unacademy|education/i.test(lower)) return "education";
  return "other";
}

/** Detect whether SMS is a credit (income) or debit (expense) */
function detectType(msg: string): 'expense' | 'income' {
  const lower = msg.toLowerCase();
  // Credit keywords
  if (/credited|received|credit|deposited|refund|cashback|reversed|cr\.?\b/i.test(lower)) return "income";
  // Debit keywords (or default)
  // debited, spent, paid, withdrawn, purchase, debit, dr
  return "expense";
}

/** Extract date from SMS text */
function extractDate(msg: string): string {
  // Try patterns: dd/mm/yy, dd-mm-yy, dd/mm/yyyy, dd-mm-yyyy, dd MMM yyyy
  const datePatterns = [
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
    /(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+(\d{2,4})/i,
  ];
  for (const pattern of datePatterns) {
    const match = msg.match(pattern);
    if (match) {
      try {
        const parsed = new Date(match[0]);
        if (!isNaN(parsed.getTime())) return parsed.toISOString();
      } catch { /* continue */ }
    }
  }
  return new Date().toISOString();
}

/** Extract reason/description from SMS */
function extractReason(msg: string): string {
  // Try to find purpose: "for", "towards", "via", "at"
  const forMatch = msg.match(/(?:for|towards)\s+([A-Za-z0-9\s&.'-]+?)(?:\s+on|\s+ref|\s+via|\.|,|$)/i);
  if (forMatch) return forMatch[1].trim();
  
  const atMatch = msg.match(/at\s+([A-Za-z0-9\s&.'-]+?)(?:\s+on|\s+ref|\s+via|\.|,|$)/i);
  if (atMatch) return atMatch[1].trim();

  const toMatch = msg.match(/(?:to|from)\s+([A-Za-z0-9\s&.'-]+?)(?:\s+on|\s+ref|\s+via|\s+a\/c|\.|,|$)/i);
  if (toMatch) return toMatch[1].trim();

  return "";
}

export default function MessagesScreen() {
  const [items, setItems] = useState<ExpenseItem[]>(() => loadCachedItems());
  const [isLoading, setIsLoading] = useState(true);
  const [editingItem, setEditingItem] = useState<ExpenseItem | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editReason, setEditReason] = useState("");
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const parseSMS = useCallback((msg: string) => {
    const amountMatch = msg.match(/(₹|Rs\.?\s?|INR\s?)([0-9,]+\.?[0-9]*)/i);
    const amount = amountMatch ? parseFloat(amountMatch[2].replace(/,/g, "")) : 0;

    let merchant = "Unknown";
    const atMatch = msg.match(/at\s+([A-Za-z0-9\s&.'-]+?)(?:\s+on|\s+ref|\s+via|\.|$)/i);
    const toMatch = msg.match(/(?:to|from)\s+([A-Za-z0-9\s&.'-]+?)(?:\s+on|\s+ref|\s+via|\s+a\/c|\.|$)/i);
    const vpaMatch = msg.match(/(?:VPA|UPI)\s+([a-zA-Z0-9@._-]+)/i);

    if (atMatch) merchant = atMatch[1].trim();
    else if (toMatch) merchant = toMatch[1].trim();
    else if (vpaMatch) merchant = vpaMatch[1].trim();

    const category = detectCategory(msg);
    const date = extractDate(msg);
    const reason = extractReason(msg);
    const type = detectType(msg);

    return { amount, merchant, category, date, reason, type };
  }, []);

  useEffect(() => {
    const handler = (messages: string[]) => {
      setIsLoading(false);
      setItems(prev => {
        const existingHashes = new Set(prev.map(i => messageHash(i.message)));
        const newItems: ExpenseItem[] = [];
        for (const msg of messages) {
          const hash = messageHash(msg);
          if (existingHashes.has(hash)) continue;
          existingHashes.add(hash);

          const data = parseSMS(msg);
          const item: ExpenseItem = {
            id: Date.now() + Math.random() * 10000,
            message: msg,
            amount: data.amount,
            merchant: data.merchant,
            category: data.category,
            date: data.date,
            reason: data.reason,
            type: data.type,
            selected: true,
          };
          newItems.push(item);

          // Auto-save to storage so "Added" actually persists
          if (item.amount > 0) {
            saveTransaction({
              id: item.id,
              amount: item.type === 'income' ? item.amount : item.amount,
              merchant: item.merchant,
              category: item.category,
              date: item.date,
              notes: item.message,
              type: item.type,
            });
          }
        }
        const merged = [...newItems, ...prev];
        saveCachedItems(merged);
        return merged;
      });
    };

    registerSmsListener(handler);
    const timeout = setTimeout(() => setIsLoading(false), 4000);
    const onCleared = () => { setItems([]); saveCachedItems([]); };
    window.addEventListener("fintrack:cleared", onCleared);

    return () => {
      unregisterSmsListener(handler);
      clearTimeout(timeout);
      window.removeEventListener("fintrack:cleared", onCleared);
    };
  }, [parseSMS]);

  const toggleItem = (id: number) => {
    setItems(prev => {
      const updated = prev.map(i => {
        if (i.id !== id) return i;
        const next = { ...i, selected: !i.selected };
        if (next.selected) {
          saveTransaction({
            id: next.id,
            amount: next.amount,
            merchant: next.merchant,
            category: next.category,
            date: next.date,
            notes: next.message,
            type: next.type,
          });
        } else {
          removeTransaction(next.id);
        }
        return next;
      });
      saveCachedItems(updated);
      return updated;
    });
  };

  const openEditModal = (item: ExpenseItem) => {
    setEditingItem(item);
    setEditCategory(item.category);
    setEditDate(new Date(item.date).toISOString().split("T")[0]);
    setEditReason(item.reason || "");
    setShowCategoryPicker(false);
  };

  const saveEdit = () => {
    if (!editingItem) return;
    setItems(prev => {
      const updated = prev.map(i => {
        if (i.id !== editingItem.id) return i;
        const next = { ...i, category: editCategory, date: new Date(editDate).toISOString(), reason: editReason };
        if (next.selected) {
          saveTransaction({
            id: next.id,
            amount: next.amount,
            merchant: next.merchant,
            category: next.category,
            date: next.date,
            notes: next.message,
            type: next.type,
          });
        }
        return next;
      });
      saveCachedItems(updated);
      return updated;
    });
    setEditingItem(null);
  };

  const getCategoryInfo = (id: string) => EXPENSE_CATEGORIES.find(c => c.id === id) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "Today";
    }
  };

  return (
    <div className="p-4 relative">
      <h2 className="text-lg font-bold mb-1">📩 Financial Transactions</h2>
      <p className="text-xs opacity-60 mb-4">Auto-detected from your SMS inbox • Tap ✏️ to edit</p>

      {isLoading && items.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 opacity-60">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-3"></div>
          <p className="text-sm">Reading messages…</p>
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 opacity-50">
          <p className="text-4xl mb-3">📭</p>
          <p className="text-sm font-semibold">No financial messages found</p>
          <p className="text-xs mt-1 text-center max-w-[250px]">
            Make sure SMS permissions are granted and you have bank/UPI transaction messages in your inbox.
          </p>
        </div>
      )}

      <div className="space-y-3 pb-6">
        {items.map(item => {
          const catInfo = getCategoryInfo(item.category);
          return (
            <div key={item.id} className="bg-surface-container-low rounded-2xl overflow-hidden border border-outline-variant/10">
              {/* Main Row */}
              <div className="p-4 flex items-start gap-3">
                {/* Category Icon */}
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0 mt-0.5"
                  style={{ backgroundColor: catInfo.color + "20" }}
                >
                  {catInfo.label.split(" ")[0]}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-bold text-sm truncate">{item.merchant}</p>
                    <p className={`font-bold text-sm shrink-0 ml-2 ${item.type === 'income' ? 'text-green-600' : 'text-red-500'}`}>
                      {item.type === 'income' ? '+' : '-'}₹{item.amount.toLocaleString("en-IN")}
                    </p>
                  </div>

                  {/* Category & Type Tags */}
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: catInfo.color + "20", color: catInfo.color }}
                    >
                      {catInfo.label}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      item.type === 'income'
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                    }`}>
                      {item.type === 'income' ? '↓ Credit' : '↑ Debit'}
                    </span>
                  </div>

                  {/* Date & Reason Row */}
                  <div className="flex items-center gap-3 text-[11px] opacity-60">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(item.date)}
                    </span>
                    {item.reason && (
                      <span className="flex items-center gap-1 truncate">
                        <Tag className="w-3 h-3" />
                        {item.reason}
                      </span>
                    )}
                  </div>

                  {/* Original SMS (collapsed) */}
                  <p className="text-[10px] opacity-40 mt-1 line-clamp-1">{item.message}</p>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex border-t border-outline-variant/10">
                <button
                  onClick={() => openEditModal(item)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-primary hover:bg-primary/5 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <div className="w-px bg-outline-variant/10"></div>
                <button
                  onClick={() => toggleItem(item.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold transition-colors ${
                    item.selected
                      ? "text-green-600 hover:bg-green-50"
                      : "text-red-500 hover:bg-red-50"
                  }`}
                >
                  {item.selected ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Added
                    </>
                  ) : (
                    <>
                      <X className="w-3.5 h-3.5" />
                      Removed
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ──────── Edit Modal ──────── */}
      {editingItem && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setEditingItem(null)}
          ></div>

          {/* Sheet */}
          <div className="relative w-full max-w-lg bg-surface rounded-t-3xl p-6 pb-10 shadow-2xl animate-slide-up">
            {/* Handle */}
            <div className="w-10 h-1 bg-outline-variant/40 rounded-full mx-auto mb-5"></div>

            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Edit Transaction</h3>
              <button onClick={() => setEditingItem(null)} className="p-2 rounded-full hover:bg-surface-container">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Merchant & Amount (read-only) */}
            <div className="flex items-center justify-between mb-6 p-4 bg-surface-container-low rounded-xl">
              <div>
                <p className="text-xs opacity-50 mb-0.5">Merchant</p>
                <p className="font-bold">{editingItem.merchant}</p>
              </div>
              <div className="text-right">
                <p className="text-xs opacity-50 mb-0.5">Amount</p>
                <p className="font-bold text-lg">₹{editingItem.amount.toLocaleString("en-IN")}</p>
              </div>
            </div>

            {/* Category Picker */}
            <div className="mb-5">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">
                Expense Category
              </label>
              <button
                onClick={() => setShowCategoryPicker(!showCategoryPicker)}
                className="w-full flex items-center justify-between p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20"
              >
                <span className="font-semibold">{getCategoryInfo(editCategory).label}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${showCategoryPicker ? "rotate-180" : ""}`} />
              </button>

              {showCategoryPicker && (
                <div className="mt-2 grid grid-cols-3 gap-2 p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 max-h-48 overflow-y-auto">
                  {EXPENSE_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => { setEditCategory(cat.id); setShowCategoryPicker(false); }}
                      className={`text-xs font-bold py-2.5 px-2 rounded-lg text-center transition-all ${
                        editCategory === cat.id
                          ? "ring-2 ring-primary scale-105"
                          : "hover:bg-surface-container"
                      }`}
                      style={{
                        backgroundColor: editCategory === cat.id ? cat.color + "25" : undefined,
                      }}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Date Picker */}
            <div className="mb-5">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">
                Transaction Date
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
                <input
                  type="date"
                  value={editDate}
                  onChange={e => setEditDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20 text-on-surface font-semibold outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {/* Reason / Notes */}
            <div className="mb-6">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">
                Reason / Description
              </label>
              <input
                type="text"
                value={editReason}
                onChange={e => setEditReason(e.target.value)}
                placeholder="e.g. Dinner with friends, Monthly recharge..."
                className="w-full px-4 py-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20 text-on-surface font-medium outline-none focus:ring-2 focus:ring-primary placeholder:opacity-40"
              />
            </div>

            {/* Save Button */}
            <button
              onClick={saveEdit}
              className="w-full py-4 bg-primary text-on-primary font-bold rounded-xl shadow-lg hover:opacity-90 transition-all active:scale-[0.98]"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
