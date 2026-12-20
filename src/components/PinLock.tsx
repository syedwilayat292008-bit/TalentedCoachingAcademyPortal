import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Delete,
  GraduationCap,
  Lock,
  Phone,
  ShieldCheck,
  Loader2,
  Sparkles,
  Clock,
  CalendarX,
  AlertCircle,
  Eye
} from 'lucide-react';
import { useStore } from '../lib/store';
import { CAMPUS } from '../lib/utils';

const TOKEN_DIGIT_LIMIT = 6;

export function PinLock() {
  const { state, loginWithToken, pushToast, shift } = useStore();
  const [selectedDeskId, setSelectedDeskId] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedDesk = state.desks.find((d) => d.id === selectedDeskId) ?? null;

  // Process digit input and trigger auto-login on reaching 6 digits
  const handleDigit = useCallback(async (digit: string) => {
    if (pin.length >= TOKEN_DIGIT_LIMIT || isSubmitting) return;

    const nextPin = pin + digit;
    setPin(nextPin);

    if (nextPin.length === TOKEN_DIGIT_LIMIT) {
      setIsSubmitting(true);
      try {
        const success = await loginWithToken(nextPin, selectedDeskId);
        if (!success) {
          setError(true);
          setErrorMessage('Invalid 6-digit terminal security PIN.');
          setPin('');
          pushToast('Invalid 6-digit terminal security PIN.', 'error');
          window.setTimeout(() => {
            setError(false);
            setErrorMessage('');
          }, 1200);
        }
      } catch (err: any) {
        setError(true);
        setErrorMessage(err?.message || 'Authentication failed.');
        setPin('');
        window.setTimeout(() => {
          setError(false);
          setErrorMessage('');
        }, 1200);
      } finally {
        setIsSubmitting(false);
      }
    }
  }, [pin, isSubmitting, loginWithToken, selectedDeskId, pushToast]);

  const handleBackspace = useCallback(() => {
    if (isSubmitting) return;
    setPin((prev) => prev.slice(0, -1));
  }, [isSubmitting]);

  const handleClear = useCallback(() => {
    if (isSubmitting) return;
    setPin('');
    setError(false);
    setErrorMessage('');
  }, [isSubmitting]);

  // Physical Keyboard Listener for rapid terminal entry
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSubmitting) return;

      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleDigit, handleBackspace, handleClear, isSubmitting]);

  return (
    <div className="min-h-screen bg-ink-950 relative overflow-hidden flex selection:bg-royal-500 selection:text-white">
      {/* Background Graphic & Accent Glows */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-ink-950 via-ink-900 to-royal-950/80" />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-royal-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-sky-600/10 rounded-full blur-[120px] pointer-events-none" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row w-full min-h-screen">
        {/* Left: Brand Presentation */}
        <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 py-12">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-royal-500 to-royal-700 flex items-center justify-center font-display font-black text-white text-xl shadow-xl shadow-royal-600/30 border border-white/10">
              TCA
            </div>
            <div>
              <div className="font-display font-black text-white text-xl tracking-tight leading-tight">
                Talented Coaching Academy
              </div>
              <div className="text-[11px] text-royal-300 font-bold tracking-widest uppercase flex items-center gap-1.5 mt-0.5">
                <Sparkles size={11} /> Master Management Portal
              </div>
            </div>
          </div>

          <h1 className="font-display text-3xl lg:text-5xl font-black text-white leading-[1.15] max-w-xl">
            One Campus. Every Desk.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-royal-300 via-sky-300 to-blue-200">
              Synchronized & In Control.
            </span>
          </h1>

          <p className="text-slate-300 mt-5 max-w-lg text-sm lg:text-base leading-relaxed">
            Admissions, fee collection, turnstile QR gate scanning, examination scheduling, homework diary broadcasting, operational expenses, and faculty payroll.
          </p>

          {/* Real-time Campus Shift Operational Window Status Card */}
          <div className="mt-6 max-w-lg">
            <div className={`p-4 rounded-2xl border backdrop-blur-md flex items-center justify-between ${
              shift.isSunday 
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : shift.isOpen 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl ${
                  shift.isSunday ? 'bg-rose-500/20' : shift.isOpen ? 'bg-emerald-500/20' : 'bg-amber-500/20'
                }`}>
                  {shift.isSunday ? <CalendarX size={18} /> : <Clock size={18} />}
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider">{shift.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Operating Schedule: {shift.shiftWindow}
                  </div>
                </div>
              </div>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                shift.isOpen ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'
              }`}>
                {shift.isOpen ? 'GATES OPEN' : 'GATES ARMED'}
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg">
            <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-4 backdrop-blur-md">
              <div className="flex items-center gap-2 text-royal-300 text-xs font-bold uppercase tracking-wider">
                <GraduationCap size={15} /> Academic & Language
              </div>
              <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
                English Language Academy (5 Levels) & Academic Coaching (Classes 9–12, FSc, ICS & Pre-Engineering).
              </p>
            </div>

            <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-4 backdrop-blur-md">
              <div className="flex items-center gap-2 text-royal-300 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck size={15} /> Campus Operations
              </div>
              <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
                {CAMPUS.shift.label} • {CAMPUS.campusName}, {CAMPUS.address}.
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-slate-400 text-xs">
            <Phone size={13} className="text-royal-400" />
            Official Campus Helpline: <span className="font-mono font-bold text-white tracking-wider">{CAMPUS.helpline}</span>
          </div>
        </div>

        {/* Right: Security Keypad Panel */}
        <div className="w-full lg:w-[480px] flex items-center justify-center px-6 py-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-sm bg-white/[0.05] backdrop-blur-2xl border border-white/10 rounded-3xl p-7 shadow-2xl relative overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-white">
                <div className="p-1.5 rounded-lg bg-royal-500/20 text-royal-300 border border-royal-400/20">
                  <Lock size={15} />
                </div>
                <span className="text-sm font-bold">Terminal Token Unlock</span>
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/10">
                6-DIGIT PIN
              </span>
            </div>

            <p className="text-[11px] text-slate-400 mb-4">
              Enter your assigned 6-digit security token to open this desk terminal.
            </p>

            {/* Shift/Sunday Notice for Off-Hours */}
            {!shift.isOpen && (
              <div className="mb-4 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2 text-[11px] text-amber-200">
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-amber-400" />
                <div>
                  <span className="font-bold">Off-Shift / Closed:</span> Staff logins are locked. Super Admin PIN enters <span className="underline font-semibold flex items-center gap-1 inline-flex"><Eye size={11} /> View-Only Mode</span>.
                </div>
              </div>
            )}

            {/* Optional Active Desk Quick Selection */}
            {state.desks.length > 0 && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                {state.desks.filter((d) => d.isActive).map((d) => {
                  const isLockedByAdmin = !!d.isLocked;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={isLockedByAdmin}
                      onClick={() => {
                        if (isLockedByAdmin) return;
                        setSelectedDeskId(d.id);
                        setPin('');
                      }}
                      className={`rounded-xl px-2.5 py-2 text-left transition-all border ${
                        isLockedByAdmin
                          ? 'bg-rose-950/30 border-rose-800/40 opacity-60 cursor-not-allowed'
                          : selectedDeskId === d.id
                          ? 'bg-royal-600/40 border-royal-400 text-white shadow-lg shadow-royal-600/20'
                          : 'bg-white/[0.03] border-white/5 text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-[11px] font-bold leading-tight truncate">{d.name}</div>
                        {isLockedByAdmin && (
                          <span className="text-[8px] bg-rose-500/30 text-rose-300 font-bold px-1 rounded">
                            LOCKED
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-slate-400 leading-tight mt-0.5 truncate">{d.title}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 6-Digit PIN Indicators */}
            <div
              className={`flex justify-center items-center gap-3 py-3 mb-5 bg-black/20 rounded-2xl border border-white/5 transition-transform ${
                error ? 'animate-shake' : ''
              }`}
            >
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-200 ${
                    error
                      ? 'border-rose-400 bg-rose-400 scale-95'
                      : i < pin.length
                      ? 'border-royal-400 bg-royal-400 scale-110 shadow-sm shadow-royal-400/50'
                      : 'border-white/20 bg-white/5'
                  }`}
                />
              ))}
            </div>

            {/* Keypad Grid */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleDigit(digit)}
                  className="h-12 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-royal-600 active:scale-95 text-white font-display font-bold text-lg transition-all border border-white/5 shadow-sm disabled:opacity-50"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                disabled={isSubmitting || pin.length === 0}
                onClick={handleClear}
                className="py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/10 active:scale-95 text-slate-400 text-xs font-bold transition-all border border-white/5 disabled:opacity-30 uppercase tracking-wider"
              >
                Clear
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleDigit('0')}
                className="py-2.5 rounded-2xl bg-white/[0.07] hover:bg-royal-600 active:scale-95 text-white font-display font-bold text-lg transition-all border border-white/5 disabled:opacity-50"
              >
                0
              </button>

              <button
                type="button"
                disabled={isSubmitting || pin.length === 0}
                onClick={handleBackspace}
                className="py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/10 active:scale-95 text-slate-300 flex items-center justify-center transition-all border border-white/5 disabled:opacity-30"
                aria-label="Backspace"
              >
                <Delete size={18} />
              </button>
            </div>

            {/* Status & Error Display */}
            <div className="min-h-[28px] mt-3.5 flex items-center justify-center">
              {isSubmitting ? (
                <div className="flex items-center gap-2 text-royal-300 text-xs font-semibold">
                  <Loader2 size={14} className="animate-spin" /> Verifying Terminal Credentials...
                </div>
              ) : error ? (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-rose-400 text-xs font-semibold text-center"
                >
                  {errorMessage || 'Invalid Security Token. Access Denied.'}
                </motion.p>
              ) : selectedDesk ? (
                <p className="text-slate-400 text-[11px] text-center truncate">
                  Unlocking for: <span className="text-white font-bold">{selectedDesk.name}</span> ({selectedDesk.title})
                </p>
              ) : (
                <p className="text-slate-500 text-[10px] text-center">
                  Protected by Firebase Auth Scrypt Encryption
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}