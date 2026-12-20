import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction
} from 'react';
import {
  collection,
  doc,
  onSnapshot,
  writeBatch,
  query,
  limit,
  orderBy
} from 'firebase/firestore';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  type User
} from 'firebase/auth';
import { db, auth } from './firebase';
import type {
  AppState,
  Desk,
  DeskScope,
  OnlineApplication,
  DiaryEntry,
  Student,
  Teacher,
  FeePayment,
  AttendanceScan,
  ExamResult,
  Expense,
  PayrollRecord,
  AuditEntry,
  SyncQueueItem,
  ShiftStatusInfo,
  Toast,
  ToastTone
} from './types';
import { isoDate, nowTime, uid } from './utils';

const SESSION_KEY = 'tca_session_token';
const BATCH_INTERVAL_MS = 10000; // 10-Second Bulk Sync Engine
const TOKEN_DIGIT_LIMIT = 6;     // Strict 6-digit PIN Token Policy

interface StoreCtx {
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  desk: Desk | null;
  authUser: User | null;
  authLoading: boolean;
  loginWithToken: (token: string, targetDeskId?: string | null) => Promise<boolean>;
  logout: () => Promise<void>;
  can: (scope: DeskScope) => boolean;
  toasts: Toast[];
  pushToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  logAudit: (action: string, detail?: string, actor?: string) => void;
  queueMutation: (
    coll: string,
    docId: string,
    action: string,
    payload?: Record<string, any> | null
  ) => void;
  forceSyncNow: () => Promise<void>;
  shift: ShiftStatusInfo;
}

const Ctx = createContext<StoreCtx | null>(null);

// ============================================================================
// REAL-TIME SHIFT & SUNDAY CALCULATOR ENGINE
// ============================================================================
export function calculateCampusShift(): ShiftStatusInfo {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  const isSunday = day === 0;

  if (isSunday) {
    return {
      isOpen: false,
      status: 'SUNDAY_CLOSED',
      label: 'Campus Closed • Sunday Weekly Holiday',
      shiftWindow: '02:00 PM - 08:00 PM (Mon - Sat)',
      isSunday: true,
      isStaffBlocked: true,
      isAdminReadOnly: true,
      canMutate: false,
      isLocked: true,
      minutesUntilStart: 0,
      minutesRemaining: 0,
    };
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const shiftStart = 14 * 60; // 02:00 PM (14:00)
  const shiftEnd = 20 * 60;   // 08:00 PM (20:00)

  if (currentMinutes < shiftStart) {
    const diff = shiftStart - currentMinutes;
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    return {
      isOpen: false,
      status: 'BEFORE_SHIFT',
      label: `Before Shift • Opens in ${hrs > 0 ? `${hrs}h ` : ''}${mins}m`,
      shiftWindow: '02:00 PM - 08:00 PM (Evening)',
      isSunday: false,
      isStaffBlocked: true,
      isAdminReadOnly: true,
      canMutate: false,
      isLocked: true,
      minutesUntilStart: diff,
      minutesRemaining: 0,
    };
  } else if (currentMinutes > shiftEnd) {
    return {
      isOpen: false,
      status: 'AFTER_SHIFT',
      label: 'Campus Closed • Shift Ended at 08:00 PM',
      shiftWindow: '02:00 PM - 08:00 PM (Evening)',
      isSunday: false,
      isStaffBlocked: true,
      isAdminReadOnly: true,
      canMutate: false,
      isLocked: true,
      minutesUntilStart: 0,
      minutesRemaining: 0,
    };
  } else {
    const remaining = shiftEnd - currentMinutes;
    const hrs = Math.floor(remaining / 60);
    const mins = remaining % 60;
    return {
      isOpen: true,
      status: 'ACTIVE',
      label: `Shift Active • ${hrs}h ${mins}m Remaining`,
      shiftWindow: '02:00 PM - 08:00 PM (Evening)',
      isSunday: false,
      isStaffBlocked: false,
      isAdminReadOnly: false,
      canMutate: true,
      isLocked: false,
      minutesUntilStart: 0,
      minutesRemaining: remaining,
    };
  }
}

// Deep sanitizer: Strips out any 'undefined' properties so Firestore never throws unsupported field value errors
function cleanFirestoreData(data: any): any {
  if (data === null || data === undefined) return null;
  if (Array.isArray(data)) return data.map(cleanFirestoreData);
  if (typeof data === 'object' && !(data instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        cleaned[key] = cleanFirestoreData(val);
      }
    }
    return cleaned;
  }
  return data;
}

