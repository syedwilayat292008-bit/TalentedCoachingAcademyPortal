import { Camera, CameraOff, CheckCheck, Fingerprint, ScanLine, Volume2, Zap } from 'lucide-react';
import jsQR from 'jsqr';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Badge, Button, Card, ProgressBar, SectionTitle, Select, statusTone } from '../components/ui';
import { useStore } from '../lib/store';
import type { AttendanceScan, ScanResult } from '../lib/types';
import { playValidEntry, playWarningBuzz } from '../lib/sound';
import { formatTime12, isoDate, nowTime, uid } from '../lib/utils';

interface ScanFeedback { scan: AttendanceScan; student: { name: string; program: string; outstanding: number } | null }

export function Attendance() {
  const { state, setState, pushToast, logAudit } = useStore();
  const today = isoDate();

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const cooldownRef = useRef<{ id: string; at: number }>({ id: '', at: 0 });

  const [cameraOn, setCameraOn] = useState(false);
  const [camError, setCamError] = useState('');
  const [demoStudent, setDemoStudent] = useState('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [roster, setRoster] = useState<Record<string, boolean>>({});

  const activeStudents = useMemo(() => state.students.filter((s) => s.status === 'Active'), [state.students]);
  const todayScans = useMemo(() => state.scans.filter((s) => s.date === today), [state.scans, today]);
  const presentIds = new Set(todayScans.filter((s) => s.result === 'Valid Entry' || s.result === 'Late Entry').map((s) => s.studentId));
  const pct = activeStudents.length ? Math.round((presentIds.size / activeStudents.length) * 100) : 0;

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => () => stopCamera(), []);

  const processScan = (rawId: string, method: AttendanceScan['method']) => {
    const id = rawId.includes('|') ? rawId.split('|')[2] : rawId.trim();
    const student = state.students.find((s) => s.id === id || s.id.toLowerCase() === id.toLowerCase());
    const now = Date.now();
    if (cooldownRef.current.id === id && now - cooldownRef.current.at < 3000) return;
    cooldownRef.current = { id, at: now };

    let result: ScanResult;
    if (!student) result = 'Inactive Record';
    else if (student.status !== 'Active') result = 'Inactive Record';
    else if (presentIds.has(student.id)) result = 'Duplicate Scan';
    else if (student.outstanding > 0) result = 'Fee Defaulter';
    else {
      const mins = new Date().getHours() * 60 + new Date().getMinutes();
      result = mins > 14 * 60 + 30 ? 'Late Entry' : 'Valid Entry';
    }

    const ok = result === 'Valid Entry' || result === 'Late Entry';
    if (ok) playValidEntry(); else playWarningBuzz();

    const scan: AttendanceScan = {
      id: uid('SCAN'),
      date: today,
      time: nowTime(),
      studentId: student?.id ?? id,
      studentName: student?.name ?? 'Unknown Card',
      program: student?.program ?? '—',
      method,
      result,
    };
    setState((prev) => ({ ...prev, scans: [scan, ...prev.scans] }));
    setFeedback({ scan, student: student ? { name: student.name, program: student.program, outstanding: student.outstanding } : null });
    if (student) logAudit('Gate entry', `${student.name} — ${result} (${method})`, 'Gate Scanner');
  };

  const scanLoop = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!canvasRef.current) canvasRef.current = document.createElement('canvas');
    const canvas = canvasRef.current;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx && canvas.width > 0) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code && code.data) {
          processScan(code.data, 'QR');
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanLoop);
  };

  const startCamera = async () => {
    setCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      rafRef.current = requestAnimationFrame(scanLoop);
    } catch {
      setCamError('Web camera is unavailable in this environment — use the Demo Gate Scan panel below.');
    }
  };

  const markRoster = (id: string, val: boolean) => setRoster((r) => ({ ...r, [id]: val }));

  const bulkCheckIn = () => {
    const pending = activeStudents.filter((s) => roster[s.id] && !presentIds.has(s.id));
    if (pending.length === 0) {
      pushToast('No roster students left to check in.', 'info');
      return;
    }
    const newScans: AttendanceScan[] = pending.map((s) => ({
      id: uid('SCAN'),
      date: today,
      time: nowTime(),
      studentId: s.id,
      studentName: s.name,
      program: s.program,
      method: 'Manual',
      result: s.outstanding > 0 ? 'Fee Defaulter' : 'Valid Entry',
    }));
    setState((prev) => ({ ...prev, scans: [...newScans, ...prev.scans] }));
    playValidEntry();
    setRoster({});
    logAudit('Bulk check-in', `${pending.length} students marked present via roster`, 'Front Desk');
    pushToast(`${pending.length} students checked in from the roster.`);
  };

  const resultTone = (r: ScanResult) => statusTone(r);

  return (
    <div className="grid xl:grid-cols-3 gap-4">
      {/* Scanner */}
      <div className="space-y-4">
        <Card className="overflow-hidden">
          <div className="bg-ink-900 text-white p-4 flex items-center justify-between">
            <div>
              <div className="font-display font-bold flex items-center gap-2"><ScanLine size={17} className="text-royal-300" /> Gate QR Scanner</div>
              <div className="text-[11px] text-slate-400">Web-camera scanning of PVC card QR payloads</div>
            </div>
            <Button size="sm" variant={cameraOn ? 'danger' : 'primary'} onClick={cameraOn ? stopCamera : startCamera}>
              {cameraOn ? <><CameraOff size={13} /> Stop</> : <><Camera size={13} /> Start Camera</>}
            </Button>
          </div>
          <div className="relative bg-slate-950 aspect-video flex items-center justify-center">
            <video ref={videoRef} className={`w-full h-full object-cover ${cameraOn ? '' : 'hidden'}`} muted playsInline />
            {cameraOn && (
              <>
                <div className="absolute inset-8 border-2 border-royal-400/70 rounded-2xl pointer-events-none" />
                <div className="absolute left-8 right-8 h-0.5 bg-royal-400/80 scanline rounded-full" />
              </>
            )}
            {!cameraOn && (
              <div className="text-center px-6">
                <Fingerprint size={34} className="mx-auto text-slate-600 mb-2" />
                <p className="text-slate-400 text-xs">Camera off. Start the camera to scan PVC QR codes, or use the demo panel.</p>
                {camError && <p className="text-amber-400 text-[11px] mt-2">{camError}</p>}
              </div>
            )}
          </div>
          <div className="p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Demo Gate Scan (no camera needed)</div>
            <div className="flex gap-2">
              <Select value={demoStudent} onChange={(e) => setDemoStudent(e.target.value)} className="flex-1">
                <option value="">Select a student card…</option>
                {state.students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.id} ({s.status})</option>)}
              </Select>
              <Button onClick={() => demoStudent && processScan(demoStudent, 'QR')} disabled={!demoStudent}><Zap size={14} /> Scan</Button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Volume2 size={12} /> Pleasant chime for valid entries • warning buzz for defaulters & inactive records
            </div>
          </div>
        </Card>

        {/* Feedback banner */}
        {feedback && (
          <div className={`rounded-2xl p-4 border-2 ${
            feedback.scan.result === 'Valid Entry' || feedback.scan.result === 'Late Entry'
              ? 'bg-emerald-50 border-emerald-300'
              : 'bg-rose-50 border-rose-300'
          }`}>
            <div className="flex items-center gap-3">
              <Avatar name={feedback.scan.studentName} tone={feedback.scan.studentId.length} size={44} />
              <div className="flex-1 min-w-0">
                <div className="font-display font-extrabold text-ink-900">{feedback.scan.studentName}</div>
                <div className="text-[11px] text-slate-500">{feedback.scan.program} • {formatTime12(feedback.scan.time.slice(0, 5))} • {feedback.scan.method}</div>
                {feedback.student && feedback.student.outstanding > 0 && (
                  <div className="text-[11px] font-bold text-rose-600 mt-0.5">Outstanding dues: Rs {feedback.student.outstanding.toLocaleString()} — collect at cashier desk</div>
                )}
              </div>
              <Badge tone={resultTone(feedback.scan.result)} className="!text-sm !px-3 !py-1">{feedback.scan.result}</Badge>
            </div>
          </div>
        )}

        {/* Live gauge */}
        <Card className="p-4">
          <SectionTitle icon={<CheckCheck size={17} />} title="Real-Time Attendance" sub="Today's gate presence vs active register" />
          <div className="flex items-center gap-5">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                <circle
                  cx="50" cy="50" r="42" fill="none" stroke={pct >= 75 ? '#059669' : pct >= 50 ? '#2563EB' : '#F59E0B'}
                  strokeWidth="12" strokeLinecap="round"
                  strokeDasharray={`${(pct / 100) * 263.9} 263.9`}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display font-extrabold text-2xl text-ink-900">{pct}%</span>
                <span className="text-[9px] font-bold text-slate-400 uppercase">Present</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              {(['Valid Entry', 'Late Entry', 'Fee Defaulter', 'Inactive Record'] as ScanResult[]).map((r) => {
                const n = todayScans.filter((s) => s.result === r).length;
                return (
                  <div key={r} className="flex items-center justify-between">
                    <Badge tone={resultTone(r)}>{r}</Badge>
                    <span className="font-bold text-ink-900 tabular-nums">{n}</span>
                  </div>
                );
              })}
              <ProgressBar pct={pct} color={pct >= 75 ? '#059669' : '#2563EB'} />
            </div>
          </div>
        </Card>
      </div>

      {/* Roster + log */}
      <div className="xl:col-span-2 space-y-4">
        <Card className="p-4">
          <SectionTitle
            icon={<CheckCheck size={17} />}
            title="Manual Bulk Roster Check-In"
            sub="For classes entering together — tick and commit in one tap"
            right={
              <div className="flex gap-2">
                <Button size="sm" variant="white" onClick={() => setRoster(Object.fromEntries(activeStudents.map((s) => [s.id, true])))}>Select All</Button>
                <Button size="sm" onClick={bulkCheckIn}><CheckCheck size={13} /> Check In Selected</Button>
              </div>
            }
          />
          <div className="grid sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {activeStudents.map((s) => {
              const already = presentIds.has(s.id);
              return (
                <button
                  key={s.id}
                  disabled={already}
                  onClick={() => markRoster(s.id, !roster[s.id])}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    already ? 'bg-emerald-50/60 border-emerald-100 opacity-70' :
                    roster[s.id] ? 'bg-royal-50 border-royal-300 shadow-sm' : 'bg-white border-slate-100 hover:border-royal-200'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-md border-2 flex items-center justify-center text-white text-[11px] ${
                    already ? 'bg-emerald-500 border-emerald-500' : roster[s.id] ? 'bg-royal-500 border-royal-500' : 'border-slate-300'
                  }`}>
                    {(already || roster[s.id]) && '✓'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-ink-900 truncate">{s.name}</span>
                    <span className="block text-[10px] text-slate-400 truncate">{s.program}{s.outstanding > 0 ? ' • dues' : ''}</span>
                  </span>
                  {already && <Badge tone="green">In</Badge>}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-4">
          <SectionTitle icon={<ScanLine size={17} />} title="Today's Gate Log" sub={`${todayScans.length} scans recorded`} />
          <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
            {todayScans.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-mist transition">
                <span className="font-mono text-[11px] text-slate-400 w-16 shrink-0">{formatTime12(s.time.slice(0, 5))}</span>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-bold text-ink-900">{s.studentName}</span>
                  <span className="text-[10px] text-slate-400 ml-2">{s.program}</span>
                </div>
                <Badge tone="slate">{s.method}</Badge>
                <Badge tone={resultTone(s.result)}>{s.result}</Badge>
              </div>
            ))}
            {todayScans.length === 0 && <p className="text-xs text-slate-400 py-6 text-center">No scans yet today.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
