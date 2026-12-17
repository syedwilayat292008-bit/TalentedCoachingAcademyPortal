import { createContext, useCallback, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { AppState, Desk, DeskScope } from './types';
import { buildSeed } from './seed';
import { isoDate, nowTime, uid } from './utils';

const LS_KEY = 'tca-master-state-v3';
const SESSION_KEY = 'tca-master-session-v3';

export interface Toast { id: string; message: string; tone: 'success' | 'error' | 'info' }

interface StoreCtx {
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  desk: Desk | null;
  login: (pin: string) => Desk | null;
  logout: () => void;
  can: (scope: DeskScope) => boolean;
  toasts: Toast[];
  pushToast: (message: string, tone?: Toast['tone']) => void;
  dismissToast: (id: string) => void;
  logAudit: (action: string, detail: string, actor?: string) => void;
  resetAll: () => void;
}

const Ctx = createContext<StoreCtx | null>(null);

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.students) && parsed.students.length > 0 && Array.isArray(parsed.desks) && parsed.desks.length > 0) {
        return parsed;
      }
    }
  } catch {
    /* fall through to seed */
  }
  return buildSeed();
}

function loadSession(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const [deskId, setDeskId] = useState<string | null>(loadSession);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked — non-fatal */
    }
  }, [state]);

  useEffect(() => {
    try {
      if (deskId) sessionStorage.setItem(SESSION_KEY, deskId);
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }, [deskId]);

  // Firebase sync heartbeat
  useEffect(() => {
    const t = window.setInterval(() => {
      setState((prev) => {
        if (prev.sync.status !== 'Live') return prev;
        return {
          ...prev,
          sync: {
            ...prev.sync,
            lastSync: new Date().toISOString(),
            pending: Math.max(0, prev.sync.pending - 1),
          },
        };
      });
    }, 20000);
    return () => window.clearInterval(t);
  }, []);

  const desk = useMemo(() => state.desks.find((d) => d.id === deskId) ?? null, [state.desks, deskId]);

  const login = useCallback((pin: string): Desk | null => {
    const found = state.desks.find((d) => d.pin === pin.trim());
    if (found) setDeskId(found.id);
    return found ?? null;
  }, [state.desks]);

  const logout = useCallback(() => setDeskId(null), []);

  const can = useCallback((scope: DeskScope) => {
    if (!desk) return false;
    return desk.scopes.includes('*') || desk.scopes.includes(scope);
  }, [desk]);

  const pushToast = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = uid('TOAST');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logAudit = useCallback((action: string, detail: string, actor?: string) => {
    setState((prev) => ({
      ...prev,
      audit: [
        { id: uid('AUD'), time: `${isoDate()} ${nowTime().slice(0, 5)}`, actor: actor ?? prev.desks.find((d) => d.id === deskId)?.name ?? 'System', action, detail },
        ...prev.audit,
      ].slice(0, 60),
    }));
  }, [deskId]);

  const resetAll = useCallback(() => {
    try {
      localStorage.removeItem(LS_KEY);
    } catch {
      /* ignore */
    }
    setState(buildSeed());
  }, []);

  const value = useMemo<StoreCtx>(() => ({
    state, setState, desk, login, logout, can, toasts, pushToast, dismissToast, logAudit, resetAll,
  }), [state, desk, login, logout, can, toasts, pushToast, dismissToast, logAudit, resetAll]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
