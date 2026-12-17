import { Cloud, KeyRound, RefreshCw, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Card, Field, Input, SectionTitle, Select, Toggle } from '../components/ui';
import { useStore } from '../lib/store';
import type { DeskScope } from '../lib/types';
import { CAMPUS, formatTime12, prettyDate } from '../lib/utils';

const SCOPE_OPTIONS: { key: DeskScope; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'admissions', label: 'Admissions' },
  { key: 'students', label: 'Students' },
  { key: 'finance', label: 'Finance' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'examinations', label: 'Examinations' },
  { key: 'diary', label: 'Diary' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'payroll', label: 'Payroll' },
  { key: 'settings', label: 'Settings' },
];

export function Settings() {
  const { state, setState, desk, pushToast, logAudit, resetAll } = useStore();
  const [pins, setPins] = useState<Record<string, string>>({});
  const [newDesk, setNewDesk] = useState({ name: '', title: '', email: '', pin: '', scopes: ['dashboard'] as DeskScope[] });

  const savePin = (deskId: string) => {
    const pin = (pins[deskId] ?? '').trim();
    if (!/^\d{4}$/.test(pin)) {
      pushToast('PIN must be exactly 4 digits.', 'error');
      return;
    }
    if (state.desks.some((d) => d.pin === pin && d.id !== deskId)) {
      pushToast('That PIN is already assigned to another desk.', 'error');
      return;
    }
    setState((prev) => ({ ...prev, desks: prev.desks.map((d) => (d.id === deskId ? { ...d, pin } : d)) }));
    setPins((p) => ({ ...p, [deskId]: '' }));
    logAudit('PIN updated', `Desk PIN changed for ${state.desks.find((d) => d.id === deskId)?.name}`);
    pushToast('Desk PIN updated successfully.');
  };

  const createDesk = () => {
    if (!newDesk.name.trim() || !newDesk.email.trim() || !/^\d{4}$/.test(newDesk.pin)) {
      pushToast('Name, email and a 4-digit PIN are required.', 'error');
      return;
    }
    if (state.desks.some((d) => d.pin === newDesk.pin)) {
      pushToast('That PIN is already in use.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      desks: [...prev.desks, {
        id: `desk-${Date.now().toString(36)}`,
        name: newDesk.name.trim(),
        title: newDesk.title.trim() || 'Staff Desk',
        email: newDesk.email.trim(),
        pin: newDesk.pin,
        scopes: newDesk.scopes,
        phone: CAMPUS.helplineRaw,
      }],
    }));
    logAudit('Account created', `${newDesk.name} — ${newDesk.title}`);
    pushToast(`Account created for ${newDesk.name}.`);
    setNewDesk({ name: '', title: '', email: '', pin: '', scopes: ['dashboard'] });
  };

  const toggleScope = (scope: DeskScope) => {
    setNewDesk((d) => ({ ...d, scopes: d.scopes.includes(scope) ? d.scopes.filter((s) => s !== scope) : [...d.scopes, scope] }));
  };

  const updateTeacher = (id: string, field: 'classes' | 'shift' | 'status', value: string) => {
    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === id ? { ...t, [field]: field === 'classes' ? value.split(',').map((c) => c.trim()).filter(Boolean) : value } : t)),
    }));
  };

  const toggleSync = (on: boolean) => {
    setState((prev) => ({ ...prev, sync: { ...prev.sync, status: on ? 'Live' : 'Paused', lastSync: on ? new Date().toISOString() : prev.sync.lastSync } }));
    pushToast(on ? 'Firebase sync resumed — live heartbeat active.' : 'Firebase sync paused.', 'info');
  };

  const syncNow = () => {
    setState((prev) => ({ ...prev, sync: { ...prev.sync, lastSync: new Date().toISOString(), pending: 0 } }));
    pushToast('Sync complete — all records pushed to Firebase.');
  };

  return (
    <div className="grid xl:grid-cols-2 gap-4">
      {/* PIN manager */}
      <Card className="p-4">
        <SectionTitle icon={<KeyRound size={17} />} title="Quick PIN Manager" sub="4-digit PINs for executive desk authentication" />
        <div className="space-y-3">
          {state.desks.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3">
              <div className="flex-1 min-w-[160px]">
                <div className="text-sm font-bold text-ink-900">{d.name} {desk?.id === d.id && <Badge tone="blue" className="ml-1">You</Badge>}</div>
                <div className="text-[11px] text-slate-400">{d.title} • {d.email}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Access: {d.scopes.includes('*') ? 'Full super-admin & executive' : d.scopes.join(', ')}</div>
              </div>
              <Input
                type="password" inputMode="numeric" maxLength={4} placeholder="New PIN"
                value={pins[d.id] ?? ''}
                onChange={(e) => setPins((p) => ({ ...p, [d.id]: e.target.value.replace(/\D/g, '') }))}
                className="w-24 text-center font-mono"
              />
              <Button size="sm" onClick={() => savePin(d.id)}>Update</Button>
            </div>
          ))}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Create Account / Desk</div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            <Input placeholder="Full name" value={newDesk.name} onChange={(e) => setNewDesk({ ...newDesk, name: e.target.value })} />
            <Input placeholder="Title / role" value={newDesk.title} onChange={(e) => setNewDesk({ ...newDesk, title: e.target.value })} />
            <Input placeholder="Email" value={newDesk.email} onChange={(e) => setNewDesk({ ...newDesk, email: e.target.value })} />
            <Input placeholder="4-digit PIN" inputMode="numeric" maxLength={4} value={newDesk.pin} onChange={(e) => setNewDesk({ ...newDesk, pin: e.target.value.replace(/\D/g, '') })} className="font-mono" />
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {SCOPE_OPTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => toggleScope(s.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                  newDesk.scopes.includes(s.key) ? 'bg-royal-500 border-royal-500 text-white' : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <Button className="mt-3" onClick={createDesk}><UserPlus size={14} /> Create Desk Account</Button>
        </div>
      </Card>

      {/* Teacher authorization */}
      <Card className="p-4">
        <SectionTitle icon={<Users size={17} />} title="Teacher Mobile Authorization" sub="Class & shift access for the TCA Mobile teacher portal" />
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {state.teachers.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-ink-900">{t.name}</div>
                  <div className="text-[11px] text-slate-400">{t.designation} • PIN <span className="font-mono">{t.pin}</span></div>
                </div>
                <Select value={t.status} onChange={(e) => updateTeacher(t.id, 'status', e.target.value)} className="w-28 !py-1 text-xs">
                  <option>Active</option>
                  <option>On Leave</option>
                </Select>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 mt-2">
                <Field label="Authorized Classes (comma separated)">
                  <Input value={t.classes.join(', ')} onChange={(e) => updateTeacher(t.id, 'classes', e.target.value)} className="text-xs" />
                </Field>
                <Field label="Shift">
                  <Select value={t.shift} onChange={(e) => updateTeacher(t.id, 'shift', e.target.value)} className="text-xs">
                    <option>Evening (02:00 PM – 08:00 PM)</option>
                    <option>Morning (08:00 AM – 01:00 PM)</option>
                  </Select>
                </Field>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Firebase sync */}
      <Card className="p-4">
        <SectionTitle
          icon={<Cloud size={17} />}
          title="Firebase Sync Indicator"
          sub={`Project: ${state.sync.project}`}
          right={<Badge tone={state.sync.status === 'Live' ? 'green' : 'amber'}>{state.sync.status}</Badge>}
        />
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${state.sync.status === 'Live' ? 'bg-emerald-50 text-emerald-600 pulse-ring' : 'bg-amber-50 text-amber-500'}`}>
            <ShieldCheck size={26} />
          </div>
          <div className="flex-1">
            <div className="text-sm font-bold text-ink-900">
              {state.sync.status === 'Live' ? 'Realtime sync active' : 'Sync paused — changes queue locally'}
            </div>
            <div className="text-[11px] text-slate-400">
              Last sync: {prettyDate(state.sync.lastSync.slice(0, 10))} {formatTime12(state.sync.lastSync.slice(11, 16))} • {state.sync.pending} record(s) in queue
            </div>
          </div>
          <Toggle on={state.sync.status === 'Live'} onChange={toggleSync} />
        </div>
        <div className="flex gap-2 mt-4">
          <Button variant="outline" onClick={syncNow} disabled={state.sync.status !== 'Live'}><RefreshCw size={14} /> Sync Now</Button>
          <Button variant="danger" onClick={() => { resetAll(); pushToast('Demo data reset to factory seed.', 'info'); }}>Reset Demo Data</Button>
        </div>
        <p className="text-[11px] text-slate-400 mt-3">
          All desks write to the same campus dataset: students, fees, gate scans, results, diary, expenses and payroll stay consistent across portal and mobile.
        </p>
      </Card>
    </div>
  );
}
