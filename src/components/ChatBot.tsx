import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Bot, X, User } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import { getTransactions, getMonthlyBudget, getProfile } from '../services/storageService';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
}

const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/** Build a detailed financial summary string from the user's real data */
function buildFinancialContext(): string {
  const allTx = getTransactions();
  const budget = getMonthlyBudget();
  const profile = getProfile();
  const now = new Date();

  // ── Group transactions by month ──
  const monthlyMap = new Map<string, typeof allTx>();
  allTx.forEach(t => {
    const d = new Date(t.date || Date.now());
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!monthlyMap.has(key)) monthlyMap.set(key, []);
    monthlyMap.get(key)!.push(t);
  });

  // ── Build per-month summaries ──
  const monthSummaries: string[] = [];
  const sortedKeys = Array.from(monthlyMap.keys()).sort().reverse().slice(0, 6); // last 6 months

  for (const key of sortedKeys) {
    const [yearStr, monthStr] = key.split('-');
    const monthName = monthNames[parseInt(monthStr)];
    const year = parseInt(yearStr);
    const txs = monthlyMap.get(key)!;

    const expenses = txs.filter(t => t.type !== 'income');
    const incomes = txs.filter(t => t.type === 'income');
    const totalExpense = expenses.reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);
    const totalIncome = incomes.reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);

    // Category breakdown
    const catMap = new Map<string, { total: number; count: number; items: string[] }>();
    expenses.forEach(t => {
      const cat = t.category || 'other';
      if (!catMap.has(cat)) catMap.set(cat, { total: 0, count: 0, items: [] });
      const entry = catMap.get(cat)!;
      entry.total += Math.abs(Number(t.amount || 0));
      entry.count++;
      entry.items.push(`  - ₹${Math.abs(Number(t.amount)).toLocaleString()} at ${t.merchant || t.notes || 'Unknown'} on ${new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`);
    });

    let catBreakdown = '';
    const sortedCats = Array.from(catMap.entries()).sort((a, b) => b[1].total - a[1].total);
    for (const [cat, data] of sortedCats) {
      catBreakdown += `\n  ${cat}: ₹${data.total.toLocaleString()} (${data.count} transactions)`;
      // Include individual items (max 10 per category to avoid token overflow)
      data.items.slice(0, 10).forEach(item => { catBreakdown += `\n${item}`; });
      if (data.items.length > 10) catBreakdown += `\n  ... and ${data.items.length - 10} more`;
    }

    let incomeBreakdown = '';
    if (incomes.length > 0) {
      incomeBreakdown = `\n  Income: ₹${totalIncome.toLocaleString()} (${incomes.length} transactions)`;
      incomes.slice(0, 5).forEach(t => {
        incomeBreakdown += `\n  - ₹${Math.abs(Number(t.amount)).toLocaleString()} from ${t.merchant || t.notes || 'Unknown'} on ${new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
      });
    }

    monthSummaries.push(
      `📅 ${monthName} ${year}:\n  Total Expenses: ₹${totalExpense.toLocaleString()} | Total Income: ₹${totalIncome.toLocaleString()} | ${txs.length} transactions${catBreakdown}${incomeBreakdown}`
    );
  }

  // ── Recent transactions (last 10) ──
  const recent = allTx.slice(0, 10);
  const recentList = recent.map(t => {
    const d = new Date(t.date);
    const type = t.type === 'income' ? 'CREDIT' : 'DEBIT';
    return `  - [${type}] ₹${Math.abs(Number(t.amount)).toLocaleString()} | ${t.merchant || t.notes || 'Unknown'} | ${t.category || 'other'} | ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }).join('\n');

  return `
=== USER FINANCIAL DATA (from FinTrack App) ===
User: ${profile.name || 'User'} (${profile.email || 'no email'})
Monthly Budget: ₹${budget.toLocaleString()}
Total Transactions: ${allTx.length}
Today's Date: ${now.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}

── Monthly Summaries ──
${monthSummaries.join('\n\n')}

── Recent Transactions (latest 10) ──
${recentList || '  No transactions yet'}
=== END OF FINANCIAL DATA ===
`.trim();
}