// Default initial state
function getInitialState(): AppState {
  const initialShift = calculateCampusShift();
  return {
    isReadOnly: !initialShift.isOpen,
    session: null,
    desk: null,
    desks: [
      {
        id: 'DESK-MASTER',
        name: 'Master Terminal',
        title: 'System Administrator',
        email: 'admin@tca.edu.pk',
        scopes: ['*'],
        tokenHash: '123456',
        phone: '0342-9132294',
        isActive: true,
        isLocked: false,
      }
    ],
    students: [],
    teachers: [],
    applications: [],
    leads: [],
    payments: [],
    fees: [],
    scans: [],
    attendance: [],
    results: [],
    exams: [],
    schedules: [],
    diary: [],
    expenses: [],
    payroll: [],
    salaries: [],
    audit: [],
    auditLogs: [],
    counters: { gr: 1001, receipt: 5001, voucher: 2001 },
    sync: {
      status: 'Live',
      lastSync: new Date().toISOString(),
      pendingCount: 0,
      project: 'talented-coaching-academy',
      networkOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    },
    shift: initialShift,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(getInitialState);
  const [authUser, setAuthUser] = useState<User | null>(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [deskId, setDeskId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [shift, setShift] = useState<ShiftStatusInfo>(calculateCampusShift);

  // 10-Second Batch Mutation Buffer
  const mutationQueue = useRef<Map<string, SyncQueueItem>>(new Map());

  // Toast Helpers
  const pushToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = uid('TOAST');
    const safeTone: ToastTone = (tone === 'danger' ? 'error' : tone === 'warning' ? 'error' : tone) as ToastTone;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone: safeTone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Shift Watcher (Re-evaluates every 30 seconds)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentShift = calculateCampusShift();
      setShift(currentShift);
      setState((prev) => ({ 
        ...prev, 
        shift: currentShift,
        isReadOnly: !currentShift.isOpen
      }));
    }, 30000);

    return () => window.clearInterval(interval);
  }, []);

  // System Audit Logger
  const logAudit = useCallback((action: string, detail: string = '', actor?: string) => {
    const currentDesk = state.desks.find((d) => d.id === deskId);
    const newEntry: AuditEntry = {
      id: uid('AUD'),
      time: `${isoDate()} ${nowTime().slice(0, 5)}`,
      timestamp: new Date().toISOString(),
      actor: actor ?? currentDesk?.name ?? 'System',
      action,
      detail: detail || action,
    };
    setState((prev) => ({
      ...prev,
      audit: [newEntry, ...(prev.audit || [])].slice(0, 100),
      auditLogs: [newEntry, ...(prev.auditLogs || [])].slice(0, 100),
    }));
  }, [deskId, state.desks]);

  // Queue mutations for bulk batch commit (Guarded against Read-Only Shift & Lockout)
  const queueMutation = useCallback((
    coll: string,
    docId: string,
    action: string,
    payload?: Record<string, any> | null
  ) => {
    // Block mutations if logged in under Admin View-Only mode during shift off/Sunday
    if (state.session?.isReadOnly || state.isReadOnly) {
      pushToast('Action Blocked: Operating in View-Only mode outside active shift hours.', 'error');
      return;
    }

    const activeDesk = state.desks.find((d) => d.id === deskId);
    if (activeDesk?.isLocked) {
      pushToast('Action Blocked: This Terminal Desk has been locked by Administrator.', 'error');
      return;
    }

    const safePayload = cleanFirestoreData(payload) || {};
    const key = `${coll}::${docId}`;
    mutationQueue.current.set(key, {
      collection: coll,
      docId,
      action: action.toLowerCase() as any,
      payload: safePayload,
      timestamp: Date.now(),
    });

    setState((prev) => ({
      ...prev,
      sync: { ...prev.sync, pendingCount: mutationQueue.current.size }
    }));
  }, [state.session, state.isReadOnly, state.desks, deskId, pushToast]);

  // 10-Second Bulk Flush Engine
  const flushBatchQueue = useCallback(async () => {
    if (mutationQueue.current.size === 0 || !auth.currentUser) return;

    const itemsToFlush = Array.from(mutationQueue.current.values());
    mutationQueue.current.clear();

    setState((prev) => ({
      ...prev,
      sync: { ...prev.sync, status: 'Syncing', pendingCount: 0 }
    }));

    try {
      const batch = writeBatch(db);
      const batchSize = Math.min(itemsToFlush.length, 450);
      const slice = itemsToFlush.slice(0, batchSize);

      for (const item of slice) {
        const docRef = doc(db, item.collection, item.docId);
        const safePayload = cleanFirestoreData(item.payload) || {};

        if (item.action.toLowerCase() === 'delete') {
          batch.delete(docRef);
        } else if (item.action.toLowerCase() === 'set') {
          batch.set(docRef, { ...safePayload, updatedAt: new Date().toISOString() }, { merge: true });
        } else {
          batch.update(docRef, { ...safePayload, updatedAt: new Date().toISOString() });
        }
      }

      await batch.commit();

      if (itemsToFlush.length > batchSize) {
        const remaining = itemsToFlush.slice(batchSize);
        remaining.forEach((r) => mutationQueue.current.set(`${r.collection}::${r.docId}`, r));
      }

      setState((prev) => ({
        ...prev,
        sync: {
          ...prev.sync,
          status: 'Live',
          lastSync: new Date().toISOString(),
          pendingCount: mutationQueue.current.size,
          lastError: undefined
        }
      }));
    } catch (err: any) {
      console.error('[Bulk Sync Engine Failed]:', err);
      itemsToFlush.forEach((r) => mutationQueue.current.set(`${r.collection}::${r.docId}`, r));
      setState((prev) => ({
        ...prev,
        sync: {
          ...prev.sync,
          status: 'Error',
          pendingCount: mutationQueue.current.size,
          lastError: err?.message || 'Sync failed'
        }
      }));
      pushToast('Sync failed: Network or permission error', 'error');
    }
  }, [pushToast]);

  // Periodic 10-Second Batch Trigger
  useEffect(() => {
    const timer = window.setInterval(() => {
      flushBatchQueue();
    }, BATCH_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [flushBatchQueue]);

  // Track Network Online / Offline Status
  useEffect(() => {
    const handleOnline = () => setState((p) => ({ ...p, sync: { ...p.sync, networkOnline: true } }));
    const handleOffline = () => setState((p) => ({ ...p, sync: { ...p.sync, networkOnline: false } }));
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Listen to Auth State Safely
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setAuthUser(currentUser);
      setAuthLoading(false);

      if (currentUser) {
        const matchedDesk = state.desks.find((d) => d.email.toLowerCase() === currentUser.email?.toLowerCase());
        const resolvedId = matchedDesk?.id || deskId || 'DESK-MASTER';
        setDeskId(resolvedId);
        sessionStorage.setItem(SESSION_KEY, resolvedId);
      } else {
        setDeskId(null);
        sessionStorage.removeItem(SESSION_KEY);
      }
    });

    return () => unsubAuth();
  }, [state.desks, deskId]);

  // REAL-TIME FIRESTORE INGESTION & DESK KILL-SWITCH SYNC
  useEffect(() => {
    if (!authUser) {
      return;
    }

    // 1. Live Desk Provisioning & Kill-Switch Watcher
    const unsubDesks = onSnapshot(collection(db, 'settings', 'terminals', 'desks'), (snap) => {
      const fetchedDesks: Desk[] = snap.docs.map(d => ({
        id: d.id,
        name: d.data().fullName || d.data().name || 'Terminal Desk',
        title: d.data().title || d.data().role || 'Staff Desk',
        email: d.data().email || `${d.id.toLowerCase()}@tca.edu.pk`,
        tokenHash: d.data().pin || '123456',
        scopes: d.data().scopes || ['dashboard'],
        phone: d.data().phone || '',
        isActive: d.data().isActive !== false,
        isLocked: !!d.data().isLocked,
        lockedAt: d.data().lockedAt,
        lockedBy: d.data().lockedBy,
      }));

      const allDesks = [
        {
          id: 'DESK-MASTER',
          name: 'Master Terminal',
          title: 'System Administrator',
          email: 'admin@tca.edu.pk',
          scopes: ['*'] as DeskScope[],
          tokenHash: '123456',
          phone: '0342-9132294',
          isActive: true,
          isLocked: false,
        },
        ...fetchedDesks
      ];

      const currentDesk = allDesks.find((d) => d.id === deskId) ?? allDesks[0];

      setState((prev) => ({ 
        ...prev, 
        desks: allDesks,
        desk: currentDesk 
      }));

      // Immediate Kill-Switch Enforcement
      if (deskId && deskId !== 'DESK-MASTER') {
        const foundDesk = fetchedDesks.find(d => d.id === deskId);
        if (foundDesk?.isLocked) {
          signOut(auth);
          setAuthUser(null);
          setDeskId(null);
          sessionStorage.removeItem(SESSION_KEY);
          pushToast('Terminal Deactivated: This desk account has been locked by Administrator.', 'error');
        }
      }
    }, (error) => console.warn('Desks sync warning:', error.message));

    // 2. Admissions Feed
    const qApps = query(collection(db, 'applications'), orderBy('createdAt', 'desc'), limit(150));
    const unsubApps = onSnapshot(qApps, (snapshot) => {
      const apps: OnlineApplication[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        apps.push({
          id: d.id,
          applicationId: data.applicationId || d.id,
          studentName: data.studentName || data.fullName || data.name || 'Applicant',
          fullName: data.fullName || data.name || 'Unnamed Applicant',
          fatherName: data.fatherName || '',
          gender: data.gender || 'Male',
          dob: data.dob || '',
          age: data.age || '',
          cnic: data.cnic || '',
          email: data.email || '',
          address: data.address || '',
          grade: data.grade || data.program || '',
          phone: data.phone || '',
          guardianPhone: data.guardianPhone || data.phone || '',
          createdAt: data.createdAt || new Date().toISOString(),
          status: data.status || 'Pending',
        });
      });
      setState((prev) => ({ ...prev, applications: apps }));
    }, (error) => console.warn('Applications sync warning:', error.message));

    // 3. Diary Feed
    const qDiary = query(collection(db, 'diary'), orderBy('date', 'desc'), limit(100));
    const unsubDiary = onSnapshot(qDiary, (snapshot) => {
      const entries: DiaryEntry[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        entries.push({
          id: d.id,
          date: data.date || isoDate(),
          branch: data.branch || 'coaching',
          className: data.className || data.grade || '',
          teacher: data.teacher || data.teacherName || 'Staff',
          teacherId: data.teacherId || '',
          subject: data.subject || '',
          topic: data.topic || data.title || '',
          textbook: data.textbook || '',
          pages: data.pages || '',
          homework: data.homework || data.description || '',
          status: data.status || 'Published',
          whatsappBroadcast: !!data.whatsappBroadcast,
          mobileViews: data.mobileViews || 0,
          source: data.source || 'mobile_app',
          createdAt: data.createdAt || new Date().toISOString(),
        });
      });
      setState((prev) => ({ ...prev, diary: entries }));
    }, (error) => console.warn('Diary sync warning:', error.message));

    // 4. Students Directory
    const unsubStudents = onSnapshot(collection(db, 'students'), (snapshot) => {
      const students: Student[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as any;
        students.push({
          id: d.id,
          studentId: data.studentId || data.grNumber || data.grNo || d.id,
          grNo: data.grNo || data.grNumber || d.id,
          grNumber: data.grNumber || data.grNo || d.id,
          appLoginId: data.appLoginId || d.id,
          name: data.fullName || data.name || 'Student',
          fullName: data.fullName || data.name || 'Student',
          fatherName: data.fatherName || '',
          branch: data.branch || 'coaching',
          program: data.program || data.grade || 'General',
          batch: data.batch || '2026-2027',
          section: data.section || 'A',
          gender: data.gender || 'Male',
          dob: data.dob || '',
          phone: data.phone || '',
          guardianPhone: data.guardianPhone || data.phone || '',
          whatsapp: data.whatsapp || data.phone || '',
          address: data.address || '',
          guardianCnic: data.guardianCnic || data.cnicBForm || '',
          cnic: data.cnic || data.guardianCnic || '',
          status: data.status || 'Active',
          admissionDate: data.admissionDate || data.createdAt || isoDate(),
          enrolledAt: data.enrolledAt || data.admissionDate || data.createdAt,
          monthlyFee: Number(data.monthlyFee || 2500),
          discount: Number(data.discount || data.concession || 0),
          concession: Number(data.concession || data.discount || 0),
          outstanding: Number(data.outstanding || data.balanceDue || 0),
          balanceDue: Number(data.balanceDue || data.outstanding || 0),
          tone: data.tone || 1,
          isAppBlocked: data.status === 'Blocked',
          isGateBlocked: data.status === 'Suspended' || data.status === 'Blocked',
          isExamBlocked: data.status === 'Defaulter' || data.status === 'Blocked' || data.status === 'Suspended',
        });
      });
      setState((prev) => ({ ...prev, students }));
    }, (error) => console.warn('Students sync warning:', error.message));

    // 5. Teachers Feed
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const teachers: Teacher[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as any;
        if (data.role === 'teacher' || data.type === 'teacher' || data.empCode || data.designation) {
          teachers.push({ 
            id: d.id,
            fullName: data.fullName || data.name || 'Faculty Member',
            name: data.name || data.fullName || 'Faculty Member',
            staffId: data.staffId || data.empCode || data.employeeCode || `TCA-FAC-${d.id.slice(-4)}`,
            employeeCode: data.employeeCode || data.empCode || data.staffId || `TCA-FAC-${d.id.slice(-4)}`,
            baseSalary: Number(data.baseSalary || data.salary || data.basic || 30000),
            salary: Number(data.salary || data.baseSalary || 30000),
            subjects: data.subjects || [],
            classes: data.classes || [],
            batches: data.batches || [],
            ...data 
          });
        }
      });
      setState((prev) => ({ ...prev, teachers }));
    }, (error) => console.warn('Teachers sync warning:', error.message));

    // 6. Fees, Attendance, Exams, Payroll, Expenses
    const unsubFees = onSnapshot(collection(db, 'fees'), (snapshot) => {
      const payments: FeePayment[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as any;
        payments.push({
          id: d.id,
          receiptNumber: data.receiptNumber || data.receiptNo || d.id,
          receiptNo: data.receiptNo || data.receiptNumber || d.id,
          amountPaid: data.amountPaid ?? data.amount ?? 0,
          amount: data.amount ?? data.amountPaid ?? 0,
          months: Array.isArray(data.months) ? data.months : (data.month ? [data.month] : []),
          ...data
        });
      });
      setState((prev) => ({ ...prev, payments, fees: payments }));
    });

    const unsubAttendance = onSnapshot(collection(db, 'attendance'), (snapshot) => {
      const scans: AttendanceScan[] = [];
      snapshot.forEach((d) => scans.push({ id: d.id, ...(d.data() as any) }));
      setState((prev) => ({ ...prev, scans, attendance: scans }));
    });

    const unsubExams = onSnapshot(collection(db, 'exams'), (snapshot) => {
      const results: ExamResult[] = [];
      snapshot.forEach((d) => results.push({ id: d.id, ...(d.data() as any) }));
      setState((prev) => ({ ...prev, results, exams: results }));
    });

    const unsubSalaries = onSnapshot(collection(db, 'salaries'), (snapshot) => {
      const payroll: PayrollRecord[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as any;
        payroll.push({
          id: d.id,
          netPayable: data.netPayable ?? data.netSalary ?? ((data.basic || 0) + (data.allowances || 0) - (data.deductions || 0)),
          ...data
        });
      });
      setState((prev) => ({ ...prev, payroll, salaries: payroll }));
    });

    const unsubExpenses = onSnapshot(collection(db, 'expenses'), (snapshot) => {
      const expenses: Expense[] = [];
      snapshot.forEach((d) => expenses.push({ id: d.id, ...(d.data() as any) }));
      setState((prev) => ({ ...prev, expenses }));
    });

    return () => {
      unsubDesks();
      unsubApps();
      unsubDiary();
      unsubStudents();
      unsubUsers();
      unsubFees();
      unsubAttendance();
      unsubExams();
      unsubSalaries();
      unsubExpenses();
    };
  }, [authUser, deskId, pushToast]);

  // SECURE TOKEN & SHIFT GUARDED LOGIN ENGINE
  const loginWithToken = useCallback(async (token: string, targetDeskId?: string | null): Promise<boolean> => {
    const cleanToken = token.trim();
    
    // Strict 6-digit format validation
    const regex = new RegExp(`^\\d{${TOKEN_DIGIT_LIMIT}}$`);
    if (!regex.test(cleanToken)) {
      pushToast(`Invalid PIN. Must be exactly ${TOKEN_DIGIT_LIMIT} numeric digits.`, 'error');
      return false;
    }

    const targetDesk = targetDeskId
      ? state.desks.find((d) => d.id === targetDeskId && d.isActive)
      : state.desks.find((d) => d.isActive) ?? state.desks[0];

    if (!targetDesk) {
      pushToast('Access Denied: Terminal Desk Inactive or Not Found', 'error');
      return false;
    }

    // Kill switch check
    if (targetDesk.isLocked) {
      pushToast('Access Denied: This desk has been locked by Administrator.', 'error');
      return false;
    }

    const currentShift = calculateCampusShift();
    const isAdmin = targetDesk.id === 'DESK-MASTER' || targetDesk.email === 'admin@tca.edu.pk';

    // Shift & Sunday check for Staff
    if (!currentShift.isOpen && !isAdmin) {
      if (currentShift.isSunday) {
        pushToast('Access Denied: Academy is closed on Sundays.', 'error');
      } else {
        pushToast('Access Denied: Operating hours are 02:00 PM – 08:00 PM.', 'error');
      }
      return false;
    }

    const authEmail = targetDesk.email || `${targetDesk.id.toLowerCase()}@tca.internal`;

    try {
      const cred = await signInWithEmailAndPassword(auth, authEmail, cleanToken);
      const isReadOnly = !currentShift.isOpen && isAdmin;

      setAuthUser(cred.user);
      setDeskId(targetDesk.id);
      sessionStorage.setItem(SESSION_KEY, targetDesk.id);

      setState((prev) => ({
        ...prev,
        isReadOnly,
        desk: targetDesk,
        session: {
          token: cleanToken,
          deskId: targetDesk.id,
          deskName: targetDesk.name,
          name: targetDesk.name,
          operatorName: targetDesk.name,
          role: isAdmin ? 'admin' : 'staff',
          branch: 'CAMPUS_1',
          scopes: targetDesk.scopes,
          authenticatedAt: new Date().toISOString(),
          expiresAt: Date.now() + 8 * 60 * 60 * 1000,
          isReadOnly,
          isLocked: false,
        }
      }));

      if (isReadOnly) {
        pushToast(`Admin Terminal Unlocked (View-Only Mode outside shift hours)`, 'info');
      } else {
        pushToast(`Terminal unlocked: Welcome ${targetDesk.name}`, 'success');
      }

      logAudit('AUTH_LOGIN', `Desk unlocked successfully`, targetDesk.name);
      return true;
    } catch (err: any) {
      console.error('Firebase Auth Security Error:', err.code, err.message);
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        pushToast('Access Denied: Invalid 6-Digit Token PIN', 'error');
      } else if (err.code === 'auth/too-many-requests') {
        pushToast('Terminal Locked: Too many failed attempts. Try again later.', 'error');
      } else if (err.code === 'auth/user-not-found') {
        pushToast(`Desk user ${authEmail} not found in Firebase Auth Console`, 'error');
      } else {
        pushToast('Authentication Server Error', 'error');
      }
      return false;
    }
  }, [state.desks, pushToast, logAudit]);

  const logout = useCallback(async () => {
    await signOut(auth).catch(() => {});
    setAuthUser(null);
    setDeskId(null);
    sessionStorage.removeItem(SESSION_KEY);
    setState((prev) => ({ ...prev, session: null, desk: null }));
    pushToast('Terminal Locked & Session Cleared', 'info');
  }, [pushToast]);

  const desk = useMemo(() => state.desks.find((d) => d.id === deskId) ?? null, [state.desks, deskId]);

  const can = useCallback((scope: DeskScope) => {
    if (!desk) return false;
    return desk.scopes.includes('*') || desk.scopes.includes(scope);
  }, [desk]);

  const value = useMemo<StoreCtx>(() => ({
    state,
    setState,
    desk,
    authUser,
    authLoading,
    loginWithToken,
    logout,
    can,
    toasts,
    pushToast,
    dismissToast,
    logAudit,
    queueMutation,
    forceSyncNow: flushBatchQueue,
    shift,
  }), [state, desk, authUser, authLoading, loginWithToken, logout, can, toasts, pushToast, dismissToast, logAudit, queueMutation, flushBatchQueue, shift]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}