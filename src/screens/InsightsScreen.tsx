import { Sparkles, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Minus, ChevronDown, ChevronUp } from 'lucide-react';
import { BarChart, Bar, Cell, PieChart, Pie, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend, AreaChart, Area } from 'recharts';
import { CURRENCIES } from '../App';
import { useMemo, useEffect, useState } from 'react';
import { getTransactions, Transaction } from '../services/storageService';

const CATEGORY_COLORS: Record<string, string> = {
  food: '#FF6B6B',
  travel: '#4ECDC4',
  bills: '#45B7D1',
  recharge: '#96CEB4',
  shopping: '#DDA0DD',
  health: '#98D8C8',
  entertainment: '#F7DC6F',
  grocery: '#82E0AA',
  fuel: '#F0B27A',
  emi: '#AED6F1',
  education: '#D7BDE2',
  retail: '#E8DAEF',
  leisure: '#FAD7A0',
  other: '#BDC3C7',
};

const CATEGORY_EMOJI: Record<string, string> = {
  food: '🍔', travel: '✈️', bills: '📄', recharge: '📱', shopping: '🛍️',
  health: '🏥', entertainment: '🎬', grocery: '🛒', fuel: '⛽', emi: '🏦',
  education: '📚', retail: '🏪', leisure: '🎮', other: '📦',
};

const monthLabels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

interface InsightsScreenProps {
  currency: typeof CURRENCIES[0];
}

