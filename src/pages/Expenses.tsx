import React, { useMemo, useState } from 'react';
import { 
  Landmark, 
  Plus, 
  ReceiptText, 
  Trash2, 
  TrendingDown, 
  Wallet, 
  Briefcase, 
  ArrowUpRight, 
  ExternalLink,
  Building,
  CheckCircle2,
  Filter
} from 'lucide-react';
import { 
  Badge, 
  Button, 
  Card, 
  EmptyState, 
  Field, 
  Input, 
  Modal, 
  SectionTitle, 
  Select 
} from '../components/ui';
import { useStore } from '../lib/store';
import type { Expense, BranchKey, PayrollRecord } from '../lib/types';
import { 
  formatPKR, 
  isoDate, 
  monthKey, 
  prettyDate 
} from '../lib/utils';

const CATEGORIES: Expense['category'][] = [
  'Faculty Salaries',
  'Rent', 
  'Utilities', 
  'Stationery', 
  'Refreshments', 
  'Maintenance', 
  'Transport', 
  'Marketing',
  'Other'
];

const CATEGORY_COLORS: Record<string, string> = {
  'Faculty Salaries': '#8B5CF6',
  Rent: '#1E40AF', 
  Utilities: '#0EA5E9', 
  Stationery: '#6366F1', 
  Refreshments: '#F59E0B',
  Maintenance: '#EA580C', 
  Transport: '#14B8A6', 
  Marketing: '#DB2777',
  Other: '#64748B'
};

interface ExpensesProps {
  onNavigateToPayroll?: () => void;
}

