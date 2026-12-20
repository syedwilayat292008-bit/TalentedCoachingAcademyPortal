import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCheck,
  Fingerprint,
  ScanLine,
  Volume2,
  Zap,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  MessageCircle,
  Search,
  Users,
  Lock,
  CalendarOff,
  GraduationCap
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  ProgressBar,
  SectionTitle,
  statusTone
} from '../components/ui';
import { useStore } from '../lib/store';
import type { AttendanceScan, ScanResult, Student, Teacher } from '../lib/types';
import { playValidEntry, playWarningBuzz } from '../lib/sound';
import {
  formatTime12,
  isoDate,
  nowTime,
  sigFor,
  uid,
  cleanPkPhone
} from '../lib/utils';

interface ScanFeedback {
  scan: AttendanceScan;
  student: Student | null;
  teacher?: Teacher | null;
  signatureValid: boolean;
  isFaculty?: boolean;
}

export function Attendance() {
  const { state, setState, pushToast, logAudit, queueMutation } = useStore();
  const today = isoDate();

  // -------------------------------------------------------------
  // SUNDAY & SHIFT TIMING PROTECTION (02:00 PM - 08:00 PM PKT)
  // -------------------------------------------------------------
  const now = new Date();
  const isSunday = now.getDay() === 0; // 0 = Sunday
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const isWithinShiftHours = currentMinutes >= 14 * 60 && currentMinutes < 20 * 60; // 14:00 to 20:00
  const isShiftOpen = !isSunday && isWithinShiftHours;
  const isTurnstileLocked = isSunday || !isShiftOpen || !!state.isReadOnly;

  // Scanner Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameId = useRef<number>(0);
  const lastScanTimestamp = useRef<number>(0);
  const cooldownRef = useRef<{ id: string; at: number }>({ id: '', at: 0 });
  const barcodeBuffer = useRef<string>('');
  const lastKeyTime = useRef<number>(0);

  // UI States
  const [cameraOn, setCameraOn] = useState(false);
  const [camError, setCamError] = useState('');
  const [manualIdInput, setManualIdInput] = useState('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [rosterSelection, setRosterSelection] = useState<Record<string, boolean>>({});
  const [rosterFilter, setRosterFilter] = useState('');

  // Safe Student Resolvers
  const getStudentName = (s: Student) => s.fullName || (s as any).name || 'Unknown Student';
  const getStudentId = (s: Student) => s.studentId || (s as any).appLoginId || s.grNumber || s.id || 'N/A';
  const getStudentDues = (s: Student) => s.balanceDue ?? (s as any).outstanding ?? 0;
  const getStudentProgram = (s: Student) => s.program || s.batch || 'General';

  // Active register & presence calculations
  const activeStudents = useMemo(
    () => (state.students || []).filter((s) => (s.status || 'Active').toLowerCase() === 'active'),
    [state.students]
  );

  const todayScans: AttendanceScan[] = useMemo(() => {
    const rawScans: AttendanceScan[] = (state as any).scans || [];
    return rawScans.filter((s) => s.date === today);
  }, [(state as any).scans, today]);

  const presentStudentIds = useMemo(() => {
    return new Set(
      todayScans
        .filter((s) => s.result === 'Valid Entry' || s.result === 'Late Entry' || s.result === 'Fee Defaulter')
        .map((s) => s.studentId)
        .filter(Boolean)
    );
  }, [todayScans]);

  const presencePercentage = activeStudents.length
    ? Math.round((presentStudentIds.size / activeStudents.length) * 100)
    : 0;

  // -------------------------------------------------------------
  // PROCESS ATTENDANCE SCAN (STUDENT & TEACHER WITH SUNDAY LOCK)
  // -------------------------------------------------------------
  const processAttendanceScan = useCallback((rawPayload: string, method: AttendanceScan['method'] = 'QR') => {
    // 1. STRICT SUNDAY LOCK CHECK
    if (isSunday) {
      playWarningBuzz();
      pushToast('Gate Locked: Academy is strictly closed on Sundays. No attendance recorded.', 'error');
      return;
    }

    // 2. STRICT SHIFT TIMING CHECK (02:00 PM - 08:00 PM)
    if (!isWithinShiftHours) {
      playWarningBuzz();
      pushToast('Gate Locked: Turnstile accepts check-ins only during Shift Hours (02:00 PM – 08:00 PM).', 'warning');
      return;
    }

    // 3. READ-ONLY DESK / KILL-SWITCH CHECK
    if (state.isReadOnly) {
      playWarningBuzz();
      pushToast('Action Blocked: Terminal is in Read-Only Mode.', 'error');
      return;
    }

    const trimmed = rawPayload.trim();
    if (!trimmed) return;

    let targetId = trimmed;
    let isCryptographicallyValid = true;

    // Check if QR matches official format: TCA|STUDENT|GR-ID|SIG or TCA|FACULTY|STAFF-ID|SIG
    if (trimmed.includes('|')) {
      const parts = trimmed.split('|');
      if (parts.length >= 4 && parts[0] === 'TCA') {
        const kind = parts[1].toLowerCase();
        targetId = parts[2];
        const receivedSig = parts[3];
        const expectedSig = sigFor(kind, targetId);

        if (receivedSig !== expectedSig) {
          isCryptographicallyValid = false;
        }
      } else {
        targetId = parts[2] || parts[0];
      }
    }

    const nowTimestamp = Date.now();
    // Anti-bounce cooldown: 3 seconds
    if (cooldownRef.current.id.toLowerCase() === targetId.toLowerCase() && nowTimestamp - cooldownRef.current.at < 3000) {
      return;
    }
    cooldownRef.current = { id: targetId, at: nowTimestamp };

    // -------------------------------------------------------------
    // A. CHECK IF SCANNED ID BELONGS TO FACULTY / TEACHER
    // -------------------------------------------------------------
    const matchedTeacher = (state.teachers || []).find((t: any) => 
      (t.id && t.id.toLowerCase() === targetId.toLowerCase()) ||
      (t.staffId && t.staffId.toLowerCase() === targetId.toLowerCase()) ||
      (t.code && t.code.toLowerCase() === targetId.toLowerCase()) ||
      (targetId.toUpperCase().startsWith('TCA-FAC-') && (t.staffId || '').toUpperCase() === targetId.toUpperCase())
    );

    if (matchedTeacher) {
      const teacherStaffId = matchedTeacher.staffId || `TCA-FAC-${matchedTeacher.id.slice(0, 4).toUpperCase()}`;
      const teacherName = matchedTeacher.fullName || (matchedTeacher as any).name || 'Faculty Member';

      // Check if already scanned today
      const alreadyLogged = (state.attendance || []).some((a: any) => 
        (a.date === today || a.timestamp?.startsWith(today)) && 
        (a.teacherId === matchedTeacher.id || a.staffId === teacherStaffId)
      );

      const facultyScan: AttendanceScan = {
        id: uid('SCN'),
        date: today,
        time: nowTime(),
        studentId: teacherStaffId,
        studentName: `[Faculty] ${teacherName}`,
        program: Array.isArray(matchedTeacher.subjects) ? matchedTeacher.subjects.join(', ') : 'Faculty',
        method,
        result: alreadyLogged ? 'Duplicate Scan' : 'Valid Entry',
        _dirty: true,
      };

      if (!alreadyLogged) {
        // Record Faculty Attendance
        const newTeacherAttendance = {
          id: `att-fac-${matchedTeacher.id}-${Date.now()}`,
          personId: matchedTeacher.id,
          personType: 'teacher' as const,
          teacherId: matchedTeacher.id,
          staffId: teacherStaffId,
          name: teacherName,
          date: today,
          timestamp: new Date().toISOString(),
          checkInTime: new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', hour12: true }),
          time: new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', hour12: true }),
          status: 'Present',
          method: `Gate Turnstile (${method})`,
        };

        queueMutation('attendance', newTeacherAttendance.id, 'set', newTeacherAttendance);
        setState((prev: any) => ({
          ...prev,
          attendance: [...(prev.attendance || []), newTeacherAttendance],
          scans: [facultyScan, ...(prev.scans || [])]
        }));
        playValidEntry();
        logAudit('TEACHER_ATTENDANCE', `Faculty ${teacherName} (${teacherStaffId}) checked in at turnstile via ${method}`);
      } else {
        playWarningBuzz();
        setState((prev: any) => ({ ...prev, scans: [facultyScan, ...(prev.scans || [])] }));
      }

      setFeedback({
        scan: facultyScan,
        student: null,
        teacher: matchedTeacher,
        signatureValid: isCryptographicallyValid,
        isFaculty: true,
      });
      return;
    }

    // -------------------------------------------------------------
    // B. PROCESS STUDENT ATTENDANCE
    // -------------------------------------------------------------
    const student = (state.students || []).find(
      (s) => s.id.toLowerCase() === targetId.toLowerCase() ||
             (s.studentId && s.studentId.toLowerCase() === targetId.toLowerCase()) ||
             (s.grNumber && s.grNumber.toLowerCase() === targetId.toLowerCase())
    );

    let result: ScanResult;
    const studentStatus = (student?.status || '').toLowerCase();

    if (!isCryptographicallyValid) {
      result = 'Inactive Record';
    } else if (!student) {
      result = 'Inactive Record';
    } else if (studentStatus === 'suspended') {
      result = 'Inactive Record';
      playWarningBuzz();
      pushToast(`TURNSTILE REFUSAL: Student ${getStudentName(student)} is SUSPENDED. Entry denied.`, 'error');
    } else if (studentStatus === 'blocked') {
      result = 'Inactive Record';
      playWarningBuzz();
      pushToast(`TURNSTILE REFUSAL: Student ${getStudentName(student)} is BLOCKED.`, 'error');
    } else if (studentStatus !== 'active') {
      result = 'Inactive Record';
    } else if (presentStudentIds.has(student.id)) {
      result = 'Duplicate Scan';
    } else if (getStudentDues(student) > 0) {
      result = 'Fee Defaulter';
    } else {
      // Shift starts at 02:00 PM (14:00). Grace period up to 02:30 PM (14:30)
      result = currentMinutes > 14 * 60 + 30 ? 'Late Entry' : 'Valid Entry';
    }

    // Audio Cue
    if (result === 'Valid Entry' || result === 'Late Entry') {
      playValidEntry();
    } else {
      playWarningBuzz();
    }

    const newScan: AttendanceScan = {
      id: uid('SCN'),
      date: today,
      time: nowTime(),
      studentId: student ? getStudentId(student) : targetId,
      studentName: student ? getStudentName(student) : 'Unknown / Unregistered Card',
      program: student ? getStudentProgram(student) : 'N/A',
      method,
      result,
      _dirty: true,
    };

    // If student is suspended or blocked, do not register as present attendance
    if (studentStatus !== 'suspended' && studentStatus !== 'blocked') {
      setState((prev: any) => ({ ...prev, scans: [newScan, ...(prev.scans || [])] }));
      queueMutation('attendance', newScan.id, 'set', newScan);
    }

    setFeedback({
      scan: newScan,
      student: student ?? null,
      signatureValid: isCryptographicallyValid,
      isFaculty: false,
    });

    if (student) {
      logAudit(
        'GATE_SCAN',
        `${getStudentName(student)} (${getStudentId(student)}) — ${result} via ${method}`,
        'Turnstile Scanner'
      );
    }
  }, [
    isSunday,
    isWithinShiftHours,
    state.isReadOnly,
    state.teachers,
    state.students,
    state.attendance,
    presentStudentIds,
    today,
    currentMinutes,
    setState,
    queueMutation,
    logAudit,
    pushToast
  ]);

  // Throttled QR Camera Scanner Loop
  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
      animationFrameId.current = requestAnimationFrame(scanFrame);
      return;
    }

    const nowTimeMs = performance.now();
    if (nowTimeMs - lastScanTimestamp.current > 125) {
      lastScanTimestamp.current = nowTimeMs;

      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
      }
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (ctx && canvas.width > 0) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decodedQR = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (decodedQR && decodedQR.data) {
          processAttendanceScan(decodedQR.data, 'QR');
        }
      }
    }

    animationFrameId.current = requestAnimationFrame(scanFrame);
  }, [processAttendanceScan]);

  const startCamera = async () => {
    if (isSunday) {
      pushToast('Cannot activate camera: Academy is closed on Sundays.', 'error');
      playWarningBuzz();
      return;
    }
    if (!isWithinShiftHours) {
      pushToast('Gate scanning is locked outside Shift Hours (02:00 PM – 08:00 PM).', 'warning');
      playWarningBuzz();
      return;
    }

    setCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      animationFrameId.current = requestAnimationFrame(scanFrame);
    } catch {
      setCamError('Unable to access video camera. Use the Barcode / Manual scanner below.');
    }
  };

  const stopCamera = () => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  // Hardware USB Laser Barcode Scanner Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTurnstileLocked) return;

      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      const nowTimeMs = Date.now();
      if (nowTimeMs - lastKeyTime.current > 100) {
        barcodeBuffer.current = '';
      }
      lastKeyTime.current = nowTimeMs;

      if (e.key === 'Enter') {
        if (barcodeBuffer.current.length >= 3) {
          processAttendanceScan(barcodeBuffer.current, 'QR');
          barcodeBuffer.current = '';
        }
      } else if (e.key.length === 1) {
        barcodeBuffer.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [processAttendanceScan, isTurnstileLocked]);

  // Bulk Roster Check-In (Strict Sunday & Shift Lock)
  const handleBulkRosterCommit = () => {
    if (isSunday) {
      playWarningBuzz();
      pushToast('Roster commit rejected: Campus is closed on Sundays.', 'error');
      return;
    }
    if (!isWithinShiftHours) {
      playWarningBuzz();
      pushToast('Roster commit rejected: Active only between 02:00 PM and 08:00 PM.', 'warning');
      return;
    }
    if (state.isReadOnly) {
      pushToast('Terminal is in Read-Only mode.', 'error');
      return;
    }

    const selectedIds = Object.keys(rosterSelection).filter(
      (id) => rosterSelection[id] && !presentStudentIds.has(id)
    );

    if (selectedIds.length === 0) {
      pushToast('No un-scanned students selected in roster.', 'info');
      return;
    }

    const newScans: AttendanceScan[] = [];

    selectedIds.forEach((id) => {
      const student = activeStudents.find((s) => s.id === id);
      if (!student) return;

      const scanItem: AttendanceScan = {
        id: uid('SCN'),
        date: today,
        time: nowTime(),
        studentId: getStudentId(student),
        studentName: getStudentName(student),
        program: getStudentProgram(student),
        method: 'Manual',
        result: getStudentDues(student) > 0 ? 'Fee Defaulter' : 'Valid Entry',
        _dirty: true,
      };

      newScans.push(scanItem);
      queueMutation('attendance', scanItem.id, 'set', scanItem);
    });

    setState((prev: any) => ({ ...prev, scans: [...newScans, ...(prev.scans || [])] }));
    playValidEntry();
    setRosterSelection({});
    logAudit('BULK_ATTENDANCE', `${newScans.length} students checked in via roster`, 'Gate Supervisor');
    pushToast(`Bulk check-in complete: ${newScans.length} records queued.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------- */}
      {/* SUNDAY OR OFF-SHIFT PROMINENT LOCKDOWN BANNER                 */}
      {/* ------------------------------------------------------------- */}
      {isSunday ? (
        <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-2xl flex items-center justify-between text-rose-950 shadow-sm animate-pulse">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-600 text-white rounded-xl">
              <CalendarOff size={22} />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-rose-700">
                CAMPUS CLOSED — SUNDAY SHIFT LOCKOUT ACTIVE
              </h2>
              <p className="text-xs text-rose-800">
                Talented Coaching Academy is closed every Sunday. Turnstile hardware, webcams, and manual attendance entries are strictly locked.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold bg-white px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700">
            Shift: Mon-Sat (02:00 PM – 08:00 PM)
          </span>
        </div>
      ) : !isWithinShiftHours ? (
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl flex items-center justify-between text-amber-950 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500 text-white rounded-xl">
              <Lock size={18} />
            </div>
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider text-amber-800">
                OUTSIDE OPERATING SHIFT (02:00 PM – 08:00 PM)
              </h2>
              <p className="text-[11px] text-amber-700">
                Turnstile gate check-in is paused. Scans will be permitted when the evening shift commences at 02:00 PM.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-amber-200 text-amber-700">
            Gate Locked
          </span>
        </div>
      ) : null}

      <div className="grid xl:grid-cols-3 gap-5">
        {/* LEFT COLUMN: CAMERA / SCANNER & LIVE BANNER */}
        <div className="space-y-4">
          {/* GATE SCANNER CARD */}
          <Card className={`overflow-hidden transition-all ${isTurnstileLocked ? 'opacity-80' : ''}`}>
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
              <div>
                <div className="font-bold flex items-center gap-2 text-sm">
                  <ScanLine size={18} className="text-blue-400" />
                  <span>Gate QR & Barcode Scanner</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Students & Faculty (CR80 PVC / Barcode)
                </div>
              </div>
              <Button
                size="sm"
                variant={cameraOn ? 'danger' : 'primary'}
                onClick={cameraOn ? stopCamera : startCamera}
                disabled={isTurnstileLocked}
                className={isTurnstileLocked ? 'cursor-not-allowed opacity-50' : ''}
              >
                {cameraOn ? (
                  <>
                    <CameraOff size={13} /> Stop
                  </>
                ) : (
                  <>
                    <Camera size={13} /> Camera
                  </>
                )}
              </Button>
            </div>

            <div className="relative bg-slate-950 aspect-video flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                className={`w-full h-full object-cover ${cameraOn ? '' : 'hidden'}`}
                muted
                playsInline
              />
              {cameraOn && (
                <>
                  <div className="absolute inset-8 border-2 border-blue-400/60 rounded-2xl pointer-events-none" />
                  <div className="absolute left-8 right-8 h-0.5 bg-blue-400/80 scanline rounded-full" />
                </>
              )}
              {!cameraOn && (
                <div className="text-center px-6">
                  {isSunday ? (
                    <CalendarOff size={38} className="mx-auto text-rose-500 mb-2" />
                  ) : (
                    <Fingerprint size={38} className="mx-auto text-slate-700 mb-2" />
                  )}
                  <p className="text-slate-400 text-xs">
                    {isSunday 
                      ? 'Academy Closed on Sunday. Turnstile scanner locked.' 
                      : isTurnstileLocked 
                      ? 'Shift Locked (Active: 02:00 PM – 08:00 PM)' 
                      : 'Camera idle. Scan with USB laser scanner or enter ID below.'}
                  </p>
                  {camError && <p className="text-amber-400 text-xs mt-2">{camError}</p>}
                </div>
              )}
            </div>

            {/* Quick Manual / Card Picker */}
            <div className="p-4 space-y-3 bg-white">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Manual Card / Barcode Entry
              </div>
              <div className="flex gap-2">
                <Input
                  disabled={isTurnstileLocked}
                  value={manualIdInput}
                  onChange={(e) => setManualIdInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && manualIdInput && !isTurnstileLocked) {
                      processAttendanceScan(manualIdInput, 'Manual');
                      setManualIdInput('');
                    }
                  }}
                  placeholder={isTurnstileLocked ? 'Scanning locked today / off-shift' : 'Scan Student ID or Faculty Code (TCA-FAC-xxx)…'}
                  className={`text-xs ${isTurnstileLocked ? 'bg-slate-100 cursor-not-allowed' : ''}`}
                />
                <Button
                  onClick={() => {
                    if (manualIdInput && !isTurnstileLocked) {
                      processAttendanceScan(manualIdInput, 'Manual');
                      setManualIdInput('');
                    }
                  }}
                  disabled={!manualIdInput || isTurnstileLocked}
                  className={isTurnstileLocked ? 'cursor-not-allowed opacity-50' : ''}
                >
                  <Zap size={14} /> Scan
                </Button>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Volume2 size={13} />
                <span>Chime for valid entry • Alarm buzz for defaulters, suspended & Sunday locks</span>
              </div>
            </div>
          </Card>

          {/* FEEDBACK BANNER */}
          {feedback && (
            <div
              className={`rounded-2xl p-4 border-2 shadow-sm transition-all ${
                feedback.scan.result === 'Valid Entry' || feedback.scan.result === 'Late Entry'
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-rose-50 border-rose-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <Avatar
                  name={feedback.scan.studentName || 'Student'}
                  tone={feedback.isFaculty ? 'purple' : (feedback.scan.studentId ? feedback.scan.studentId.length : 1)}
                  size={46}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-sm truncate flex items-center gap-1.5">
                    {feedback.isFaculty && <GraduationCap size={15} className="text-royal-600" />}
                    <span>{feedback.scan.studentName}</span>
                    {feedback.signatureValid ? (
                      <span title="Cryptographically Verified">
                        <ShieldCheck size={14} className="text-emerald-600" />
                      </span>
                    ) : (
                      <span title="Unverified Signature">
                        <ShieldAlert size={14} className="text-rose-600" />
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    ID: <strong className="text-slate-700">{feedback.scan.studentId || 'N/A'}</strong> •{' '}
                    {feedback.scan.program || 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatTime12((feedback.scan.time || '14:00').slice(0, 5))} • Via {feedback.scan.method || 'Scan'}
                  </div>

                  {feedback.student && getStudentDues(feedback.student) > 0 && (
                    <div className="text-xs font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertTriangle size={13} />
                      <span>Fee Due: Rs {getStudentDues(feedback.student).toLocaleString()}</span>
                    </div>
                  )}
                </div>
                <Badge tone={statusTone(feedback.scan.result || 'Pending')} className="!text-xs !px-2.5 !py-1">
                  {feedback.scan.result}
                </Badge>
              </div>

              {/* Instant WhatsApp Parent Alert */}
              {feedback.student && (feedback.student.guardianPhone || (feedback.student as any).whatsapp || feedback.student.phone) && (
                <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex justify-end">
                  <button
                    onClick={() => {
                      const rawPhone = feedback.student?.guardianPhone || (feedback.student as any)?.whatsapp || feedback.student?.phone || '';
                      const cleanPhone = cleanPkPhone(rawPhone);
                      const scanTime = (feedback.scan.time || '14:00').slice(0, 5);
                      const msg = `*TALENTED COACHING ACADEMY — Gate Attendance Notification*\n\nDear Parent,\nYour child *${getStudentName(feedback.student!)}* has checked in.\n\n• Time: ${formatTime12(scanTime)}\n• Status: ${feedback.scan.result}\n• Campus: Federal Islamic School Campus, Peshawar`;
                      window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                    }}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                  >
                    <MessageCircle size={13} /> Send WhatsApp to Parent
                  </button>
                </div>
              )}
            </div>
          )}

          {/* REAL-TIME PRESENCE GAUGE */}
          <Card className="p-4">
            <SectionTitle
              icon={<CheckCheck size={18} className="text-blue-600" />}
              title="Real-Time Attendance Rate"
              sub="Active student register gate check-ins"
            />
            <div className="flex items-center gap-5 mt-2">
              <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#F1F5F9" strokeWidth="12" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke={presencePercentage >= 75 ? '#059669' : '#2563EB'}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${(presencePercentage / 100) * 263.9} 263.9`}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-bold text-xl text-slate-900">{presencePercentage}%</span>
                  <span className="text-[9px] font-bold text-slate-400 uppercase">Present</span>
                </div>
              </div>

              <div className="flex-1 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Enrolled:</span>
                  <strong className="text-slate-900">{activeStudents.length}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-600 font-semibold">Present at Campus:</span>
                  <strong className="text-emerald-700">{presentStudentIds.size}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-600 font-semibold">Unmarked / Absent:</span>
                  <strong className="text-rose-700">
                    {Math.max(0, activeStudents.length - presentStudentIds.size)}
                  </strong>
                </div>
                <ProgressBar pct={presencePercentage} color={presencePercentage >= 75 ? '#059669' : '#2563EB'} />
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: MANUAL BULK ROSTER & TODAY'S LOG */}
        <div className="xl:col-span-2 space-y-4">
          {/* MANUAL ROSTER CHECK-IN */}
          <Card className={`p-4 transition-all ${isTurnstileLocked ? 'opacity-80' : ''}`}>
            <SectionTitle
              icon={<Users size={18} className="text-blue-600" />}
              title="Manual Class Roster Check-In"
              sub="Batch check-in for students entering simultaneously"
              right={
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="white"
                    disabled={isTurnstileLocked}
                    className={isTurnstileLocked ? 'cursor-not-allowed opacity-50' : ''}
                    onClick={() =>
                      setRosterSelection(
                        Object.fromEntries(activeStudents.map((s) => [s.id, true]))
                      )
                    }
                  >
                    Select All
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={handleBulkRosterCommit}
                    disabled={isTurnstileLocked}
                    className={isTurnstileLocked ? 'cursor-not-allowed opacity-50' : ''}
                  >
                    <CheckCheck size={14} /> Commit Selected
                  </Button>
                </div>
              }
            />

            <div className="mt-3 mb-2">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  value={rosterFilter}
                  onChange={(e) => setRosterFilter(e.target.value)}
                  placeholder="Filter roster by student name, program or GR…"
                  className="pl-8 text-xs !py-1.5"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {activeStudents
                .filter((s) => {
                  if (!rosterFilter) return true;
                  const name = getStudentName(s).toLowerCase();
                  const prog = getStudentProgram(s).toLowerCase();
                  const gr = getStudentId(s).toLowerCase();
                  const q = rosterFilter.toLowerCase();
                  return name.includes(q) || prog.includes(q) || gr.includes(q);
                })
                .map((s) => {
                  const isAlreadyPresent = presentStudentIds.has(s.id);
                  const isSelected = !!rosterSelection[s.id];
                  const dues = getStudentDues(s);

                  return (
                    <button
                      key={s.id}
                      disabled={isAlreadyPresent || isTurnstileLocked}
                      onClick={() =>
                        setRosterSelection((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                      }
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        isAlreadyPresent
                          ? 'bg-emerald-50/50 border-emerald-100 opacity-60 cursor-not-allowed'
                          : isTurnstileLocked
                          ? 'bg-slate-50 border-slate-200 cursor-not-allowed opacity-75'
                          : isSelected
                          ? 'bg-blue-50 border-blue-300 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-blue-200'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center text-white text-[11px] font-bold ${
                          isAlreadyPresent
                            ? 'bg-emerald-500 border-emerald-500'
                            : isSelected
                            ? 'bg-blue-600 border-blue-600'
                            : 'border-slate-300'
                        }`}
                      >
                        {(isAlreadyPresent || isSelected) && '✓'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-slate-900 truncate">
                          {getStudentName(s)}
                        </span>
                        <span className="block text-[10px] text-slate-400 truncate">
                          {getStudentId(s)} • {getStudentProgram(s)}
                          {dues > 0 && (
                            <strong className="text-rose-500"> (Dues: Rs {dues.toLocaleString()})</strong>
                          )}
                        </span>
                      </span>
                      {isAlreadyPresent && <Badge tone="green">Present</Badge>}
                    </button>
                  );
                })}
            </div>
          </Card>

          {/* TODAY'S SCAN AUDIT LOG */}
          <Card className="p-4">
            <SectionTitle
              icon={<Clock size={18} className="text-slate-700" />}
              title="Today's Gate Log"
              sub={`${todayScans.length} total verification records recorded`}
            />

            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1 mt-3">
              {todayScans.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 rounded-xl px-3 py-2 border border-slate-100 hover:bg-slate-50 transition"
                >
                  <span className="font-mono text-xs text-slate-400 w-16 shrink-0">
                    {formatTime12((s.time || '14:00').slice(0, 5))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-slate-900">{s.studentName || 'Student'}</span>
                    <span className="text-[11px] text-slate-400 ml-2 font-mono">({s.studentId || 'N/A'})</span>
                    <span className="text-[10px] text-slate-400 ml-2">• {s.program || 'N/A'}</span>
                  </div>
                  <Badge tone="slate" className="!text-[10px]">
                    {s.method || 'Scan'}
                  </Badge>
                  <Badge tone={statusTone(s.result || 'Pending')} className="!text-[10px]">
                    {s.result || 'Pending'}
                  </Badge>
                </div>
              ))}

              {todayScans.length === 0 && (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No attendance scans recorded for today yet.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}