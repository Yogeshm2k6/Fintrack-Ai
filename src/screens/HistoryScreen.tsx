import { useState, useEffect } from 'react';
import { Search, ShoppingBag, Fuel, Utensils, PlaySquare, Banknote, Pencil, X, Calendar, ChevronDown, Check, Trash2 } from 'lucide-react';
import { CURRENCIES } from '../App';
import { getTransactions, saveTransaction, removeTransaction, type Transaction } from '../services/storageService';

const CATEGORIES = [
  { id: 'food', label: '🍔 Food' },
  { id: 'travel', label: '✈️ Travel' },
  { id: 'bills', label: '📄 Bills' },
  { id: 'recharge', label: '📱 Recharge' },
  { id: 'shopping', label: '🛍️ Shopping' },
  { id: 'health', label: '🏥 Health' },
  { id: 'entertainment', label: '🎬 Entertainment' },
  { id: 'grocery', label: '🛒 Grocery' },
  { id: 'fuel', label: '⛽ Fuel' },
  { id: 'emi', label: '🏦 EMI/Loan' },
  { id: 'education', label: '📚 Education' },
  { id: 'retail', label: '🏪 Retail' },
  { id: 'leisure', label: '🎮 Leisure' },
  { id: 'salary', label: '💰 Salary' },
  { id: 'freelance', label: '💻 Freelance' },
  { id: 'subscription', label: '📺 Subscription' },
  { id: 'other', label: '📦 Other' },
];

