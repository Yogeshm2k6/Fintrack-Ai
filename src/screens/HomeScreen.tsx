import { Utensils, Car, ShoppingBag, ArrowDown, ArrowUp, Smartphone, Zap, TrendingUp, TrendingDown } from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { CURRENCIES } from '../App';
import { getTransactions, getMonthlyBudget } from '../services/storageService';
import { useEffect, useState, useMemo } from 'react';

const monthLabels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

interface HomeScreenProps {
  currency: typeof CURRENCIES[0];
}

export default function HomeScreen({ currency }: HomeScreenProps) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onUpdated = () => setTick(t => t + 1);
    const onCleared = () => setTick(t => t + 1);
    window.addEventListener('fintrack:updated', onUpdated);
    window.addEventListener('fintrack:cleared', onCleared);
    return () => {
      window.removeEventListener('fintrack:updated', onUpdated);
      window.removeEventListener('fintrack:cleared', onCleared);
    };
  }, []);

  const allTx = useMemo(() => getTransactions(), [tick]);
  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const lastMonthIdx = (thisMonth + 11) % 12;
  const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

  const currentMonthName = monthLabels[thisMonth];
  const lastMonthName = monthLabels[lastMonthIdx];

  // ── Monthly totals ──
  const monthlyTotal = useMemo(() =>
    allTx
      .filter(t => {
        const d = new Date(t.date || Date.now());
        return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
      })
      .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0),
  [allTx]);

  const lastMonthTotal = useMemo(() =>
    allTx
      .filter(t => {
        const d = new Date(t.date || Date.now());
        return d.getMonth() === lastMonthIdx && d.getFullYear() === lastMonthYear;
      })
      .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0),
  [allTx]);

  const difference = monthlyTotal - lastMonthTotal;
  const percentChange = lastMonthTotal > 0 ? Math.round((difference / lastMonthTotal) * 100) : (monthlyTotal > 0 ? 100 : 0);
  const isSpendingUp = difference > 0;

  // ── Recent transactions ──
  const recent = useMemo(() => allTx.slice(0, 4), [allTx]);

  // ── Weekly chart data ──
  const lineDataState = useMemo(() => {
    const weeks: { name: string; current: number; last: number }[] = [];
    for (let i = 0; i < 4; i++) {
      const weekStart = i * 7 + 1;
      const weekEnd = i === 3 ? 31 : (i + 1) * 7;

      const currentWeek = allTx
        .filter(t => {
          const d = new Date(t.date || Date.now());
          return d.getMonth() === thisMonth && d.getFullYear() === thisYear && d.getDate() >= weekStart && d.getDate() <= weekEnd;
        })
        .reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

      const lastWeek = allTx
        .filter(t => {
          const d = new Date(t.date || Date.now());
          return d.getMonth() === lastMonthIdx && d.getFullYear() === lastMonthYear && d.getDate() >= weekStart && d.getDate() <= weekEnd;
        })
        .reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

      weeks.push({ name: `W${i + 1}`, current: Math.round(currentWeek), last: Math.round(lastWeek) });
    }
    return weeks;
  }, [allTx]);

  // ── Category quick stats (current vs last month) ──
  const categoryStats = useMemo(() => {
    const categories = [
      { id: 'food', label: 'Food', icon: Utensils, patterns: /food|restaurant|cafe|swiggy|zomato/i },
      { id: 'transport', label: 'Transport', icon: Car, patterns: /transport|travel|fuel|petrol|uber|ola|cab/i },
      { id: 'shopping', label: 'Shopping', icon: ShoppingBag, patterns: /shop|retail|amazon|flipkart|myntra/i },
      { id: 'recharge', label: 'Recharge', icon: Smartphone, patterns: /recharge|jio|airtel|vi|bsnl|mobile/i },
      { id: 'bills', label: 'Bills', icon: Zap, patterns: /bill|electricity|broadband|wifi|gas|rent/i },
    ];

    return categories.map(cat => {
      const currentAmt = allTx
        .filter(t => {
          const d = new Date(t.date || Date.now());
          const inMonth = d.getMonth() === thisMonth && d.getFullYear() === thisYear;
          const catMatch = cat.patterns.test(t.category || '') || cat.patterns.test(t.merchant || '') || cat.patterns.test(t.notes || '');
          return inMonth && catMatch;
        })
        .reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

      const lastAmt = allTx
        .filter(t => {
          const d = new Date(t.date || Date.now());
          const inMonth = d.getMonth() === lastMonthIdx && d.getFullYear() === lastMonthYear;
          const catMatch = cat.patterns.test(t.category || '') || cat.patterns.test(t.merchant || '') || cat.patterns.test(t.notes || '');
          return inMonth && catMatch;
        })
        .reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

      const diff = currentAmt - lastAmt;
      const pct = lastAmt > 0 ? Math.round((diff / lastAmt) * 100) : (currentAmt > 0 ? 100 : 0);

      return { ...cat, currentAmt: Math.round(currentAmt), lastAmt: Math.round(lastAmt), diff, pct };
    }).filter(c => c.currentAmt > 0 || c.lastAmt > 0);
  }, [allTx]);

  const budgetTarget = getMonthlyBudget();
  const progressPercent = Math.min(100, Math.round((Math.abs(monthlyTotal) / budgetTarget) * 100));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-surface-container-highest/95 backdrop-blur-md px-3 py-2 rounded-lg shadow-lg border border-outline-variant/20">
        <p className="text-[10px] font-bold mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-[10px]" style={{ color: p.color }}>
            {p.name}: {currency.symbol}{p.value?.toLocaleString()}
          </p>
        ))}
      </div>
    );
  };

  const getCategoryIcon = (category: string) => {
    const lower = (category || '').toLowerCase();
    if (/food/.test(lower)) return '🍔';
    if (/travel|transport|fuel/.test(lower)) return '🚗';
    if (/shop|retail/.test(lower)) return '🛍️';
    if (/recharge|mobile/.test(lower)) return '📱';
    if (/bill|electricity/.test(lower)) return '⚡';
    if (/health|medical/.test(lower)) return '🏥';
    if (/entertainment/.test(lower)) return '🎬';
    if (/grocery/.test(lower)) return '🛒';
    if (/fuel/.test(lower)) return '⛽';
    return '💳';
  };

  return (
    <main className="max-w-4xl mx-auto px-4 pt-4 space-y-6 pb-32">
      {/* ── AI Insight Banner ── */}
      <section className={`rounded-2xl p-4 flex gap-4 items-center ${
        isSpendingUp
          ? 'bg-red-50 dark:bg-red-900/15 border border-red-200/40 dark:border-red-800/30'
          : 'bg-green-50 dark:bg-green-900/15 border border-green-200/40 dark:border-green-800/30'
      }`}>
        <div className={`p-2.5 rounded-xl ${isSpendingUp ? 'bg-red-100 dark:bg-red-900/30 text-red-500' : 'bg-green-100 dark:bg-green-900/30 text-green-500'}`}>
          {isSpendingUp ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
        </div>
        <p className={`text-sm font-medium leading-tight ${isSpendingUp ? 'text-red-700 dark:text-red-300' : 'text-green-700 dark:text-green-300'}`}>
          {percentChange === 0
            ? `Your spending is the same as ${lastMonthName}. Stay consistent!`
            : isSpendingUp
            ? `You've spent ${Math.abs(percentChange)}% more than ${lastMonthName}. Watch your budget!`
            : `Great! You've saved ${Math.abs(percentChange)}% compared to ${lastMonthName}. Keep it up! 🎉`
          }
        </p>
      </section>

      {/* ── Chart Card: Current vs Last Month ── */}
      <section className="bg-surface-container rounded-3xl p-5 shadow-sm">
        <div className="flex justify-between items-start mb-4">
          <h3 className="font-bold text-on-surface text-lg">{currentMonthName} vs {lastMonthName}</h3>
          <div className="flex gap-2">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300 uppercase tracking-wider">{currentMonthName}</span>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase tracking-wider">{lastMonthName}</span>
          </div>
        </div>

        {/* Big Numbers */}
        <div className="grid grid-cols-2 gap-4 mb-5">
          <div>
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">{currentMonthName}</p>
            <p className="text-2xl font-extrabold text-on-surface">{currency.symbol}{monthlyTotal.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">{lastMonthName}</p>
            <p className="text-2xl font-bold text-on-surface/60">{currency.symbol}{lastMonthTotal.toLocaleString()}</p>
          </div>
        </div>

        {/* Difference pill */}
        <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold mb-4 ${
          difference === 0
            ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            : isSpendingUp
            ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
            : 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
        }`}>
          {isSpendingUp ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
          {currency.symbol}{Math.abs(difference).toLocaleString()} ({Math.abs(percentChange)}%)
        </div>

        {/* Area Chart */}
        <div className="h-44 w-full mb-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={lineDataState}>
              <defs>
                <linearGradient id="currentFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="lastFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="#94a3b8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--outline-variant)" opacity={0.1} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fontWeight: 600, fill: 'var(--on-surface-variant)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="last"
                name={lastMonthName}
                stroke="#94a3b8"
                strokeWidth={2}
                fill="url(#lastFill)"
                dot={false}
                strokeDasharray="4 4"
              />
              <Area
                type="monotone"
                dataKey="current"
                name={currentMonthName}
                stroke="#7c3aed"
                strokeWidth={3}
                fill="url(#currentFill)"
                dot={{ r: 4, fill: '#7c3aed', strokeWidth: 2, stroke: 'var(--surface)' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="flex gap-5 justify-center">
          <div className="flex items-center gap-2">
            <div className="w-3 h-1 bg-violet-500 rounded-full"></div>
            <span className="text-[10px] font-bold text-on-surface-variant">{currentMonthName}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-1 bg-slate-400 rounded-full" style={{ borderBottom: '1px dashed' }}></div>
            <span className="text-[10px] font-bold text-on-surface-variant">{lastMonthName}</span>
          </div>
        </div>
      </section>

      {/* ── Budget Tracker ── */}
      <section className="bg-surface-container rounded-3xl p-5 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-on-surface">Monthly Budget</h3>
          <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
            progressPercent >= 90
              ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
              : progressPercent >= 70
              ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400'
              : 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
          }`}>
            {progressPercent >= 90 ? 'Over Budget' : progressPercent >= 70 ? 'Caution' : 'On Track'}
          </span>
        </div>
        <div className="mb-4">
          <div className="flex justify-between items-baseline mb-2">
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-extrabold text-on-surface">{currency.symbol}{Math.abs(monthlyTotal).toLocaleString()}</span>
              <span className="text-sm text-on-surface-variant">/ {currency.symbol}{budgetTarget.toLocaleString()}</span>
            </div>
            <span className="text-sm font-bold text-secondary">{progressPercent}%</span>
          </div>
          <div className="h-3 w-full bg-surface-container-low rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${progressPercent}%`,
                background: progressPercent >= 90
                  ? 'linear-gradient(90deg, #ef4444, #dc2626)'
                  : progressPercent >= 70
                  ? 'linear-gradient(90deg, #f59e0b, #d97706)'
                  : 'linear-gradient(90deg, var(--secondary-container), var(--secondary))',
              }}
            />
          </div>
        </div>
        <p className="text-sm font-medium text-on-surface-variant">
          Remaining: <span className="text-secondary font-bold">{currency.symbol}{Math.max(0, budgetTarget - Math.abs(monthlyTotal)).toLocaleString()}</span> available this month
        </p>
      </section>

      {/* ── Quick Stats ── */}
      {categoryStats.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="font-bold text-on-surface">Category Stats</h3>
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
              {currentMonthName} vs {lastMonthName}
            </p>
          </div>
          <div className="space-y-2">
            {categoryStats.map(stat => {
              const Icon = stat.icon;
              return (
                <div key={stat.id} className="bg-surface-container rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-secondary/10 p-2.5 rounded-xl text-secondary">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">{stat.label}</p>
                      <p className="text-xl font-extrabold text-on-surface">{currency.symbol}{stat.currentAmt.toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {stat.pct !== 0 && (
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg mb-1 ${
                        stat.diff > 0
                          ? 'text-red-500 bg-red-50 dark:bg-red-900/20'
                          : 'text-green-600 bg-green-50 dark:bg-green-900/20'
                      }`}>
                        {stat.diff > 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                        {Math.abs(stat.pct)}%
                      </span>
                    )}
                    <p className="text-[10px] text-on-surface-variant">was {currency.symbol}{stat.lastAmt.toLocaleString()}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Recent Transactions ── */}
      <section className="space-y-3">
        <h3 className="font-bold text-on-surface">Recent Transactions</h3>
        <div className="bg-surface-container rounded-3xl overflow-hidden">
          {recent.length === 0 ? (
            <div className="p-6 text-center text-on-surface-variant text-sm">No recent transactions</div>
          ) : (
            recent.map((t, idx) => (
              <div key={t.id} className={`p-4 flex items-center justify-between ${idx < recent.length - 1 ? 'border-b border-outline-variant/10' : ''}`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center bg-surface-container-low rounded-xl text-lg">
                    {getCategoryIcon(t.category)}
                  </div>
                  <div>
                    <p className="font-bold text-on-surface text-sm">{t.merchant || t.notes || 'Transaction'}</p>
                    <p className="text-[10px] text-on-surface-variant uppercase tracking-wide">
                      {t.category} • {new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                </div>
                <p className="text-sm font-bold text-primary">
                  -{currency.symbol}{Math.abs(t.amount).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
