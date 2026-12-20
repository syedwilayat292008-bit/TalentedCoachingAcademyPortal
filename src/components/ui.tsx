import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, X } from 'lucide-react';
import QRCode from 'qrcode';
import { toneColor } from '../lib/utils';

// ============================================================================
// 1. CARDS & TITLES
// ============================================================================
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({
  icon,
  title,
  sub,
  right
}: {
  icon?: ReactNode;
  title: string;
  sub?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5">
        {icon && (
          <span className="w-9 h-9 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0 border border-royal-100 shadow-2xs">
            {icon}
          </span>
        )}
        <div>
          <h3 className="font-display font-extrabold text-slate-900 leading-tight text-sm md:text-base">{title}</h3>
          {sub && <p className="text-xs text-slate-500 mt-0.5 font-semibold">{sub}</p>}
        </div>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

// ============================================================================
// 2. BADGES & STATUS TONES
// ============================================================================
export type BadgeTone = 'blue' | 'green' | 'amber' | 'red' | 'slate' | 'violet' | 'teal' | 'danger' | 'warning' | 'info' | 'purple' | 'indigo' | 'gray' | 'dark';

const badgeTones: Record<BadgeTone, string> = {
  blue: 'bg-royal-50 text-royal-800 border-royal-200',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-rose-50 text-rose-800 border-rose-200',
  danger: 'bg-rose-50 text-rose-800 border-rose-200',
  slate: 'bg-slate-100 text-slate-800 border-slate-200',
  gray: 'bg-slate-100 text-slate-800 border-slate-200',
  dark: 'bg-slate-800 text-white border-slate-700',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  purple: 'bg-purple-50 text-purple-800 border-purple-200',
  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
};

export function Badge({
  tone = 'slate',
  children,
  className = ''
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border tracking-wide ${badgeTones[tone] || badgeTones.slate} ${className}`}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  const map: Record<string, BadgeTone> = {
    Active: 'green',
    Inactive: 'amber',
    Graduated: 'blue',
    Left: 'slate',
    Suspended: 'red',
    New: 'blue',
    Contacted: 'violet',
    'Test Scheduled': 'amber',
    Admitted: 'green',
    Enrolled: 'green',
    Deferred: 'slate',
    Closed: 'red',
    Approved: 'green',
    Rejected: 'red',
    Paid: 'green',
    Pending: 'amber',
    Published: 'green',
    Draft: 'slate',
    Corrected: 'amber',
    Live: 'green',
    Paused: 'amber',
    Syncing: 'blue',
    'On Leave': 'amber',
    Resigned: 'red',
    'Valid Entry': 'green',
    'Late Entry': 'amber',
    'Fee Defaulter': 'red',
    'Inactive Record': 'red',
    'Duplicate Scan': 'slate',
    Scheduled: 'blue',
    'In Progress': 'amber',
    Completed: 'green',
    Cancelled: 'red',
  };
  return map[status] ?? 'slate';
}

// ============================================================================
// 3. INTERACTIVE BUTTONS & FORM INPUTS
// ============================================================================
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'dark' | 'ghost' | 'danger' | 'white' | 'outline' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}: BtnProps) {
  const variants = {
    primary: 'bg-royal-600 hover:bg-royal-700 active:bg-royal-800 text-white shadow-xs shadow-royal-600/30',
    dark: 'bg-slate-900 hover:bg-slate-800 active:bg-black text-white shadow-xs',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-700 active:bg-slate-200',
    danger: 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-xs shadow-rose-600/30',
    white: 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-xs',
    outline: 'bg-white hover:bg-royal-50 text-royal-600 border border-royal-300 shadow-xs',
    success: 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs shadow-emerald-600/30',
  };

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs rounded-lg font-bold',
    md: 'px-4 py-2 text-xs md:text-sm rounded-xl font-bold',
    lg: 'px-5 py-2.5 text-sm rounded-xl font-extrabold'
  };

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-display transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs md:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500/20 focus:border-royal-500 transition shadow-2xs font-semibold ${className}`}
      {...rest}
    />
  );
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs md:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-royal-500/20 focus:border-royal-500 transition shadow-2xs font-semibold ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs md:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500/20 focus:border-royal-500 transition shadow-2xs font-semibold ${className}`}
      {...rest}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1.5 select-none">
        {label}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500 mt-1 font-medium">{hint}</span>}
    </label>
  );
}

// ============================================================================
// 4. ANIMATED ACCESSIBLE MODAL DIALOG
// ============================================================================
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={`bg-white rounded-3xl shadow-2xl w-full ${
              wide ? 'max-w-3xl' : 'max-w-lg'
            } max-h-[90vh] flex flex-col overflow-hidden border border-slate-100`}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-100 bg-slate-50/50 rounded-t-3xl shrink-0">
              <h3 className="font-display font-extrabold text-slate-900 text-sm md:text-base leading-tight">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl hover:bg-slate-200/60 active:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-900 transition"
                aria-label="Close Modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ============================================================================
// 5. TABS & SWITCHERS
// ============================================================================
export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string) => void }) {
  return (
    <div className="inline-flex bg-slate-100/90 rounded-2xl p-1 gap-1 flex-wrap border border-slate-200/60">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all select-none ${
            active === t
              ? 'bg-white text-royal-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

// ============================================================================
// 6. AVATARS & QR IMAGES
// ============================================================================
export function Avatar({ name = 'TCA', tone = 0, size = 38 }: { name?: string; tone?: number | string; size?: number }) {
  const safeName = (name || 'Staff User').trim();
  const initials = safeName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'TC';

  const numericTone = typeof tone === 'number' ? tone : (typeof tone === 'string' && !isNaN(Number(tone)) ? Number(tone) : 1);

  return (
    <div
      className="rounded-xl flex items-center justify-center font-display font-extrabold text-white shrink-0 shadow-2xs select-none"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${toneColor(numericTone)}, ${toneColor(numericTone + 3)})`,
        fontSize: size * 0.36
      }}
    >
      {initials}
    </div>
  );
}