const TYPES = [
  { id: 'expense', label: 'Expense', color: 'text-red-500 bg-red-50 dark:bg-red-900/20' },
  { id: 'income', label: 'Income', color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
  { id: 'subscription', label: 'Subscription', color: 'text-violet-500 bg-violet-50 dark:bg-violet-900/20' },
];

const getCategoryEmoji = (cat: string) => {
  const found = CATEGORIES.find(c => c.id === cat.toLowerCase());
  return found ? found.label.split(' ')[0] : '💳';
};

const getIconForCategory = (cat: string) => {
  const lower = (cat || '').toLowerCase();
  if (/food|restaurant|cafe/.test(lower)) return Utensils;
  if (/transport|travel|fuel|petrol/.test(lower)) return Fuel;
  if (/income|salary|freelance/.test(lower)) return Banknote;
  if (/subscription|netflix|spotify/.test(lower)) return PlaySquare;
  return ShoppingBag;
};

interface MappedTransaction {
  id: number;
  raw: Transaction;
  name: string;
  merchant: string;
  category: string;
  amount: number;
  dateGroup: string;
  dateSubtext: string;
  date: Date;
  type: 'expense' | 'income' | 'subscription';
}

const mapStored = (txs: Transaction[]): MappedTransaction[] => {
  return txs.map(t => {
    const amount = Number(t.amount) || 0;
    const dateObj = new Date(t.date || Date.now());
    const now = new Date();
    const dateGroup = dateObj.toDateString() === now.toDateString() ? 'Today'
      : (new Date(now.getTime() - 86400000)).toDateString() === dateObj.toDateString() ? 'Yesterday'
      : dateObj.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
    const dateSubtext = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    let type: 'expense' | 'income' | 'subscription' = t.type || (amount > 0 ? 'income' : 'expense');

    return {
      id: t.id,
      raw: t,
      name: t.merchant || (t.notes ? t.notes.slice(0, 20) : 'Transaction'),
      merchant: t.merchant || t.notes || '',
      category: t.category || 'other',
      amount,
      dateGroup,
      dateSubtext,
      date: dateObj,
      type,
    };
  });
};

interface HistoryScreenProps {
  currency: typeof CURRENCIES[0];
}

export default function HistoryScreen({ currency }: HistoryScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [allTransactions, setAllTransactions] = useState<MappedTransaction[]>([]);
  const [editingTx, setEditingTx] = useState<MappedTransaction | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editType, setEditType] = useState<'expense' | 'income' | 'subscription'>('expense');
  const [editDate, setEditDate] = useState('');
  const [editMerchant, setEditMerchant] = useState('');
  const [showCatPicker, setShowCatPicker] = useState(false);

  const loadTx = () => {
    const tx = getTransactions();
    setAllTransactions(mapStored(tx));
  };

  useEffect(() => { loadTx(); }, []);
  useEffect(() => {
    const onUpdated = () => loadTx();
    const onCleared = () => setAllTransactions([]);
    window.addEventListener('fintrack:updated', onUpdated);
    window.addEventListener('fintrack:cleared', onCleared);
    return () => {
      window.removeEventListener('fintrack:updated', onUpdated);
      window.removeEventListener('fintrack:cleared', onCleared);
    };
  }, []);

  const filters = ['All', 'Expenses', 'Income', 'Subscriptions'];

  const filteredTransactions = allTransactions.filter(t => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter =
      activeFilter === 'All' ? true :
      activeFilter === 'Expenses' ? t.type === 'expense' :
      activeFilter === 'Income' ? t.type === 'income' :
      activeFilter === 'Subscriptions' ? t.type === 'subscription' : true;

    return matchesSearch && matchesFilter;
  });

  const groupedTransactions = filteredTransactions.reduce((acc, transaction) => {
    if (!acc[transaction.dateGroup]) {
      acc[transaction.dateGroup] = { subtext: transaction.dateSubtext, transactions: [] };
    }
    acc[transaction.dateGroup].transactions.push(transaction);
    return acc;
  }, {} as Record<string, { subtext: string; transactions: MappedTransaction[] }>);

  const openEdit = (tx: MappedTransaction) => {
    setEditingTx(tx);
    setEditAmount(Math.abs(tx.amount).toString());
    setEditCategory(tx.category);
    setEditType(tx.type);
    setEditDate(tx.date.toISOString().split('T')[0]);
    setEditMerchant(tx.name);
    setShowCatPicker(false);
  };

  const handleSaveEdit = () => {
    if (!editingTx) return;
    const amt = parseFloat(editAmount) || 0;
    const finalAmount = editType === 'income' ? Math.abs(amt) : -Math.abs(amt);

    saveTransaction({
      ...editingTx.raw,
      amount: finalAmount,
      category: editCategory,
      type: editType,
      date: new Date(editDate).toISOString(),
      merchant: editMerchant,
    });
    setEditingTx(null);
    loadTx();
  };

  const handleDelete = () => {
    if (!editingTx) return;
    if (confirm('Delete this transaction?')) {
      removeTransaction(editingTx.id);
      setEditingTx(null);
      loadTx();
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'income': return 'text-green-600';
      case 'subscription': return 'text-violet-500';
      default: return 'text-red-500';
    }
  };

  const getTypeBadge = (type: string) => {
    const t = TYPES.find(x => x.id === type);
    return t || TYPES[0];
  };

  return (
    <main className="px-5 pt-2 pb-32">
      {/* Search & Filters */}
      <section className="mb-6 space-y-3">
        <div className="relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-outline-variant w-5 h-5" />
          <input
            className="w-full pl-12 pr-4 py-3.5 bg-surface-container-lowest border-none rounded-2xl shadow-sm focus:ring-2 focus:ring-primary/30 transition-all placeholder:text-outline-variant outline-none text-sm"
            placeholder="Search transactions..."
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {filters.map(filter => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 ${
                activeFilter === filter
                  ? 'bg-primary text-on-primary shadow-sm scale-105'
                  : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </section>

      {/* Transaction List */}
      <div className="space-y-8">
        {Object.keys(groupedTransactions).length === 0 ? (
          <div className="text-center py-16 opacity-40">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-semibold text-sm">No transactions found</p>
          </div>
        ) : (
          Object.entries(groupedTransactions).map(([dateGroup, data]) => (
            <section key={dateGroup}>
              <div className="flex justify-between items-end mb-3 border-b border-outline-variant/10 pb-2">
                <h2 className="font-bold text-base text-on-surface">{dateGroup}</h2>
                <span className="text-[10px] font-bold uppercase tracking-wider text-outline">{data.subtext}</span>
              </div>
              <div className="space-y-2">
                {data.transactions.map((transaction) => {
                  const Icon = getIconForCategory(transaction.category);
                  const isIncome = transaction.type === 'income';
                  const isSub = transaction.type === 'subscription';
                  const formattedAmount = `${isIncome ? '+' : '-'} ${currency.symbol}${Math.abs(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
                  const typeBadge = getTypeBadge(transaction.type);

                  return (
                    <div
                      key={transaction.id}
                      onClick={() => openEdit(transaction)}
                      className={`flex items-center justify-between p-3.5 rounded-2xl transition-colors duration-200 cursor-pointer active:scale-[0.98] border-l-4 ${
                        isIncome ? 'border-l-green-500 bg-surface-container-lowest hover:bg-green-50/30 dark:hover:bg-green-900/10'
                        : isSub ? 'border-l-violet-500 bg-surface-container-lowest hover:bg-violet-50/30 dark:hover:bg-violet-900/10'
                        : 'border-l-red-400 bg-surface-container-lowest hover:bg-red-50/30 dark:hover:bg-red-900/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className={`w-11 h-11 flex items-center justify-center rounded-xl text-lg shrink-0 ${
                          isIncome ? 'bg-green-50 dark:bg-green-900/20' : isSub ? 'bg-violet-50 dark:bg-violet-900/20' : 'bg-red-50 dark:bg-red-900/20'
                        }`}>
                          {getCategoryEmoji(transaction.category)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-on-surface text-sm truncate">{transaction.name}</h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${typeBadge.color}`}>
                              {typeBadge.label}
                            </span>
                            <span className="text-[10px] text-on-surface-variant">
                              {transaction.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`font-bold text-sm ${getTypeColor(transaction.type)}`}>
                          {formattedAmount}
                        </span>
                        <div className="p-1.5 rounded-lg text-on-surface-variant/50">
                          <Pencil className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* ── Edit Modal ── */}
      {editingTx && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setEditingTx(null)} />
          <div className="relative w-full max-w-lg bg-surface rounded-t-3xl p-6 pb-10 shadow-2xl animate-slide-up">
            <div className="w-10 h-1 bg-outline-variant/40 rounded-full mx-auto mb-5" />

            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Edit Transaction</h3>
              <div className="flex items-center gap-2">
                <button onClick={handleDelete} className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
                  <Trash2 className="w-5 h-5" />
                </button>
                <button onClick={() => setEditingTx(null)} className="p-2 rounded-full hover:bg-surface-container">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Type Selector */}
            <div className="mb-5">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">Type</label>
              <div className="grid grid-cols-3 gap-2">
                {TYPES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setEditType(t.id as any)}
                    className={`py-3 rounded-xl text-xs font-bold transition-all ${
                      editType === t.id
                        ? `${t.color} ring-2 ring-current scale-105`
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Amount */}
            <div className="mb-5">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">Amount</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-primary">{currency.symbol}</span>
                <input
                  type="number"
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
                  className="w-full pl-10 pr-4 py-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20 text-on-surface font-bold text-lg outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {/* Merchant */}
            <div className="mb-5">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">Merchant / Source</label>
              <input
                type="text"
                value={editMerchant}
                onChange={e => setEditMerchant(e.target.value)}
                className="w-full px-4 py-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20 text-on-surface font-medium outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Category */}
            <div className="mb-5">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">Category</label>
              <button
                onClick={() => setShowCatPicker(!showCatPicker)}
                className="w-full flex items-center justify-between p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/20"
              >
                <span className="font-semibold">{CATEGORIES.find(c => c.id === editCategory)?.label || editCategory}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${showCatPicker ? 'rotate-180' : ''}`} />
              </button>
              {showCatPicker && (
                <div className="mt-2 grid grid-cols-3 gap-1.5 p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 max-h-40 overflow-y-auto">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => { setEditCategory(cat.id); setShowCatPicker(false); }}
                      className={`text-[11px] font-bold py-2 px-1.5 rounded-lg text-center transition-all ${
                        editCategory === cat.id ? 'bg-primary/10 text-primary ring-1 ring-primary' : 'hover:bg-surface-container'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Date */}
            <div className="mb-6">
              <label className="block text-xs font-semibold opacity-60 mb-2 uppercase tracking-wider">Date</label>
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

            {/* Save */}
            <button
              onClick={handleSaveEdit}
              className="w-full py-4 bg-primary text-on-primary font-bold rounded-xl shadow-lg hover:opacity-90 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Check className="w-5 h-5" />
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
    </main>
  );
}