export function Expenses({ onNavigateToPayroll }: ExpensesProps) {
  const { state, queueMutation, logAudit } = useStore();
  const [showNew, setShowNew] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');

  const todayIso = isoDate();
  const thisMonth = monthKey(todayIso);

  // New Expense Form State
  const [form, setForm] = useState({
    date: todayIso,
    category: 'Utilities' as Expense['category'],
    description: '',
    vendor: '',
    amount: 0,
    mode: 'Cash' as 'Cash' | 'Bank',
    receiptNo: '',
    branch: (state.session?.branch || 'CAMPUS_1') as BranchKey
  });

  // 1. Operational Campus Expenses for This Month
  const monthOperationalExpenses = useMemo(() => {
    return state.expenses.filter((e) => {
      const matchMonth = monthKey(e.date) === thisMonth;
      const matchBranch = branchFilter === 'All' || e.branch === branchFilter;
      return matchMonth && matchBranch;
    });
  }, [state.expenses, thisMonth, branchFilter]);

  const cashSpent = monthOperationalExpenses
    .filter((e) => e.mode === 'Cash')
    .reduce((s, e) => s + e.amount, 0);

  const bankSpent = monthOperationalExpenses
    .filter((e) => e.mode === 'Bank')
    .reduce((s, e) => s + e.amount, 0);

  const operationalTotal = cashSpent + bankSpent;

  // 2. Faculty Payroll Outflows for This Month (Disbursed Vouchers)
  const monthPayrollDisbursed = useMemo(() => {
    return state.payroll.filter((p) => {
      const isPaid = p.status === 'Paid' || p.status === 'DISBURSED';
      const matchBranch = branchFilter === 'All' || p.branch === branchFilter;
      return isPaid && matchBranch;
    });
  }, [state.payroll, branchFilter]);

  const totalPayrollOutflow = monthPayrollDisbursed.reduce((acc, p) => {
    const net = p.netPayable ?? ((p as any).basic + (p.allowances || 0) - (p.deductions || 0));
    return acc + net;
  }, 0);

  // 3. Gross Campus Fee Collections
  const allFees = state.fees || (state as any).payments || [];
  const monthCollections = useMemo(() => {
    return allFees.filter((p: any) => {
      const pDate = p.paymentDate || p.date || '';
      const matchMonth = monthKey(pDate) === thisMonth;
      const matchBranch = branchFilter === 'All' || p.branch === branchFilter;
      return matchMonth && matchBranch;
    }).reduce((s: number, p: any) => s + (p.amountPaid || p.amount || 0), 0);
  }, [allFees, thisMonth, branchFilter]);

  // 4. Combined True Net Operating Position
  const grandTotalOutflow = operationalTotal + totalPayrollOutflow;
  const netBalance = monthCollections - grandTotalOutflow;

  // 5. Unified Outflows List (Operational Expenses + Linked Payroll Vouchers)
  const unifiedLedger = useMemo(() => {
    const standardExpenses = state.expenses.map((e) => ({
      id: e.id,
      date: e.date,
      category: e.category,
      description: e.description,
      vendor: e.vendor || '—',
      receiptNo: e.receiptNo || '—',
      mode: e.mode,
      amount: e.amount,
      approvedBy: e.approvedBy,
      branch: e.branch || 'CAMPUS_1',
      isPayroll: false
    }));

    // Convert disbursed payroll into ledger items for end-of-month reconciliations
    const payrollEntries = state.payroll
      .filter((p) => p.status === 'Paid' || p.status === 'DISBURSED')
      .map((p) => ({
        id: p.id,
        date: (p.disbursedAt ? p.disbursedAt.split('T')[0] : (p as any).paidDate) || todayIso,
        category: 'Faculty Salaries' as Expense['category'],
        description: `Faculty Remuneration — ${p.teacherName} (${p.month})`,
        vendor: p.teacherName,
        receiptNo: p.transactionRef || (p as any).voucherNo || 'VOUCHER',
        mode: (p.paymentMethod === 'CASH' ? 'Cash' : 'Bank') as 'Cash' | 'Bank',
        amount: p.netPayable ?? ((p as any).basic + (p.allowances || 0) - (p.deductions || 0)),
        approvedBy: p.disbursedBy || 'Payroll Officer',
        branch: p.branch,
        isPayroll: true
      }));

    const combined = [...standardExpenses, ...payrollEntries];

    return combined
      .filter((item) => {
        const matchCategory = categoryFilter === 'All' || item.category === categoryFilter;
        const matchBranch = branchFilter === 'All' || item.branch === branchFilter;
        return matchCategory && matchBranch;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.expenses, state.payroll, categoryFilter, branchFilter, todayIso]);

  // Breakdown by Category
  const byCategory = useMemo(() => {
    return CATEGORIES.map((c) => {
      let total = 0;
      if (c === 'Faculty Salaries') {
        total = totalPayrollOutflow;
      } else {
        total = monthOperationalExpenses
          .filter((e) => e.category === c)
          .reduce((s, e) => s + e.amount, 0);
      }
      return { category: c, total };
    }).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  }, [monthOperationalExpenses, totalPayrollOutflow]);

  // Save Expense with 10-Second Batch Firestore Engine
  const saveExpense = () => {
    if (!form.description.trim() || form.amount <= 0) {
      alert('Description and a positive amount are required.');
      return;
    }

    const expenseId = `EXP-${form.branch.replace('_', '')}-${Date.now()}`;
    const newExpense: Expense = {
      id: expenseId,
      date: form.date,
      category: form.category,
      description: form.description.trim(),
      vendor: form.vendor.trim() || '—',
      amount: form.amount,
      mode: form.mode,
      receiptNo: form.receiptNo.trim() || '—',
      approvedBy: state.session?.operatorName || 'Campus Manager',
      branch: form.branch,
      createdAt: new Date().toISOString()
    };

    // 1. Queue to Firestore batch engine
    queueMutation('expenses', expenseId, 'SET', newExpense);

    // 2. Local State update & Audit
    logAudit(`Logged expense: ${formatPKR(newExpense.amount)} [${newExpense.category}] - ${newExpense.description}`);

    setShowNew(false);
    setForm({
      date: todayIso,
      category: 'Utilities',
      description: '',
      vendor: '',
      amount: 0,
      mode: 'Cash',
      receiptNo: '',
      branch: (state.session?.branch || 'CAMPUS_1') as BranchKey
    });
  };

  // Remove Expense with 10-Second Batch Persistence
  const removeExpense = (id: string) => {
    if (confirm('Are you sure you want to permanently remove this expense record?')) {
      queueMutation('expenses', id, 'DELETE');
      logAudit(`Removed expense entry: ${id}`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Financial Overview Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Collections */}
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <Wallet size={13} className="text-emerald-500" /> Month Gross Inflow
          </div>
          <div className="font-display text-xl font-extrabold text-emerald-600 mt-1">
            {formatPKR(monthCollections)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Student fee collections
          </div>
        </Card>

        {/* Operational + Payroll Total Outflow */}
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <TrendingDown size={13} className="text-rose-500" /> Total Outflow
          </div>
          <div className="font-display text-xl font-extrabold text-rose-600 mt-1">
            {formatPKR(grandTotalOutflow)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Campus: {formatPKR(operationalTotal)} • Payroll: {formatPKR(totalPayrollOutflow)}
          </div>
        </Card>

        {/* True Net Operating Balance */}
        <Card className={`p-4 ${netBalance >= 0 ? 'bg-gradient-to-br from-royal-500 to-royal-600 !border-0 text-white' : 'bg-rose-50'}`}>
          <div className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide ${netBalance >= 0 ? 'text-royal-100' : 'text-rose-500'}`}>
            <Landmark size={13} /> Net Operating Balance
          </div>
          <div className={`font-display text-xl font-extrabold mt-1 ${netBalance >= 0 ? 'text-white' : 'text-rose-600'}`}>
            {formatPKR(netBalance)}
          </div>
          <div className={`text-[10px] mt-0.5 ${netBalance >= 0 ? 'text-royal-100' : 'text-rose-400'}`}>
            Gross Inflow − (Expenses + Faculty Salaries)
          </div>
        </Card>

        {/* Category Split */}
        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">
            Top Outflows (This Month)
          </div>
          <div className="space-y-1.5">
            {byCategory.slice(0, 3).map((c) => (
              <div key={c.category} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CATEGORY_COLORS[c.category] || '#64748B' }} />
                <span className="flex-1 text-slate-600 font-semibold truncate">{c.category}</span>
                <span className="font-bold text-ink-900">{formatPKR(c.total)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Linked Payroll Notice Banner */}
      <div className="bg-gradient-to-r from-royal-900 to-indigo-900 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-white/10 rounded-xl border border-white/10 shrink-0">
            <Briefcase size={20} className="text-royal-300" />
          </div>
          <div>
            <div className="font-bold text-sm text-white flex items-center gap-2">
              Faculty Payroll Link Active
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-2 py-0.5 rounded-full font-mono border border-emerald-500/30">
                {monthPayrollDisbursed.length} Vouchers Synced
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Teacher salary disbursements are automatically reflected in this expense journal for complete accounting balance.
            </p>
          </div>
        </div>

        {onNavigateToPayroll && (
          <Button 
            size="sm" 
            onClick={onNavigateToPayroll}
            className="!bg-white !text-ink-900 hover:!bg-slate-100 font-bold text-xs shrink-0"
          >
            Open Payroll Desk <ArrowUpRight size={13} className="ml-1" />
          </Button>
        )}
      </div>

      {/* Main Expense Ledger Card */}
      <Card className="p-4">
        <SectionTitle
          icon={<ReceiptText size={17} />}
          title="Campus Outflow & Expense Journal"
          sub="Rent, utilities, maintenance, refreshments & faculty payroll disbursements"
          right={
            <div className="flex flex-wrap gap-2 justify-end">
              <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="w-36 text-xs">
                <option value="All">All Campuses</option>
                <option value="CAMPUS_1">Campus 1</option>
                <option value="CAMPUS_2">Campus 2</option>
                <option value="GIRLS_WING">Girls Wing</option>
              </Select>

              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-40 text-xs">
                <option value="All">All Outflow Types</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>

              <Button onClick={() => setShowNew(true)} className="text-xs">
                <Plus size={15} /> Log Campus Expense
              </Button>
            </div>
          }
        />

        {unifiedLedger.length === 0 ? (
          <EmptyState 
            icon={<ReceiptText size={20} />} 
            title="No expense records found" 
            sub="No operational expenses or payroll vouchers recorded for this filter." 
          />
        ) : (
          <div className="overflow-x-auto -mx-4 px-4 mt-3">
            <table className="w-full text-sm min-w-[800px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Vendor / Voucher</th>
                  <th className="py-2 pr-3">Payment Mode</th>
                  <th className="py-2 pr-3">Approved By</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right" />
                </tr>
              </thead>
              <tbody>
                {unifiedLedger.map((e) => (
                  <tr key={e.id} className="border-b border-slate-50 hover:bg-mist/70 transition">
                    <td className="py-2.5 pr-3 text-xs text-slate-500 font-mono">
                      {prettyDate(e.date)}
                    </td>

                    <td className="py-2.5 pr-3">
                      <span 
                        className="inline-flex items-center gap-1.5 text-xs font-bold" 
                        style={{ color: CATEGORY_COLORS[e.category] || '#64748B' }}
                      >
                        <span 
                          className="w-2 h-2 rounded-full" 
                          style={{ background: CATEGORY_COLORS[e.category] || '#64748B' }} 
                        />
                        {e.category}
                      </span>
                    </td>

                    <td className="py-2.5 pr-3 text-xs font-semibold text-ink-900 max-w-[240px] truncate">
                      {e.description}
                    </td>

                    <td className="py-2.5 pr-3 text-xs text-slate-500">
                      <div>{e.vendor}</div>
                      <div className="text-[10px] font-mono text-slate-400">{e.receiptNo}</div>
                    </td>

                    <td className="py-2.5 pr-3">
                      <Badge tone={e.mode === 'Cash' ? 'amber' : 'blue'}>
                        {e.mode}
                      </Badge>
                    </td>

                    <td className="py-2.5 pr-3 text-xs text-slate-500">
                      {e.approvedBy}
                    </td>

                    <td className="py-2.5 pr-3 text-right font-display font-extrabold text-ink-900">
                      {formatPKR(e.amount)}
                    </td>

                    <td className="py-2.5 text-right">
                      {e.isPayroll ? (
                        <span className="text-[10px] font-bold text-royal-600 bg-royal-50 px-2 py-0.5 rounded border border-royal-200">
                          Payroll Locked
                        </span>
                      ) : (
                        <button 
                          onClick={() => removeExpense(e.id)} 
                          className="text-slate-300 hover:text-rose-500 transition p-1 rounded" 
                          aria-label="Delete expense"
                          title="Delete expense entry"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal: Log Campus Expense */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Log Campus Operating Expense">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Expense Date">
            <Input 
              type="date" 
              value={form.date} 
              onChange={(e) => setForm({ ...form, date: e.target.value })} 
            />
          </Field>

          <Field label="Expense Category">
            <Select 
              value={form.category} 
              onChange={(e) => setForm({ ...form, category: e.target.value as Expense['category'] })}
            >
              {CATEGORIES.filter(c => c !== 'Faculty Salaries').map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>

          <div className="sm:col-span-2">
            <Field label="Description / Details *">
              <Input 
                required
                value={form.description} 
                onChange={(e) => setForm({ ...form, description: e.target.value })} 
                placeholder="e.g. Monthly Electricity Bill — GEPCO Campus 1" 
              />
            </Field>
          </div>

          <Field label="Vendor / Payee">
            <Input 
              value={form.vendor} 
              onChange={(e) => setForm({ ...form, vendor: e.target.value })} 
              placeholder="e.g. GEPCO / Stationary Mart" 
            />
          </Field>

          <Field label="Receipt / Bill No (Optional)">
            <Input 
              value={form.receiptNo} 
              onChange={(e) => setForm({ ...form, receiptNo: e.target.value })} 
              placeholder="e.g. BILL-99824" 
            />
          </Field>

          <Field label="Campus Branch">
            <Select 
              value={form.branch} 
              onChange={(e) => setForm({ ...form, branch: e.target.value as BranchKey })}
            >
              <option value="CAMPUS_1">Campus 1 (Main)</option>
              <option value="CAMPUS_2">Campus 2</option>
              <option value="GIRLS_WING">Girls Wing</option>
            </Select>
          </Field>

          <Field label="Payment Mode">
            <Select 
              value={form.mode} 
              onChange={(e) => setForm({ ...form, mode: e.target.value as 'Cash' | 'Bank' })}
            >
              <option value="Cash">Cash</option>
              <option value="Bank">Bank Transfer</option>
            </Select>
          </Field>

          <div className="sm:col-span-2">
            <Field label="Amount (PKR) *">
              <Input 
                type="number" 
                min={1} 
                required
                value={form.amount || ''} 
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} 
                placeholder="0"
              />
            </Field>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-100">
          <Button variant="white" onClick={() => setShowNew(false)}>
            Cancel
          </Button>
          <Button onClick={saveExpense} className="!bg-royal-600 hover:!bg-royal-700 text-white font-bold">
            <Plus size={15} /> Record Expense
          </Button>
        </div>
      </Modal>
    </div>
  );
}