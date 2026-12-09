import { useId, useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { engine } from '../engine/Engine';
import { Icon } from './controls';

/** Star search with live suggestions (combobox pattern: arrows to move, Enter to pick, Esc to close). */
export function SearchBox() {
  const names = useStore((s) => s.names);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [miss, setMiss] = useState(false);
  const id = useId();
  const hits = useMemo(() => (names && q.trim() ? names.search(q, 8) : []), [names, q]);

  const go = (i: number) => {
    const s = useStore.getState();
    if (!s.table || i < 0) return;
    // a star beyond the distance limit would be invisible: lift the limit
    if (isFinite(s.distLimit) && s.table.dist[i] > s.distLimit) s.set({ distLimit: Infinity });
    s.select(i);
    engine()?.flyToStar(i);
    setOpen(false);
    setQ('');
    (document.activeElement as HTMLElement | null)?.blur();
  };

  return (
    <div className="search" role="search">
      <Icon name="search" />
      <input
        type="search"
        role="combobox"
        aria-expanded={open && hits.length > 0}
        aria-controls={id}
        aria-activedescendant={open && hits[active] ? `${id}-${active}` : undefined}
        aria-autocomplete="list"
        aria-label="Find a star"
        placeholder="Find a star: Vega, Sirius, HIP 32349…"
        autoComplete="off"
        spellCheck={false}
        value={q}
        aria-invalid={miss}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); setMiss(false); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === 'Escape') setOpen(false);
          else if (e.key === 'Enter') {
            const h = hits[active];
            if (h) go(h.i);
            else if (q.trim()) setMiss(true);
          }
        }}
      />
      {miss && <div className="search-miss" role="status">No star by that name in this catalogue</div>}
      {open && hits.length > 0 && (
        <ul className="search-list" id={id} role="listbox">
          {hits.map((h, k) => (
            <li key={h.i + h.label} id={`${id}-${k}`} role="option" aria-selected={k === active}
              onMouseDown={(e) => { e.preventDefault(); go(h.i); }} onMouseEnter={() => setActive(k)}>
              <span>{h.label}</span>
              {h.hint && <span className="muted">{h.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
