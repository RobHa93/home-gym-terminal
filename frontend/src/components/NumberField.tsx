import { useEffect, useEffectEvent, useState } from 'react';
import { Delete, Minus, Plus } from 'lucide-react';
import { formatNumber } from '../utils/format';
import { Button, Modal } from './ui';

interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  unit?: string;
  step?: number;
  max?: number;
  allowDecimals?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'];

/** Zahlenfeld mit eigenem Ziffernblock, bedienbar per Touch, Maus und Tastatur. */
export const NumberField = (props: NumberFieldProps) => {
  const { label, value, unit } = props;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`${label}: ${value === null ? 'leer' : formatNumber(value)}`}
        onClick={() => setIsOpen(true)}
        className="h-14 w-full min-w-0 rounded-xl border border-line bg-ground px-2 text-center text-xl font-semibold text-ink tabular-nums active:bg-raised"
      >
        {value === null ? <span className="text-muted">–</span> : formatNumber(value)}
        {unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}
      </button>
      {isOpen && <Numpad {...props} onClose={() => setIsOpen(false)} />}
    </>
  );
};

const Numpad = ({ label, value, onChange, unit, step = 1, max = 1000, allowDecimals = false, onClose }: NumberFieldProps & { onClose: () => void }) => {
  const [text, setText] = useState(value === null ? '' : formatNumber(value));
  // Die erste Ziffer ersetzt den vorhandenen Wert.
  const [isUntouched, setIsUntouched] = useState(true);
  const current = text === '' ? null : Number(text.replace(',', '.'));

  const press = (key: string) => {
    const base = isUntouched ? '' : text;
    if (key === ',' && (!allowDecimals || base.includes(','))) return;
    const next = key === ',' && base === '' ? '0,' : base + key;
    if (Number(next.replace(',', '.')) > max || /,\d{3}/.test(next)) return;
    setIsUntouched(false);
    setText(next);
  };
  const erase = () => {
    setIsUntouched(false);
    setText(text.slice(0, -1));
  };
  const add = (delta: number) => {
    setIsUntouched(true);
    setText(formatNumber(Math.min(max, Math.max(0, (current ?? 0) + delta))));
  };
  const confirm = () => {
    onChange(current);
    onClose();
  };

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (/^\d$/.test(event.key)) press(event.key);
    else if (event.key === ',' || event.key === '.') press(',');
    else if (event.key === 'Backspace') erase();
    else if (event.key === 'ArrowUp') add(step);
    else if (event.key === 'ArrowDown') add(-step);
    else if (event.key === 'Enter') confirm();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const keyClass = 'h-14 text-2xl';
  return (
    <Modal title={label} onClose={onClose} className="max-w-sm">
      <div className="flex items-center gap-2">
        <Button className="size-14 px-0!" aria-label={`${formatNumber(step)} weniger`} onClick={() => add(-step)}>
          <Minus />
        </Button>
        <output className={`flex-1 text-center text-4xl font-bold tabular-nums ${isUntouched ? 'text-accent' : ''}`}>
          {text || '–'}
          {unit && <span className="ml-1 text-lg font-normal text-muted">{unit}</span>}
        </output>
        <Button className="size-14 px-0!" aria-label={`${formatNumber(step)} mehr`} onClick={() => add(step)}>
          <Plus />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <Button key={key} className={keyClass} disabled={key === ',' && !allowDecimals} onClick={() => press(key)}>
            {key}
          </Button>
        ))}
        <Button className={keyClass} aria-label="Löschen" onClick={erase}>
          <Delete />
        </Button>
      </div>
      <Button variant="primary" className="shrink-0" onClick={confirm}>
        Übernehmen
      </Button>
    </Modal>
  );
};