export function QRImage({ value, size = 120, className = '' }: { value: string; size?: number; className?: string }) {
  const [url, setUrl] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    })
      .then((u) => {
        if (isMounted) setUrl(u);
      })
      .catch((err) => {
        console.warn('QR Generation Error:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [value, size]);

  if (!url) {
    return (
      <div
        style={{ width: size, height: size }}
        className="bg-slate-100 rounded-xl flex items-center justify-center animate-pulse border border-slate-200"
      >
        <Loader2 size={16} className="animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <img
      src={url}
      width={size}
      height={size}
      className={`rounded-xl border border-slate-200/80 shadow-2xs ${className}`}
      alt="Verification QR"
    />
  );
}

// ============================================================================
// 7. PROGRESS BARS & TOGGLES
// ============================================================================
export function ProgressBar({ pct, color = '#2563EB', height = 8 }: { pct: number; color?: string; height?: number }) {
  return (
    <div className="w-full rounded-full bg-slate-100 overflow-hidden" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </div>
  );
}

export function Toggle({ on, onChange, disabled = false }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!on)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none ${
        on ? 'bg-royal-600' : 'bg-slate-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      aria-pressed={on}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          on ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  );
}

// ============================================================================
// 8. EMPTY STATES
// ============================================================================
export function EmptyState({ icon, title, sub }: { icon: ReactNode; title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-13 h-13 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mb-3.5 border border-slate-200 shadow-2xs">
        {icon}
      </div>
      <p className="font-display font-extrabold text-slate-800 text-sm md:text-base">{title}</p>
      {sub && <p className="text-xs text-slate-500 mt-1 max-w-sm font-semibold leading-relaxed">{sub}</p>}
    </div>
  );
}