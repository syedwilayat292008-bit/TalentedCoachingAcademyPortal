import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import QRCode from 'qrcode';
import { toneColor } from '../lib/utils';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,.06)] ${className}`}>{children}</div>;
}

export function SectionTitle({ icon, title, sub, right }: { icon?: ReactNode; title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5">
        {icon && <span className="w-9 h-9 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center">{icon}</span>}
        <div>
          <h3 className="font-display font-bold text-ink-900 leading-tight">{title}</h3>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

type BadgeTone = 'blue' | 'green' | 'amber' | 'red' | 'slate' | 'violet' | 'teal';
const badgeTones: Record<BadgeTone, string> = {
  blue: 'bg-royal-50 text-royal-600 border-royal-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
};

export function Badge({ tone = 'slate', children, className = '' }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeTones[tone]} ${className}`}>{children}</span>;
}

export function statusTone(status: string): BadgeTone {
  const map: Record<string, BadgeTone> = {
    Active: 'green', Inactive: 'amber', Graduated: 'blue', Left: 'slate',
    New: 'blue', Contacted: 'violet', 'Test Scheduled': 'amber', Admitted: 'green', Deferred: 'slate', Closed: 'red',
    Paid: 'green', Pending: 'amber', Published: 'green', Draft: 'slate', Corrected: 'amber',
    Live: 'green', Paused: 'amber',
    'Valid Entry': 'green', 'Late Entry': 'amber', 'Fee Defaulter': 'red', 'Inactive Record': 'red', 'Duplicate Scan': 'slate',
  };
  return map[status] ?? 'slate';
}

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'dark' | 'ghost' | 'danger' | 'white' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({ variant = 'primary', size = 'md', className = '', children, ...rest }: BtnProps) {
  const variants = {
    primary: 'bg-royal-500 hover:bg-royal-600 text-white shadow-sm shadow-royal-500/30',
    dark: 'bg-ink-900 hover:bg-ink-800 text-white',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white',
    white: 'bg-white hover:bg-slate-50 text-ink-900 border border-slate-200 shadow-sm',
    outline: 'bg-white hover:bg-royal-50 text-royal-600 border border-royal-300',
  };
  const sizes = { sm: 'px-2.5 py-1.5 text-xs rounded-lg', md: 'px-4 py-2 text-sm rounded-xl', lg: 'px-5 py-2.5 text-sm rounded-xl' };
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition-all active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-ink-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500/30 focus:border-royal-400 transition ${className}`} {...rest} />;
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-royal-500/30 focus:border-royal-400 transition ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-ink-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500/30 focus:border-royal-400 transition ${className}`} {...rest} />;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/50 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={`bg-white rounded-2xl shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[88vh] overflow-y-auto`}
            initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-2xl z-10">
              <h3 className="font-display font-bold text-ink-900">{title}</h3>
              <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500" aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string) => void }) {
  return (
    <div className="inline-flex bg-slate-100 rounded-xl p-1 gap-1 flex-wrap">
      {tabs.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${active === t ? 'bg-white text-royal-600 shadow-sm' : 'text-slate-500 hover:text-ink-900'}`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, tone, size = 40 }: { name: string; tone: number; size?: number }) {
  return (
    <div
      className="rounded-xl flex items-center justify-center font-display font-bold text-white shrink-0"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${toneColor(tone)}, ${toneColor(tone + 3)})`, fontSize: size * 0.34 }}
    >
      {name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
    </div>
  );
}

export function QRImage({ value, size = 120, className = '' }: { value: string; size?: number; className?: string }) {
  const [url, setUrl] = useState<string>('');
  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#0F172A', light: '#FFFFFF' } })
      .then((u) => { if (mounted) setUrl(u); })
      .catch(() => undefined);
    return () => { mounted = false; };
  }, [value, size]);
  if (!url) return <div style={{ width: size, height: size }} className="bg-slate-100 rounded-lg animate-pulse" />;
  return <img src={url} width={size} height={size} className={className} alt="QR code" />;
}

export function ProgressBar({ pct, color = '#2563EB', height = 8 }: { pct: number; color?: string; height?: number }) {
  return (
    <div className="w-full rounded-full bg-slate-100 overflow-hidden" style={{ height }}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  );
}

export function Toggle({ on, onChange, disabled = false }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      onClick={() => !disabled && onChange(!on)}
      className={`relative w-11 h-6 rounded-full transition-colors ${on ? 'bg-royal-500' : 'bg-slate-300'} ${disabled ? 'opacity-50' : ''}`}
      aria-pressed={on}
    >
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export function EmptyState({ icon, title, sub }: { icon: ReactNode; title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">{icon}</div>
      <p className="font-semibold text-slate-600 text-sm">{title}</p>
      {sub && <p className="text-xs text-slate-400 mt-1 max-w-xs">{sub}</p>}
    </div>
  );
}