export default function InsightsScreen({ currency }: InsightsScreenProps) {
  const [_, setTick] = useState(0);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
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

  const tx = useMemo(() => getTransactions(), [_]);
  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const lastMonthIdx = (thisMonth + 11) % 12;
  const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

  // ── Current month & last month totals ──
  const currentMonthTx = useMemo(() => tx.filter(t => {
    const d = new Date(t.date || Date.now());
    return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
  }), [tx]);

  const lastMonthTx = useMemo(() => tx.filter(t => {
    const d = new Date(t.date || Date.now());
    return d.getMonth() === lastMonthIdx && d.getFullYear() === lastMonthYear;
  }), [tx]);

  const currentTotal = useMemo(() => currentMonthTx.reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0), [currentMonthTx]);
  const lastTotal = useMemo(() => lastMonthTx.reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0), [lastMonthTx]);

  const difference = currentTotal - lastTotal;
  const percentChange = lastTotal > 0 ? Math.round((difference / lastTotal) * 100) : (currentTotal > 0 ? 100 : 0);
  const isHigher = difference > 0;
  const isEqual = difference === 0;

  // ── Weekly comparison data ──
  const weeklyData = useMemo(() => {
    const weeks: { name: string; current: number; last: number }[] = [];
    for (let i = 0; i < 4; i++) {
      const weekStart = i * 7 + 1;
      const weekEnd = i === 3 ? 31 : (i + 1) * 7;

      const currentWeek = currentMonthTx
        .filter(t => { const d = new Date(t.date).getDate(); return d >= weekStart && d <= weekEnd; })
        .reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

      const lastWeek = lastMonthTx
        .filter(t => { const d = new Date(t.date).getDate(); return d >= weekStart && d <= weekEnd; })
        .reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

      weeks.push({ name: `Week ${i + 1}`, current: Math.round(currentWeek), last: Math.round(lastWeek) });
    }
    return weeks;
  }, [currentMonthTx, lastMonthTx]);

  // ── Category breakdown: current vs last month ──
  const categoryComparison = useMemo(() => {
    const currentMap = new Map<string, number>();
    const lastMap = new Map<string, number>();

    currentMonthTx.forEach(t => {
      const cat = (t.category || 'other').toLowerCase();
      currentMap.set(cat, (currentMap.get(cat) || 0) + Math.abs(Number(t.amount || 0)));
    });

    lastMonthTx.forEach(t => {
      const cat = (t.category || 'other').toLowerCase();
      lastMap.set(cat, (lastMap.get(cat) || 0) + Math.abs(Number(t.amount || 0)));
    });

    const allCats = new Set([...currentMap.keys(), ...lastMap.keys()]);
    const result = Array.from(allCats).map(cat => ({
      name: cat.charAt(0).toUpperCase() + cat.slice(1),
      id: cat,
      current: Math.round(currentMap.get(cat) || 0),
      last: Math.round(lastMap.get(cat) || 0),
      diff: Math.round((currentMap.get(cat) || 0) - (lastMap.get(cat) || 0)),
      color: CATEGORY_COLORS[cat] || '#BDC3C7',
      emoji: CATEGORY_EMOJI[cat] || '📦',
    }));

    result.sort((a, b) => b.current - a.current);
    return result;
  }, [currentMonthTx, lastMonthTx]);

  // ── Per-category transaction lists (current month) ──
  const categoryTransactions = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    currentMonthTx.forEach(t => {
      const cat = (t.category || 'other').toLowerCase();
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(t);
    });
    // Sort each category's transactions by date descending
    map.forEach((txs) => txs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    return map;
  }, [currentMonthTx]);

  // ── Pie data for current month ──
  const pieData = useMemo(() => {
    return categoryComparison
      .filter(c => c.current > 0)
      .slice(0, 6)
      .map(c => ({ name: c.name, value: c.current, color: c.color, emoji: c.emoji }));
  }, [categoryComparison]);
  const pieTotal = pieData.reduce((s, p) => s + p.value, 0);

  // ── 6-month trend ──
  const trendData = useMemo(() => {
    const data: { name: string; amount: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(thisYear, thisMonth - i, 1);
      const month = d.getMonth();
      const year = d.getFullYear();
      const total = tx.filter(t => {
        const td = new Date(t.date || Date.now());
        return td.getMonth() === month && td.getFullYear() === year;
      }).reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);
      data.push({ name: monthLabels[month], amount: Math.round(total) });
    }
    return data;
  }, [tx]);

  const currentMonthName = monthLabels[thisMonth];
  const lastMonthName = monthLabels[lastMonthIdx];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-surface-container-highest/95 backdrop-blur-md px-4 py-3 rounded-xl shadow-xl border border-outline-variant/20">
        <p className="text-xs font-bold mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-xs" style={{ color: p.color }}>
            {p.name}: {currency.symbol}{p.value?.toLocaleString()}
          </p>
        ))}
      </div>
    );
  };

  return (
    <main className="max-w-4xl mx-auto px-4 pt-4 space-y-6 pb-32">

      {/* ═══════ HERO: Month Comparison Card ═══════ */}
      <section className="relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] text-white shadow-2xl">
        <div className="absolute top-[-40%] right-[-20%] w-72 h-72 bg-purple-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-30%] left-[-15%] w-56 h-56 bg-blue-500/10 rounded-full blur-3xl"></div>

        <div className="relative z-10">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300/80 mb-1 block">
            Monthly Comparison
          </span>
          <h2 className="text-xl font-extrabold mb-5">
            {currentMonthName} vs {lastMonthName}
          </h2>

          {/* Two big numbers */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3.5 border border-white/10 overflow-hidden">
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/50 mb-1">{currentMonthName} (Current)</p>
              <p className="text-xl font-extrabold truncate">{currency.symbol}{currentTotal.toLocaleString()}</p>
              <p className="text-[10px] text-white/40 mt-1">{currentMonthTx.length} transactions</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3.5 border border-white/10 overflow-hidden">
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/50 mb-1">{lastMonthName} (Last)</p>
              <p className="text-xl font-extrabold text-white/80 truncate">{currency.symbol}{lastTotal.toLocaleString()}</p>
              <p className="text-[10px] text-white/40 mt-1">{lastMonthTx.length} transactions</p>
            </div>
          </div>

          {/* Difference Banner */}
          <div className={`flex items-center gap-3 p-3.5 rounded-2xl ${
            isEqual ? 'bg-white/5' : isHigher ? 'bg-red-500/15 border border-red-400/20' : 'bg-green-500/15 border border-green-400/20'
          }`}>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isEqual ? 'bg-white/10' : isHigher ? 'bg-red-500/20' : 'bg-green-500/20'
            }`}>
              {isEqual ? (
                <Minus className="w-5 h-5 text-white/60" />
              ) : isHigher ? (
                <ArrowUpRight className="w-5 h-5 text-red-400" />
              ) : (
                <ArrowDownRight className="w-5 h-5 text-green-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">
                {isEqual ? 'Same as last month' :
                  isHigher ?
                    `You spent ${currency.symbol}${Math.abs(difference).toLocaleString()} MORE` :
                    `You saved ${currency.symbol}${Math.abs(difference).toLocaleString()}`
                }
              </p>
              <p className="text-xs text-white/60 truncate">
                {isEqual ? 'Your spending is consistent' :
                  isHigher ?
                    `${Math.abs(percentChange)}% increase from ${lastMonthName}` :
                    `${Math.abs(percentChange)}% decrease from ${lastMonthName} 🎉`
                }
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ Weekly Comparison Bar Chart ═══════ */}
      <section className="bg-surface-container rounded-3xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-on-surface-variant block">Weekly Breakdown</span>
            <h3 className="font-bold text-on-surface text-lg">{currentMonthName} vs {lastMonthName}</h3>
          </div>
          <div className="flex gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)' }}></div>
              <span className="text-[10px] font-bold text-on-surface-variant">{currentMonthName}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-outline-variant/40"></div>
              <span className="text-[10px] font-bold text-on-surface-variant">{lastMonthName}</span>
            </div>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyData} barGap={4} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--outline-variant)" opacity={0.15} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fontWeight: 600, fill: 'var(--on-surface-variant)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--on-surface-variant)' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${currency.symbol}${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="current" name={currentMonthName} radius={[6, 6, 0, 0]} fill="url(#currentGrad)" />
              <Bar dataKey="last" name={lastMonthName} radius={[6, 6, 0, 0]} fill="var(--outline-variant)" opacity={0.35} />
              <defs>
                <linearGradient id="currentGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#667eea" />
                  <stop offset="100%" stopColor="#764ba2" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ═══════ Category-wise Comparison ═══════ */}
      <section className="bg-surface-container rounded-3xl p-5 shadow-sm">
        <div className="mb-5">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-on-surface-variant block">Category Analysis</span>
          <h3 className="font-bold text-on-surface text-lg">Where your money went</h3>
        </div>

        {categoryComparison.length === 0 ? (
          <div className="text-center py-8 opacity-40">
            <p className="text-sm">No transactions yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {categoryComparison.map(cat => {
              const catPctChange = cat.last > 0 ? Math.round(((cat.current - cat.last) / cat.last) * 100) : (cat.current > 0 ? 100 : 0);
              const catIsHigher = cat.diff > 0;
              const maxVal = Math.max(cat.current, cat.last, 1);
              const isExpanded = expandedCategory === cat.id;
              const catTxs = categoryTransactions.get(cat.id) || [];

              return (
                <div key={cat.id} className="bg-surface-container-low rounded-2xl overflow-hidden transition-all duration-300">
                  {/* Clickable Header */}
                  <button
                    onClick={() => setExpandedCategory(isExpanded ? null : cat.id)}
                    className="w-full p-4 text-left active:bg-surface-container/50 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                          style={{ backgroundColor: cat.color + '20' }}
                        >
                          {cat.emoji}
                        </div>
                        <div>
                          <p className="font-bold text-sm">{cat.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] opacity-50">{catTxs.length} item{catTxs.length !== 1 ? 's' : ''}</span>
                            {cat.diff !== 0 && (
                              <span className={`text-[10px] font-bold flex items-center gap-0.5 ${
                                catIsHigher ? 'text-red-500' : 'text-green-600'
                              }`}>
                                {catIsHigher ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                {Math.abs(catPctChange)}%
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <p className="font-bold text-sm">{currency.symbol}{cat.current.toLocaleString()}</p>
                          <p className="text-[10px] opacity-40">was {currency.symbol}{cat.last.toLocaleString()}</p>
                        </div>
                        <div className={`p-1 rounded-lg transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                          <ChevronDown className="w-4 h-4 opacity-40" />
                        </div>
                      </div>
                    </div>

                    {/* Mini progress bars */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] w-8 text-right opacity-40">{currentMonthName}</span>
                        <div className="flex-1 h-2 bg-surface-container rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${(cat.current / maxVal) * 100}%`,
                              background: `linear-gradient(90deg, ${cat.color}, ${cat.color}88)`,
                            }}
                          ></div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] w-8 text-right opacity-40">{lastMonthName}</span>
                        <div className="flex-1 h-2 bg-surface-container rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700 opacity-40"
                            style={{
                              width: `${(cat.last / maxVal) * 100}%`,
                              background: cat.color,
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Expanded Transaction List */}
                  {isExpanded && catTxs.length > 0 && (
                    <div className="border-t border-outline-variant/10 mx-4 pb-3 pt-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-40 mb-2 px-1">
                        {currentMonthName} Transactions
                      </p>
                      <div className="space-y-1">
                        {catTxs.map((t, idx) => {
                          const isIncome = t.type === 'income';
                          const txDate = new Date(t.date);
                          return (
                            <div
                              key={t.id}
                              className={`flex items-center justify-between p-3 rounded-xl ${
                                idx % 2 === 0 ? 'bg-surface-container/40' : ''
                              }`}
                            >
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <div
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0"
                                  style={{ backgroundColor: cat.color + '15' }}
                                >
                                  {cat.emoji}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold truncate">
                                    {t.merchant || t.notes || 'Transaction'}
                                  </p>
                                  <p className="text-[10px] opacity-40">
                                    {txDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                  </p>
                                </div>
                              </div>
                              <span className={`text-xs font-bold shrink-0 ml-2 ${
                                isIncome ? 'text-green-600' : 'text-red-500'
                              }`}>
                                {isIncome ? '+' : '-'}{currency.symbol}{Math.abs(Number(t.amount)).toLocaleString()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isExpanded && catTxs.length === 0 && (
                    <div className="border-t border-outline-variant/10 mx-4 py-4 text-center">
                      <p className="text-xs opacity-40">No transactions this month</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ═══════ Spending Donut ═══════ */}
      {pieData.length > 0 && (
        <section className="bg-surface-container rounded-3xl p-5 shadow-sm">
          <div className="mb-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-on-surface-variant block">Distribution</span>
            <h3 className="font-bold text-on-surface text-lg">{currentMonthName} Spending Split</h3>
          </div>

          <div className="relative w-full aspect-square max-w-[260px] mx-auto mb-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius="62%"
                  outerRadius="82%"
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                  cornerRadius={4}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-xs font-semibold text-on-surface-variant">Total</span>
              <span className="text-2xl font-extrabold text-primary">{currency.symbol}{pieTotal.toLocaleString()}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {pieData.map(item => (
              <div key={item.name} className="flex items-center gap-2 p-2.5 bg-surface-container-low rounded-xl">
                <span className="text-base">{item.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate">{item.name}</p>
                  <p className="text-[10px] opacity-50">{pieTotal > 0 ? Math.round((item.value / pieTotal) * 100) : 0}%</p>
                </div>
                <span className="text-xs font-bold text-primary">{currency.symbol}{item.value.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ═══════ 6-Month Trend ═══════ */}
      <section className="bg-surface-container rounded-3xl p-5 shadow-sm">
        <div className="mb-4">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-on-surface-variant block">6 Month Trend</span>
          <h3 className="font-bold text-on-surface text-lg">Spending Velocity</h3>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#667eea" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#667eea" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--outline-variant)" opacity={0.15} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fontWeight: 600, fill: 'var(--on-surface-variant)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--on-surface-variant)' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${currency.symbol}${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="amount"
                name="Spending"
                stroke="#667eea"
                strokeWidth={3}
                fill="url(#trendFill)"
                dot={{ r: 5, fill: '#667eea', strokeWidth: 2, stroke: 'var(--surface)' }}
                activeDot={{ r: 7, fill: '#764ba2' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ═══════ AI Insight Card ═══════ */}
      <section className="relative overflow-hidden rounded-3xl p-6 bg-gradient-to-br from-primary to-primary-container text-on-primary shadow-xl">
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-secondary-container" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">AI Insight</span>
          </div>
          <h3 className="text-lg font-bold text-white">
            {isEqual
              ? `Your spending in ${currentMonthName} matches ${lastMonthName}. You're being consistent!`
              : isHigher
              ? `Heads up! You've spent ${Math.abs(percentChange)}% more this month. Consider cutting back on ${categoryComparison[0]?.name || 'expenses'}.`
              : `Great job! You saved ${currency.symbol}${Math.abs(difference).toLocaleString()} compared to ${lastMonthName}. Keep it up! 🎉`
            }
          </h3>
          {categoryComparison.length > 0 && (
            <p className="text-sm text-white/70">
              Your biggest spend this month: {categoryComparison[0]?.emoji} {categoryComparison[0]?.name} ({currency.symbol}{categoryComparison[0]?.current.toLocaleString()})
            </p>
          )}
        </div>
        <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-white/5 rounded-full blur-3xl"></div>
      </section>
    </main>
  );
}
