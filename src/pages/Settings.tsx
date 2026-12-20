import { useState } from 'react';
import {
  Cloud,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  Lock,
  Mail,
  Eye,
  EyeOff,
  PowerOff,
  ShieldAlert
} from 'lucide-react';
import { Badge, Button, Card, Field, Input, SectionTitle, Select } from '../components/ui';
import { useStore } from '../lib/store';
import type { Desk, DeskScope, Teacher } from '../lib/types';
import { CAMPUS, formatTime12, prettyDate, uid } from '../lib/utils';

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

function generateTeacherPassword() {
  const words = ['Tca', 'Prof', 'Lead', 'Edu', 'Pass'];
  const randomWord = words[Math.floor(Math.random() * words.length)];
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `${randomWord}@${randomNum}`;
}

export function Settings() {
  const { state, setState, desk, pushToast, logAudit, queueMutation, forceSyncNow } = useStore();
  const [pins, setPins] = useState<Record<string, string>>({});
  const [teacherPasswords, setTeacherPasswords] = useState<Record<string, string>>({});
  const [teacherEmails, setTeacherEmails] = useState<Record<string, string>>({});
  const [showTeacherPassword, setShowTeacherPassword] = useState<Record<string, boolean>>({});

  const [newDesk, setNewDesk] = useState({
    name: '',
    title: '',
    email: '',
    token: '',
    scopes: ['dashboard'] as DeskScope[]
  });
  const [isSyncing, setIsSyncing] = useState(false);

  // --------------------------------------------------------------------------
  // 1. DESK TOKEN & SESSION SECURITY (6-DIGIT PIN)
  // --------------------------------------------------------------------------
  const saveDeskPin = (deskId: string) => {
    if (state.isReadOnly) {
      pushToast('Cannot modify desk token: Academy is in Read-Only Mode.', 'error');
      return;
    }

    const pin = (pins[deskId] ?? '').trim();
    if (!/^\d{6}$/.test(pin)) {
      pushToast('Desk token must be exactly 6 numeric digits.', 'error');
      return;
    }
    if (state.desks.some((d) => d.tokenHash === pin && d.id !== deskId)) {
      pushToast('That 6-digit token is already assigned to another terminal desk.', 'error');
      return;
    }

    const targetDesk = state.desks.find((d) => d.id === deskId);
    if (!targetDesk) return;

    const updatedDesk: Desk = { ...targetDesk, tokenHash: pin };

    setState((prev) => ({
      ...prev,
      desks: prev.desks.map((d) => (d.id === deskId ? updatedDesk : d))
    }));

    queueMutation('settings', `desk_${deskId}`, 'set', updatedDesk);
    setPins((p) => ({ ...p, [deskId]: '' }));
    logAudit('DESK_TOKEN_UPDATED', `6-digit Token changed for ${targetDesk.name}`);
    pushToast(`Token for ${targetDesk.name} updated successfully.`, 'success');
  };

  const createDesk = () => {
    if (state.isReadOnly) {
      pushToast('Cannot create desk: Academy is in Read-Only Mode.', 'error');
      return;
    }

    if (!newDesk.name.trim() || !newDesk.email.trim() || !/^\d{6}$/.test(newDesk.token)) {
      pushToast('Name, official email and an exact 6-digit numeric Token are required.', 'error');
      return;
    }
    if (state.desks.some((d) => d.tokenHash === newDesk.token)) {
      pushToast('That 6-digit Token is already in use by another desk.', 'error');
      return;
    }

    const createdDesk: Desk = {
      id: uid('DESK'),
      name: newDesk.name.trim(),
      title: newDesk.title.trim() || 'Staff Desk',
      email: newDesk.email.trim().toLowerCase(),
      tokenHash: newDesk.token.trim(),
      scopes: newDesk.scopes,
      phone: CAMPUS.helplineRaw,
      isActive: true,
      isLocked: false
    };

    setState((prev) => ({
      ...prev,
      desks: [...prev.desks, createdDesk],
    }));

    queueMutation('settings', `desk_${createdDesk.id}`, 'set', createdDesk);
    logAudit('DESK_CREATED', `${createdDesk.name} (${createdDesk.title}) registered.`);
    pushToast(`Desk account created for ${createdDesk.name}.`, 'success');
    setNewDesk({ name: '', title: '', email: '', token: '', scopes: ['dashboard'] });
  };

  const toggleScope = (scope: DeskScope) => {
    setNewDesk((d) => ({
      ...d,
      scopes: d.scopes.includes(scope)
        ? d.scopes.filter((s) => s !== scope)
        : [...d.scopes, scope]
    }));
  };

  const toggleDeskStatus = (deskId: string, currentStatus: boolean) => {
    if (state.isReadOnly) {
      pushToast('Action blocked in Read-Only Mode.', 'error');
      return;
    }

    if (deskId === 'DESK-MASTER') {
      pushToast('The master terminal desk cannot be disabled.', 'error');
      return;
    }
    const updated = state.desks.map((d) => (d.id === deskId ? { ...d, isActive: !currentStatus } : d));
    setState((prev) => ({ ...prev, desks: updated }));
    const target = updated.find((d) => d.id === deskId);
    if (target) {
      queueMutation('settings', `desk_${deskId}`, 'set', target);
      logAudit('DESK_STATUS_CHANGE', `${target.name} active state: ${!currentStatus}`);
      pushToast(`${target.name} is now ${!currentStatus ? 'Active' : 'Disabled'}.`, 'info');
    }
  };

  // Instant Kill-Switch Lock for Suspicious Desk Sessions
  const toggleDeskLock = (deskId: string, currentlyLocked?: boolean) => {
    if (state.isReadOnly) {
      pushToast('Action blocked in Read-Only Mode.', 'error');
      return;
    }

    if (deskId === 'DESK-MASTER') {
      pushToast('The master terminal desk cannot be locked.', 'error');
      return;
    }

    const isNowLocked = !currentlyLocked;
    const updated = state.desks.map((d) => (d.id === deskId ? { ...d, isLocked: isNowLocked } : d));
    setState((prev) => ({ ...prev, desks: updated }));
    const target = updated.find((d) => d.id === deskId);
    if (target) {
      queueMutation('settings', `desk_${deskId}`, 'set', target);
      logAudit('DESK_KILL_SWITCH', `${target.name} session kill-switch set to ${isNowLocked ? 'LOCKED' : 'UNLOCKED'}`);
      pushToast(`${target.name} session ${isNowLocked ? 'terminated & locked' : 'unlocked'}.`, isNowLocked ? 'warning' : 'success');
    }
  };

  // --------------------------------------------------------------------------
  // 2. FACULTY APP CREDENTIALS (EMAIL & PASSWORD AUTH)
  // --------------------------------------------------------------------------
  const updateTeacher = (id: string, field: 'classes' | 'shift' | 'status', value: string) => {
    if (state.isReadOnly) {
      pushToast('Teacher profile updates blocked in Read-Only Mode.', 'error');
      return;
    }

    const teacher = state.teachers.find((t) => t.id === id);
    if (!teacher) return;

    const updatedTeacher: Teacher = {
      ...teacher,
      [field]: field === 'classes' ? value.split(',').map((c) => c.trim()).filter(Boolean) : value,
      updatedAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === id ? updatedTeacher : t)),
    }));

    queueMutation('teachers', id, 'set', updatedTeacher);
    logAudit('TEACHER_UPDATED', `Updated ${field} for faculty: ${teacher.name || teacher.fullName}`);
    pushToast(`Updated faculty ${field}.`, 'success');
  };

  const saveTeacherCredentials = (teacherId: string) => {
    if (state.isReadOnly) {
      pushToast('Cannot modify credentials: Read-Only Mode active.', 'error');
      return;
    }

    const teacher = state.teachers.find((t) => t.id === teacherId);
    if (!teacher) return;

    const teacherName = teacher.name || teacher.fullName || 'Faculty Member';
    const newPass = (teacherPasswords[teacherId] ?? '').trim();
    const newEmail = (teacherEmails[teacherId] ?? '').trim().toLowerCase();

    if (!newPass && !newEmail) {
      pushToast('Enter a new password or email to update.', 'error');
      return;
    }

    const updatedTeacher: Teacher = {
      ...teacher,
      email: newEmail || teacher.email || `${teacherName.toLowerCase().replace(/\s+/g, '')}@tca.edu.pk`,
      updatedAt: new Date().toISOString(),
    };

    if (newPass) {
      (updatedTeacher as any).password = newPass;
      (updatedTeacher as any).pass = newPass;
    }

    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === teacherId ? updatedTeacher : t)),
    }));

    queueMutation('teachers', teacherId, 'set', updatedTeacher);
    setTeacherPasswords((p) => ({ ...p, [teacherId]: '' }));
    setTeacherEmails((e) => ({ ...e, [teacherId]: '' }));

    logAudit('TEACHER_CREDENTIALS_UPDATED', `Credentials updated for faculty: ${teacherName} (${updatedTeacher.email})`);
    pushToast(`Login credentials updated for ${teacherName}.`, 'success');
  };

  // --------------------------------------------------------------------------
  // 3. MANUAL SYNC TRIGGER
  // --------------------------------------------------------------------------
  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await forceSyncNow();
      pushToast('Batch queue committed to Firebase Firestore successfully.', 'success');
    } catch {
      pushToast('Sync failed. Please check network connectivity.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="grid xl:grid-cols-2 gap-6">
      {/* -------------------------------------------------------------------- */}
      {/* 1. TERMINAL TOKEN & DESK MANAGEMENT */}
      {/* -------------------------------------------------------------------- */}
      <Card className="p-5 border-slate-200">
        <SectionTitle
          icon={<KeyRound size={18} className="text-royal-600" />}
          title="Terminal Security & 6-Digit Token Manager"
          sub="Manage 6-digit authentication tokens, desk authorization scopes, and kill-switches"
        />

        <div className="space-y-3 mt-4">
          {state.desks.map((d) => (
            <div 
              key={d.id} 
              className={`rounded-xl border p-3.5 transition ${
                d.isLocked 
                  ? 'bg-rose-50/70 border-rose-200' 
                  : !d.isActive 
                    ? 'bg-slate-100/70 border-slate-200 opacity-70' 
                    : 'bg-slate-50/50 border-slate-200/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink-900">{d.name}</span>
                    {desk?.id === d.id && <Badge tone="blue">Active Session</Badge>}
                    {d.isLocked && <Badge tone="red">Kill-Switched</Badge>}
                    {!d.isActive && !d.isLocked && <Badge tone="amber">Disabled</Badge>}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">{d.title} • {d.email}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Permissions: <span className="font-semibold">{d.scopes.includes('*') ? 'All Desks (Full Admin)' : d.scopes.join(', ')}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit PIN"
                    value={pins[d.id] ?? ''}
                    disabled={!!state.isReadOnly}
                    onChange={(e) => setPins((p) => ({ ...p, [d.id]: e.target.value.replace(/\D/g, '') }))}
                    className="w-28 text-center font-mono text-xs font-bold tracking-widest bg-white"
                  />
                  <Button size="sm" onClick={() => saveDeskPin(d.id)} disabled={!!state.isReadOnly}>
                    Update
                  </Button>
                  {d.id !== 'DESK-MASTER' && (
                    <>
                      <Button
                        size="sm"
                        variant={d.isActive ? 'ghost' : 'outline'}
                        onClick={() => toggleDeskStatus(d.id, d.isActive)}
                        disabled={!!state.isReadOnly}
                        className="text-xs"
                      >
                        {d.isActive ? 'Disable' : 'Enable'}
                      </Button>
                      <Button
                        size="sm"
                        variant={d.isLocked ? 'dark' : 'danger'}
                        onClick={() => toggleDeskLock(d.id, d.isLocked)}
                        disabled={!!state.isReadOnly}
                        className="text-xs"
                        title={d.isLocked ? 'Unlock session' : 'Kill switch session'}
                      >
                        {d.isLocked ? <PowerOff size={13} /> : <ShieldAlert size={13} />}
                        {d.isLocked ? 'Unlock' : 'Lock'}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Create New Desk Terminal */}
        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            <UserPlus size={14} className="text-royal-600" />
            Provision New Terminal Desk
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              placeholder="Desk Full Name"
              value={newDesk.name}
              onChange={(e) => setNewDesk({ ...newDesk, name: e.target.value })}
            />
            <Input
              placeholder="Title / Role (e.g. Finance Officer)"
              value={newDesk.title}
              onChange={(e) => setNewDesk({ ...newDesk, title: e.target.value })}
            />
            <Input
              placeholder="Official Email"
              type="email"
              value={newDesk.email}
              onChange={(e) => setNewDesk({ ...newDesk, email: e.target.value })}
            />
            <Input
              placeholder="6-Digit Token PIN"
              inputMode="numeric"
              maxLength={6}
              value={newDesk.token}
              onChange={(e) => setNewDesk({ ...newDesk, token: e.target.value.replace(/\D/g, '') })}
              className="font-mono tracking-widest font-bold"
            />
          </div>

          <div className="mt-3">
            <label className="text-[11px] font-bold text-slate-500 block mb-1.5 uppercase tracking-wider">
              Assigned Permissions & Scopes
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SCOPE_OPTIONS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleScope(s.key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                    newDesk.scopes.includes(s.key)
                      ? 'bg-royal-600 border-royal-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <Button className="mt-4 w-full sm:w-auto" onClick={createDesk} disabled={!!state.isReadOnly}>
            <UserPlus size={15} /> Provision Desk Account
          </Button>
        </div>
      </Card>

      {/* -------------------------------------------------------------------- */}
      {/* 2. FACULTY PORTAL CREDENTIALS (EMAIL & PASSWORD AUTH)                */}
      {/* -------------------------------------------------------------------- */}
      <Card className="p-5 border-slate-200">
        <SectionTitle
          icon={<Users size={18} className="text-emerald-600" />}
          title="Faculty App Credentials & Allocations"
          sub="Control shifts, class allocations, and Email & Password credentials for faculty app access"
        />

        <div className="space-y-3.5 max-h-[560px] overflow-y-auto pr-1 mt-4">
          {state.teachers.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              No faculty records found. Add teachers in the Master Directory or Payroll to provision app access.
            </div>
          ) : (
            state.teachers.map((t) => {
              const facultyName = t.name || t.fullName || 'Faculty Member';
              const branchLabel = (t.branch || 'Campus 1').replace(/_/g, ' ').toUpperCase();
              const contactPhone = t.phone || (t as any).whatsapp || 'N/A';
              const assignedClasses = Array.isArray(t.classes) ? t.classes : (t as any).assignedBatches || [];
              const staffId = (t as any).staffId || t.employeeCode || `TCA-FAC-${t.id.slice(-4)}`;
              const email = t.email || `${facultyName.toLowerCase().replace(/\s+/g, '')}@tca.edu.pk`;
              const currentPass = (t as any).password || (t as any).pass || 'Tca@2025';
              const isPasswordVisible = !showTeacherPassword[t.id];

              return (
                <div key={t.id} className="rounded-xl border border-slate-200/80 p-3.5 bg-slate-50/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div>
                      <div className="text-sm font-bold text-ink-900 flex items-center gap-1.5">
                        <span>{facultyName}</span>
                        <span className="text-[10px] font-mono font-bold bg-royal-50 text-royal-700 px-1.5 py-0.5 rounded border border-royal-100">
                          {staffId}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.designation || 'Faculty'} • {branchLabel} • {contactPhone}
                      </div>
                    </div>
                    <Select
                      value={t.status || 'Active'}
                      onChange={(e) => updateTeacher(t.id, 'status', e.target.value)}
                      disabled={!!state.isReadOnly}
                      className="w-28 !py-1 text-xs"
                    >
                      <option value="Active">Active</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Resigned">Resigned</option>
                    </Select>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2">
                    <Field label="Allocated Classes (Comma-separated)">
                      <Input
                        value={assignedClasses.join(', ')}
                        disabled={!!state.isReadOnly}
                        onChange={(e) => updateTeacher(t.id, 'classes', e.target.value)}
                        className="text-xs bg-white"
                        placeholder="e.g. Matric-A, IX-Prep, O-Levels"
                      />
                    </Field>
                    <Field label="Shift Timing">
                      <Select
                        value={t.shift || 'Evening'}
                        disabled={!!state.isReadOnly}
                        onChange={(e) => updateTeacher(t.id, 'shift', e.target.value)}
                        className="text-xs bg-white"
                      >
                        <option value="Evening">Evening (02:00 PM – 08:00 PM)</option>
                        <option value="Morning">Morning (08:00 AM – 01:00 PM)</option>
                        <option value="Full Day">Full Day (08:00 AM – 06:00 PM)</option>
                      </Select>
                    </Field>
                  </div>

                  {/* Email & Password Credential Panel */}
                  <div className="p-2.5 bg-white rounded-xl border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                        <Mail size={12} className="text-royal-600" />
                        <span>Login: <strong className="font-mono text-royal-700">{email}</strong></span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-mono text-slate-600">
                        <Lock size={12} className="text-slate-400" />
                        <span>{isPasswordVisible ? currentPass : '••••••••'}</span>
                        <button
                          type="button"
                          onClick={() => setShowTeacherPassword((prev) => ({ ...prev, [t.id]: !prev[t.id] }))}
                          className="text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          {isPasswordVisible ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                      <Input
                        type="text"
                        placeholder="New Password"
                        value={teacherPasswords[t.id] ?? ''}
                        disabled={!!state.isReadOnly}
                        onChange={(e) => setTeacherPasswords((p) => ({ ...p, [t.id]: e.target.value }))}
                        className="text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setTeacherPasswords((p) => ({ ...p, [t.id]: generateTeacherPassword() }))}
                        disabled={!!state.isReadOnly}
                        className="px-2 py-1.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg whitespace-nowrap transition"
                        title="Auto-generate secure password"
                      >
                        Auto-Gen
                      </button>
                      <Button 
                        size="sm" 
                        variant="dark" 
                        onClick={() => saveTeacherCredentials(t.id)} 
                        disabled={!!state.isReadOnly}
                        className="text-xs"
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* -------------------------------------------------------------------- */}
      {/* 3. FIRESTORE 10-SECOND BULK ENGINE STATUS                            */}
      {/* -------------------------------------------------------------------- */}
      <Card className="p-5 border-slate-200 xl:col-span-2">
        <SectionTitle
          icon={<Cloud size={18} className="text-royal-600" />}
          title="Firebase 10-Second Bulk Sync Engine"
          sub={`Active Project: ${state.sync.project}`}
          right={
            <div className="flex items-center gap-2">
              <Badge tone={state.sync.networkOnline ? 'green' : 'red'}>
                {state.sync.networkOnline ? (
                  <span className="flex items-center gap-1"><Wifi size={12} /> Internet Online</span>
                ) : (
                  <span className="flex items-center gap-1"><WifiOff size={12} /> Offline Mode</span>
                )}
              </Badge>
              <Badge tone={state.sync.status === 'Live' ? 'green' : state.sync.status === 'Syncing' ? 'blue' : 'amber'}>
                {state.sync.status}
              </Badge>
            </div>
          }
        />

        <div className="grid md:grid-cols-3 gap-4 mt-4 bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              state.sync.status === 'Live' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-900">10-Second Batch Buffer</div>
              <div className="text-[11px] text-slate-500">Auto-commits every 10,000ms</div>
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-ink-900">Buffer Queue Status</div>
            <div className="text-sm font-mono font-bold text-royal-600 mt-0.5">
              {state.sync.pendingCount} pending mutation(s)
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-ink-900">Last Synced Timestamp</div>
            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
              {prettyDate(state.sync.lastSync.slice(0, 10))} at {formatTime12(state.sync.lastSync.slice(11, 16))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-500 max-w-xl">
            Mutations across all terminals (Fees, Admissions, Examinations, Diary, Gate Attendance, Payroll) are buffered and committed in bulk batches to prevent quota limits and race conditions.
          </p>
          <Button
            onClick={handleManualSync}
            disabled={isSyncing || state.sync.pendingCount === 0}
            variant="primary"
          >
            <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
            {isSyncing ? 'Committing Batch...' : 'Flush & Sync Now'}
          </Button>
        </div>
      </Card>
    </div>
  );
}