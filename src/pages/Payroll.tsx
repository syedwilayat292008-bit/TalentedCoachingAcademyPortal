import { Banknote, CheckCircle2, Printer, Send, Smartphone } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Badge, Button, Card, Input, SectionTitle, Select } from '../components/ui';
import { useStore } from '../lib/store';
import type { PayrollRecord } from '../lib/types';
import { A5_CSS, printHtml, voucherHtml } from '../lib/print';
import { formatPKR, isoDate, prettyDate, voucherSerial } from '../lib/utils';

export function Payroll() {
  const { state, setState, pushToast, logAudit } = useStore();
  const [month, setMonth] = useState('December 2026');
  const months = ['December 2026', 'November 2026'];

  const records = useMemo(() => state.payroll.filter((p) => p.month === month), [state.payroll, month]);
  const net = (r: PayrollRecord) => r.basic + r.allowances - r.deductions;
  const totalNet = records.reduce((s, r) => s + net(r), 0);
  const paid = records.filter((r) => r.status === 'Paid');
  const pending = records.filter((r) => r.status === 'Pending');

  const updateDeduction = (id: string, value: number) => {
    setState((prev) => ({ ...prev, payroll: prev.payroll.map((r) => (r.id === id ? { ...r, deductions: Math.max(0, value) } : r)) }));
  };

  const disburse = (rec: PayrollRecord, method: 'Cash' | 'Bank') => {
    const teacher = state.teachers.find((t) => t.id === rec.teacherId);
    const seq = state.counters.voucher;
    const voucher = voucherSerial(new Date().getFullYear(), seq);
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((r) => (r.id === rec.id ? { ...r, status: 'Paid', voucherNo: voucher, paidDate: isoDate(), method } : r)),
      counters: { ...prev.counters, voucher: seq + 1 },
    }));
    logAudit('Payroll voucher', `${voucher} disbursed to ${teacher?.name ?? rec.teacherId} (${method})`);
    pushToast(`Voucher ${voucher} issued — ${formatPKR(net(rec))} via ${method}.`);
  };

  const printVoucher = async (rec: PayrollRecord) => {
    const teacher = state.teachers.find((t) => t.id === rec.teacherId);
    if (!teacher) return;
    const html = await voucherHtml(rec, teacher);
    printHtml(`Voucher ${rec.voucherNo ?? rec.id}`, html, A5_CSS);
  };

  const pushPayslip = (rec: PayrollRecord) => {
    setState((prev) => ({ ...prev, payroll: prev.payroll.map((r) => (r.id === rec.id ? { ...r, payslipPushed: true } : r)) }));
    const teacher = state.teachers.find((t) => t.id === rec.teacherId);
    logAudit('Payslip pushed', `Mobile payslip sent to ${teacher?.name ?? rec.teacherId}`);
    pushToast(`Payslip pushed to ${teacher?.name ?? 'faculty'}'s TCA Mobile app.`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 bg-gradient-to-br from-ink-900 to-royal-700 !border-0 text-white">
          <div className="text-[10px] uppercase tracking-widest font-bold text-slate-300">Pay Month</div>
          <Select value={month} onChange={(e) => setMonth(e.target.value)} className="mt-1.5 !bg-white/10 !border-white/20 !text-white font-bold">
            {months.map((m) => <option key={m} className="text-ink-900">{m}</option>)}
          </Select>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total Payable</div>
          <div className="font-display text-xl font-extrabold text-ink-900 mt-1">{formatPKR(totalNet)}</div>
          <div className="text-[10px] text-slate-400">{records.length} faculty members</div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Disbursed</div>
          <div className="font-display text-xl font-extrabold text-emerald-600 mt-1">{formatPKR(paid.reduce((s, r) => s + net(r), 0))}</div>
          <div className="text-[10px] text-slate-400">{paid.length} vouchers issued</div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Pending</div>
          <div className="font-display text-xl font-extrabold text-amber-600 mt-1">{formatPKR(pending.reduce((s, r) => s + net(r), 0))}</div>
          <div className="text-[10px] text-slate-400">{pending.length} awaiting disbursement</div>
        </Card>
      </div>

      <Card className="p-4">
        <SectionTitle
          icon={<Banknote size={17} />}
          title="Faculty Payroll Desk"
          sub="Monthly remuneration, deductions, disbursement vouchers and mobile payslip push"
        />
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="w-full text-sm min-w-[880px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-3">Faculty</th>
                <th className="py-2 pr-3 text-right">Basic</th>
                <th className="py-2 pr-3 text-right">Allowances</th>
                <th className="py-2 pr-3 text-right">Deductions</th>
                <th className="py-2 pr-3 text-right">Net Payable</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const t = state.teachers.find((x) => x.id === r.teacherId);
                if (!t) return null;
                return (
                  <tr key={r.id} className="border-b border-slate-50 hover:bg-mist/70 transition">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={t.name} tone={t.tone} size={34} />
                        <div>
                          <div className="font-bold text-ink-900 text-xs">{t.name}</div>
                          <div className="text-[10px] text-slate-400">{t.designation}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-xs font-semibold tabular-nums">{formatPKR(r.basic)}</td>
                    <td className="py-2.5 pr-3 text-right text-xs font-semibold text-emerald-600 tabular-nums">+{formatPKR(r.allowances)}</td>
                    <td className="py-2.5 pr-3 text-right">
                      <Input
                        type="number" min={0}
                        value={r.deductions}
                        disabled={r.status === 'Paid'}
                        onChange={(e) => updateDeduction(r.id, Number(e.target.value))}
                        className="w-24 text-right ml-auto !py-1"
                      />
                    </td>
                    <td className="py-2.5 pr-3 text-right font-display font-extrabold text-ink-900 tabular-nums">{formatPKR(net(r))}</td>
                    <td className="py-2.5 pr-3">
                      {r.status === 'Paid' ? (
                        <div>
                          <Badge tone="green"><CheckCircle2 size={10} /> Paid</Badge>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">{r.voucherNo}{r.paidDate ? ` • ${prettyDate(r.paidDate)}` : ''}</div>
                        </div>
                      ) : (
                        <Badge tone="amber">Pending</Badge>
                      )}
                    </td>
                    <td className="py-2.5">
                      <div className="flex justify-end gap-1.5 flex-wrap">
                        {r.status === 'Pending' ? (
                          <>
                            <Button size="sm" variant="outline" onClick={() => disburse(r, 'Cash')}>Pay Cash</Button>
                            <Button size="sm" onClick={() => disburse(r, 'Bank')}>Pay Bank</Button>
                          </>
                        ) : (
                          <>
                            <Button size="sm" variant="white" onClick={() => printVoucher(r)}><Printer size={13} /> Voucher</Button>
                            {r.payslipPushed ? (
                              <Badge tone="green" className="self-center"><Smartphone size={10} /> Payslip pushed</Badge>
                            ) : (
                              <Button size="sm" variant="dark" onClick={() => pushPayslip(r)}><Send size={13} /> Push Payslip</Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-400 mt-3">
          Deductions stay editable until disbursement. Once paid, a numbered voucher (TCA-PV-YYYY-XXXX) is locked to the record and printable for audit.
        </p>
      </Card>
    </div>
  );
}
