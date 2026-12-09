import { useId, type ReactNode } from 'react';

/** On/off setting. The label never changes; the switch shows the state. */
export function Switch({ label, checked, onChange, hint, disabled }: {
  label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="switch-row">
      <label htmlFor={id} className="switch-label">
        {label}
        {hint && <span className="hint">{hint}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className="switch"
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="knob" />
      </button>
    </div>
  );
}

export interface Option<T> { value: T; label: ReactNode; title?: string }

/** Choose one of a few options. */
export function Segmented<T extends string | number>({ label, value, options, onChange, compact }: {
  label?: ReactNode; value: T | null; options: Option<T>[]; onChange: (v: T) => void; compact?: boolean;
}) {
  const id = useId();
  return (
    <div className="field">
      {label && <div className="field-label" id={id}>{label}</div>}
      <div className={`seg${compact ? ' seg-compact' : ''}`} role="radiogroup" aria-labelledby={label ? id : undefined}
        style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} title={o.title}
            onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Labelled range input with its current value shown on the right. */
export function Slider({ label, value, min, max, step = 1, onChange, display, title, disabled }: {
  label: ReactNode; value: number; min: number; max: number; step?: number;
  onChange: (v: number) => void; display: ReactNode; title?: string; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span>{label}</span>
        <output htmlFor={id} title={title}>{display}</output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(+e.target.value)} />
    </div>
  );
}

/** Term/value rows for facts. */
export function Facts({ rows }: { rows: [ReactNode, ReactNode, string?][] }) {
  return (
    <dl className="facts">
      {rows.map(([k, v, title], i) => (
        <div key={i} className="fact" title={title}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

const ICONS = {
  play: <path d="M4.5 2.8v10.4l8.5-5.2z" fill="currentColor" stroke="none" />,
  pause: <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor" stroke="none" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  search: <><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></>,
  sliders: <path d="M2 4h7M12 4h2M2 12h2M7 12h7M10.5 2v4M5.5 10v4" />,
  chart: <><path d="M2 2v12h12" /><circle cx="6" cy="6" r="1" fill="currentColor" /><circle cx="9" cy="9" r="1" fill="currentColor" /><circle cx="12" cy="5" r="1" fill="currentColor" /></>,
  help: <><circle cx="8" cy="8" r="6.2" /><path d="M6.3 6.2a1.8 1.8 0 113 1.4c-.7.5-1.3.9-1.3 1.8M8 11.6v.1" /></>,
  home: <path d="M2.5 7.5L8 3l5.5 4.5M4 6.5V13h8V6.5" />,
  target: <><circle cx="8" cy="8" r="5" /><path d="M8 1v3M8 12v3M1 8h3M12 8h3" /></>,
  chevron: <path d="M4 6l4 4 4-4" />,
  view: <><circle cx="8" cy="8" r="2" /><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" /></>,
} as const;
