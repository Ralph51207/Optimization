import { useId, useState, type ReactNode } from 'react';
import { copyText } from '../lib/download';
import type { RunStatus } from '../engine/types';

/** A plain page section: a heading, optional controls on the right, then content. */
export function Panel({ title, actions, children, className = '', id }: { title: string; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`section ${className}`} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="section-head">
        <h2 id={id ? `${id}-title` : undefined}>{title}</h2>
        {actions && <div className="section-actions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Field({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
  inputMode = 'decimal',
  suffix,
  ariaLabel,
}: {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric' | 'text';
  suffix?: ReactNode;
  ariaLabel?: string;
}) {
  const id = useId();
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="field-row">
        <input
          id={id}
          value={value}
          placeholder={placeholder}
          inputMode={inputMode}
          aria-invalid={!!error}
          aria-label={ariaLabel}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        {suffix}
      </div>
      {(error || hint) && (
        <p id={`${id}-msg`} className={error ? 'msg error' : 'msg hint'}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function CopyButton({ text, label = 'Copy value' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy-btn"
      aria-label={label}
      title={label}
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        }
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

const STATUS_META: Record<RunStatus, { kind: 'ok' | 'warn' | 'fail'; label: string }> = {
  CONVERGED: { kind: 'ok', label: 'Converged' },
  MAX_ITERATIONS: { kind: 'warn', label: 'Stopped at the iteration limit' },
  INVALID_BRACKET: { kind: 'fail', label: 'Invalid interval' },
  FLAT_SECANT: { kind: 'fail', label: 'Flat secant line' },
  DIVERGED: { kind: 'fail', label: 'Diverged' },
  DOMAIN_ERROR: { kind: 'fail', label: 'Outside the domain' },
  INVALID_INPUT: { kind: 'warn', label: 'Invalid input' },
};

export function statusMeta(s: RunStatus) {
  return STATUS_META[s];
}

export function StatusPill({ status }: { status: RunStatus }) {
  const m = STATUS_META[status];
  return <span className={`status-text ${m.kind}`}>{m.label}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
