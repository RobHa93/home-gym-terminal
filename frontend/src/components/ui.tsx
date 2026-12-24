// Kleine, überall verwendete Bausteine.
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { X } from 'lucide-react';
import type { User } from '../../../shared/types';

const BUTTON_VARIANTS = {
  primary: 'bg-accent text-black active:bg-accent/80',
  secondary: 'bg-raised text-ink active:bg-line',
  danger: 'bg-danger/15 text-danger active:bg-danger/30',
  ghost: 'text-muted active:bg-raised',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_VARIANTS;
}

export const Button = ({ variant = 'secondary', className = '', ...props }: ButtonProps) => (
  <button
    type="button"
    className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold disabled:opacity-40 ${BUTTON_VARIANTS[variant]} ${className}`}
    {...props}
  />
);

const FIELD = 'h-12 w-full min-w-0 rounded-xl border border-line bg-ground px-4 text-base text-ink placeholder:text-muted';

export const TextInput = ({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) => (
  <input autoComplete="off" className={`${FIELD} ${className}`} {...props} />
);

export const Select = ({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={`${FIELD} ${className}`} {...props} />
);

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm text-muted">
    {label}
    {children}
  </label>
);

export const ErrorNote = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="rounded-xl bg-danger/15 px-4 py-3 text-danger">
      {children}
    </p>
  ) : null;

export const EmptyNote = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">{children}</p>
);

export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="mb-4 flex min-h-12 flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold">{title}</h1>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
);

interface SegmentsProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export const Segments = <T extends string>({ options, value, onChange }: SegmentsProps<T>) => (
  <div className="flex rounded-xl bg-panel p-1">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className={`h-11 flex-1 rounded-lg px-5 font-semibold whitespace-nowrap ${option.value === value ? 'bg-raised text-ink' : 'text-muted'}`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export const ProgressBar = ({ percent, label }: { percent: number; label: string }) => (
  <div
    role="progressbar"
    aria-label={label}
    aria-valuenow={Math.round(percent)}
    aria-valuemin={0}
    aria-valuemax={100}
    className="h-2 overflow-hidden rounded-full bg-raised"
  >
    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, percent)}%` }} />
  </div>
);

export const Avatar = ({ user, className = 'size-12 text-lg' }: { user: Pick<User, 'name' | 'color'>; className?: string }) => (
  <span
    aria-hidden
    className={`grid shrink-0 place-items-center rounded-full font-bold text-black ${className}`}
    style={{ backgroundColor: user.color }}
  >
    {user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
  </span>
);

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

export const Modal = ({ title, onClose, children, className = 'max-w-lg' }: ModalProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialog.current && onClose()}
      className={`m-auto max-h-[96dvh] w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-line bg-panel text-ink backdrop:bg-black/70 ${className}`}
    >
      <div className="flex max-h-[96dvh] flex-col p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <Button variant="ghost" className="w-12 px-0!" aria-label="Schliessen" onClick={onClose}>
            <X />
          </Button>
        </div>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
};
