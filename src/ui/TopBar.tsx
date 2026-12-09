import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { engine, type ViewPreset } from '../engine/Engine';
import { Icon, Segmented } from './controls';
import { SearchBox } from './SearchBox';

const VIEWS: [ViewPreset, string][] = [
  ['near', 'Around the Sun'],
  ['all', 'Whole catalogue'],
  ['top', 'From above the galactic plane'],
  ['edge', 'Along the galactic plane'],
];

function ViewMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="btn ghost" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="view" /> <span className="hide-phone">Views</span> <Icon name="chevron" size={12} />
      </button>
      {open && (
        <div className="menu-list" role="menu">
          {VIEWS.map(([k, label]) => (
            <button key={k} type="button" role="menuitem" onClick={() => { engine()?.view(k); setOpen(false); }}>{label}</button>
          ))}
          <button type="button" role="menuitem" onClick={() => { engine()?.flyHome(); setOpen(false); }}>Close to the Sun</button>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const units = useStore((s) => s.units);
  const set = useStore((s) => s.set);
  return (
    <header className="topbar panel" data-occlude="top">
      <div className="brand">Gaia <span>Star Atlas</span></div>
      <SearchBox />
      <div className="topbar-tools">
        <ViewMenu />
        <div className="units" title="Distance unit">
          <Segmented compact value={units} onChange={(u) => set({ units: u })}
            options={[{ value: 'ly', label: 'ly', title: 'Light years' }, { value: 'pc', label: 'pc', title: 'Parsecs (1 pc = 3.26 ly)' }]} />
        </div>
        <button type="button" className="btn ghost icon" aria-label="About this map" onClick={() => set({ aboutOpen: true })}>
          <Icon name="help" />
        </button>
      </div>
    </header>
  );
}
