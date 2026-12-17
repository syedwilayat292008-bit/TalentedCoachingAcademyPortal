import { motion } from 'framer-motion';
import { Delete, GraduationCap, Lock, Phone, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../lib/store';
import { CAMPUS, unlockAudioIfPossible } from './pinlock-helpers';

export function PinLock() {
  const { state, login, pushToast } = useStore();
  const [selectedDesk, setSelectedDesk] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [showHints, setShowHints] = useState(false);

  const desk = state.desks.find((d) => d.id === selectedDesk) ?? null;

  const press = (digit: string) => {
    unlockAudioIfPossible();
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      window.setTimeout(() => {
        const matched = login(next);
        if (matched) {
          pushToast(`Welcome back, ${matched.name} — ${matched.title}.`, 'success');
        } else {
          setError(true);
          setPin('');
          window.setTimeout(() => setError(false), 500);
        }
      }, 140);
    }
  };

  const backspace = () => setPin((p) => p.slice(0, -1));

  return (
    <div className="min-h-screen bg-ink-900 relative overflow-hidden flex">
      {/* Background image + overlay */}
      <div className="absolute inset-0">
        <img src="/images/campus.jpg" alt="" className="w-full h-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-br from-ink-900 via-ink-900/92 to-royal-700/70" />
        <div className="absolute inset-0 grid-paper opacity-30" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row w-full min-h-screen">
        {/* Left: brand panel */}
        <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 py-10">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-royal-500 to-royal-600 flex items-center justify-center font-display font-extrabold text-white shadow-xl shadow-royal-500/40">
              TCA
            </div>
            <div>
              <div className="font-display font-extrabold text-white text-lg leading-tight">Talented Coaching Academy</div>
              <div className="text-[11px] text-royal-300 font-semibold tracking-widest uppercase">Master System Portal</div>
            </div>
          </div>
          <h1 className="font-display text-3xl lg:text-5xl font-extrabold text-white leading-tight max-w-xl">
            One campus. Every desk.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-royal-300 to-sky-300">Fully in control.</span>
          </h1>
          <p className="text-slate-300 mt-5 max-w-lg text-sm lg:text-base leading-relaxed">
            Admissions, fees, gate scanning, examinations, homework broadcasting, expenses and payroll — unified for the
            Executive Dashboard, Campus Manager and Controller of Examinations.
          </p>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur">
              <div className="flex items-center gap-2 text-royal-300 text-xs font-bold uppercase tracking-wide"><GraduationCap size={14} /> Two Academies</div>
              <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">English Language Academy (5 levels) & Academic Coaching, Classes 1–12 with FSc & ICS groups.</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur">
              <div className="flex items-center gap-2 text-royal-300 text-xs font-bold uppercase tracking-wide"><ShieldCheck size={14} /> Evening Shift</div>
              <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">{CAMPUS.shift.label} • {CAMPUS.campusName}, Near Niazi Adda, Old Haji Camp, Peshawar.</p>
            </div>
          </div>
          <div className="mt-8 flex items-center gap-2 text-slate-400 text-xs">
            <Phone size={13} className="text-royal-300" />
            Helpline & official WhatsApp: <span className="font-mono font-bold text-white">{CAMPUS.helpline}</span>
          </div>
        </div>

        {/* Right: PIN pad */}
        <div className="w-full lg:w-[460px] flex items-center justify-center px-6 py-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-sm bg-white/[.06] backdrop-blur-xl border border-white/10 rounded-3xl p-7 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-white mb-1">
              <Lock size={15} className="text-royal-300" />
              <span className="text-sm font-bold">Quick PIN Authentication</span>
            </div>
            <p className="text-[11px] text-slate-400 mb-4">Select your executive desk, then enter your 4-digit PIN.</p>

            <div className="grid grid-cols-3 gap-2 mb-5">
              {state.desks.map((d) => (
                <button
                  key={d.id}
                  onClick={() => { setSelectedDesk(d.id); setPin(''); }}
                  className={`rounded-xl px-2 py-2.5 text-center transition-all border ${
                    selectedDesk === d.id
                      ? 'bg-royal-500 border-royal-400 text-white shadow-lg shadow-royal-500/30'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight">{d.name}</div>
                  <div className="text-[9px] opacity-75 leading-tight mt-0.5">{d.title}</div>
                </button>
              ))}
            </div>

            <div className={`flex justify-center gap-3 mb-6 ${error ? 'animate-shake' : ''}`}>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                    error ? 'border-rose-400 bg-rose-400' : i < pin.length ? 'border-royal-300 bg-royal-300 scale-110' : 'border-white/30'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  onClick={() => press(d)}
                  className="h-13 py-3.5 rounded-xl bg-white/10 hover:bg-royal-500 active:scale-95 text-white font-display font-bold text-lg transition-all"
                >
                  {d}
                </button>
              ))}
              <button onClick={() => { setPin(''); }} className="py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-bold transition-all">
                CLEAR
              </button>
              <button onClick={() => press('0')} className="py-3.5 rounded-xl bg-white/10 hover:bg-royal-500 active:scale-95 text-white font-display font-bold text-lg transition-all">
                0
              </button>
              <button onClick={backspace} className="py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center transition-all" aria-label="Backspace">
                <Delete size={18} />
              </button>
            </div>

            {error && <p className="text-rose-300 text-xs font-semibold text-center mt-4">Incorrect PIN. Please try again.</p>}
            {desk && !error && (
              <p className="text-slate-400 text-[11px] text-center mt-4">
                Signing in to <span className="text-white font-semibold">{desk.title}</span> desk — {desk.email}
              </p>
            )}

            <button onClick={() => setShowHints((v) => !v)} className="w-full mt-5 text-[11px] text-slate-500 hover:text-slate-300 transition">
              {showHints ? 'Hide demo access codes' : 'Show demo access codes'}
            </button>
            {showHints && (
              <div className="mt-2 rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                {state.desks.map((d) => (
                  <div key={d.id} className="flex justify-between text-[11px] text-slate-300">
                    <span>{d.name} — {d.title}</span>
                    <span className="font-mono font-bold text-royal-300">{d.pin}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
