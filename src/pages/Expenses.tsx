import { Landmark, Plus, ReceiptText, Trash2, TrendingDown, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, SectionTitle, Select } from '../components/ui';
import { useStore } from '../lib/store';
import type { Expense } from '../lib/types';
import { formatPKR, isoDate, monthKey, prettyDate, uid } from '../lib/utils';

const CATEGORIES: Expense['category'][] = ['Rent', 'Utilities', 'Stationery', 'Refreshments', 'Maintenance', 'Transport', 'Marketing'];

const CATEGORY_COLORS: Record<string, string> = {
  Rent: '#1E40AF', Utilities: '#0EA5E9', Stationery: '#6366F1', Refreshments: '#F59E0B',
  Maintenance: '#EA580C', Transport: '#14B8A6', Marketing: '#DB2777',
};

export function Expenses() {
  const { state, setState, pushToast, logAudit, desk } = useStore();
  const [showNew, setShowNew] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [form, setForm] = useState({
    date: isoDate(), category: 'Utilities' as Expense['category'], description: '', vendor: '', amount: 0, mode: 'Cash' as 'Cash' | 'Bank', receiptNo: '',
  });

  const thisMonth = monthKey(isoDate());
  const monthExpenses = state.expenses.filter((e) => monthKey(e.date) === thisMonth);
  const cashSpent = monthExpenses.filter((e) => e.mode === 'Cash').reduce((s, e) => s + e.amount, 0);
  const bankSpent = monthExpenses.filter((e) => e.mode === 'Bank').reduce((s, e) => s + e.amount, 0);
  const totalSpent = cashSpent + bankSpent;

  const monthCollections = state.payments.filter((p) => monthKey(p.date) === thisMonth).reduce((s, p) => s + p.amount, 0);
  const netBalance = monthCollections - totalSpent;

  const filtered = useMemo(
    () => [...state.expenses].filter((e) => categoryFilter === 'All' || e.category === categoryFilter).sort((a, b) => b.date.localeCompare(a.date)),
    [state.expenses, categoryFilter],
  );

  const byCategory = CATEGORIES.map((c) => ({
    category: c,
    total: monthExpenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0),
  })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);

  const saveExpense = () => {
    if (!form.description.trim() || form.amount <= 0) {
      pushToast('Description and a positive amount are required.', 'error');
      return;
    }
    const expense: Expense = {
      id: uid('EXP'),
      date: form.date,
      category: form.category,
      description: form.description.trim(),
      vendor: form.vendor.trim() || '—',
      amount: form.amount,
      mode: form.mode,
      receiptNo: form.receiptNo.trim() || '—',
      approvedBy: desk?.name ?? 'Campus Manager',
    };
    setState((prev) => ({ ...prev, expenses: [expense, ...prev.expenses] }));
    logAudit('Expense logged', `${formatPKR(expense.amount)} — ${expense.category} (${expense.mode})`);
    pushToast(`Expense of ${formatPKR(expense.amount)} recorded.`);
    setShowNew(false);
    setForm({ date: isoDate(), category: 'Utilities', description: '', vendor: '', amount: 0, mode: 'Cash', receiptNo: '' });
  };

  const removeExpense = (id: string) => {
    setState((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
    pushToast('Expense removed from the journal.', 'info');
  };

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400"><Wallet size={13} /> Month Collections</div>
          <div className="font-display text-xl font-extrabold text-emerald-600 mt-1">{formatPKR(monthCollections)}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400"><TrendingDown size={13} /> Month Expenses</div>
          <div className="font-display text-xl font-extrabold text-rose-600 mt-1">{formatPKR(totalSpent)}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Cash {formatPKR(cashSpent)} • Bank {formatPKR(bankSpent)}</div>
        </Card>
        <Card className={`p-4 ${netBalance >= 0 ? 'bg-gradient-to-br from-royal-500 to-royal-600 !border-0' : 'bg-rose-50'}`}>
          <div className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide ${netBalance >= 0 ? 'text-royal-100' : 'text-rose-400'}`}>
            <Landmark size={13} /> Net Balance
          </div>
          <div className={`font-display text-xl font-extrabold mt-1 ${netBalance >= 0 ? 'text-white' : 'text-rose-600'}`}>{formatPKR(netBalance)}</div>
          <div className={`text-[10px] mt-0.5 ${netBalance >= 0 ? 'text-royal-100' : 'text-rose-400'}`}>collections − expenses</div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">Category Split (Month)</div>
          <div className="space-y-1.5">
            {byCategory.slice(0, 3).map((c) => (
              <div key={c.category} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 h-2 rounded-full" style={{ background: CATEGORY_COLORS[c.category] }} />
                <span className="flex-1 text-slate-600 font-semibold">{c.category}</span>
                <span className="font-bold text-ink-900">{formatPKR(c.total)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <SectionTitle
          icon={<ReceiptText size={17} />}
          title="Campus Expense Journal"
          sub="Rent, utilities, stationery & refreshments — cash vs bank separation with full approval trail"
          right={
            <div className="flex gap-2">
              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-36">
                <option>All</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
              <Button onClick={() => setShowNew(true)}><Plus size={15} /> Log Expense</Button>
            </div>
          }
        />
        {filtered.length === 0 ? (
          <EmptyState icon={<ReceiptText size={20} />} title="No expenses recorded" sub="Log the first campus expense." />
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Vendor / Receipt</th>
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 pr-3">Approved By</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-b border-slate-50 hover:bg-mist/70 transition">
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{prettyDate(e.date)}</td>
                    <td className="py-2.5 pr-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: CATEGORY_COLORS[e.category] }}>
                        <span className="w-2 h-2 rounded-full" style={{ background: CATEGORY_COLORS[e.category] }} />
                        {e.category}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-xs font-semibold text-ink-900 max-w-[240px]">{e.description}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{e.vendor}<div className="text-[10px] font-mono text-slate-400">{e.receiptNo}</div></td>
                    <td className="py-2.5 pr-3"><Badge tone={e.mode === 'Cash' ? 'amber' : 'blue'}>{e.mode}</Badge></td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{e.approvedBy}</td>
                    <td className="py-2.5 pr-3 text-right font-display font-extrabold text-ink-900">{formatPKR(e.amount)}</td>
                    <td className="py-2.5 text-right">
                      <button onClick={() => removeExpense(e.id)} className="text-slate-300 hover:text-rose-500 transition" aria-label="Delete expense">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Log Campus Expense">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Expense['category'] })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Electricity bill — GEPCO" /></Field>
          </div>
          <Field label="Vendor"><Input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} placeholder="Vendor name" /></Field>
          <Field label="Receipt No"><Input value={form.receiptNo} onChange={(e) => setForm({ ...form, receiptNo: e.target.value })} placeholder="Optional" /></Field>
          <Field label="Amount (PKR)"><Input type="number" min={0} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
          <Field label="Payment Mode">
            <Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as 'Cash' | 'Bank' })}>
              <option>Cash</option>
              <option>Bank</option>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="white" onClick={() => setShowNew(false)}>Cancel</Button>
          <Button onClick={saveExpense}><Plus size={15} /> Record Expense</Button>
        </div>
      </Modal>
    </div>
  );
}