export default function ChatBot({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', text: 'Hi! I\'m your FinTrack AI assistant. I have access to all your transaction data. Ask me anything — your expenses, category breakdowns, spending trends, or budgeting tips!', sender: 'ai' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<any>(null);

  const initChat = useCallback(() => {
    try {
      const financialData = buildFinancialContext();
      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY as string });
      chatRef.current = ai.chats.create({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: `You are FinTrack AI, the smart financial assistant built into the FinTrack expense tracking app. You have FULL ACCESS to the user's real financial data shown below.

IMPORTANT RULES:
- You CAN and SHOULD answer questions about the user's expenses, income, spending patterns, budgets, and transaction history using the data below.
- Always provide specific numbers, dates, and merchant names from the data.
- When asked about expenses for a specific month, list the actual transactions.
- Give category-wise breakdowns when relevant.
- Provide helpful insights, tips, and warnings (e.g., over-budget alerts).
- Format amounts in Indian Rupee (₹) with commas.
- Keep responses concise but detailed enough to be useful.
- Use emojis sparingly for readability.
- If asked about data you don't have, say so honestly but suggest what data you CAN help with.

${financialData}`,
        }
      });
    } catch (e) {
      console.error("Failed to initialize chat", e);
    }
  }, []);

  useEffect(() => {
    initChat();
    // Re-init when transaction data changes
    const onUpdated = () => initChat();
    window.addEventListener('fintrack:updated', onUpdated);
    return () => window.removeEventListener('fintrack:updated', onUpdated);
  }, [initChat]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !chatRef.current) return;

    const userMsg: Message = { id: Date.now().toString(), text: input, sender: 'user' };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await chatRef.current.sendMessage({ message: userMsg.text });
      const aiMsg: Message = { id: (Date.now() + 1).toString(), text: response.text, sender: 'ai' };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { id: Date.now().toString(), text: "Sorry, I'm having trouble connecting right now.", sender: 'ai' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-surface sm:max-w-md sm:mx-auto sm:rounded-t-3xl sm:top-12 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-surface-container-lowest border-b border-outline-variant/10" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary-container/20 text-primary flex items-center justify-center">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-headline font-bold text-on-surface">FinTrack AI</h2>
            <p className="text-[10px] font-label text-secondary uppercase tracking-widest">Online</p>
          </div>
        </div>
        <button onClick={onClose} className="p-2 text-on-surface-variant hover:bg-surface-container-low rounded-full transition-colors">
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-surface">
        {messages.map((msg) => {
          const isAi = msg.sender === 'ai';
          return (
            <div key={msg.id} className={`flex gap-3 ${isAi ? '' : 'flex-row-reverse'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                isAi ? 'bg-primary-container/20 text-primary' : 'bg-tertiary-container/20 text-tertiary'
              }`}>
                {isAi ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
              </div>
              <div className={`max-w-[75%] p-4 rounded-2xl ${
                isAi 
                  ? 'bg-surface-container-lowest border border-outline-variant/10 text-on-surface rounded-tl-sm' 
                  : 'bg-primary text-on-primary rounded-tr-sm'
              }`}>
                <p className="font-body text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
              </div>
            </div>
          );
        })}
        {isLoading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-container/20 text-primary flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant/10 p-4 rounded-2xl rounded-tl-sm flex items-center gap-1">
              <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-surface-container-lowest border-t border-outline-variant/10" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask about your finances..."
            className="w-full bg-surface-container-low border-none rounded-full py-4 pl-6 pr-14 text-on-surface font-body focus:ring-2 focus:ring-primary-container shadow-inner outline-none"
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="absolute right-2 w-10 h-10 bg-primary text-on-primary rounded-full flex items-center justify-center disabled:opacity-50 hover:bg-primary-container transition-colors"
          >
            <Send className="w-4 h-4 ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}
