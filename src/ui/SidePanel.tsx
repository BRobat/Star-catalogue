import { useRef, useState } from 'react';
import { useStore, type Panel } from '../state/store';
import { engine } from '../engine/Engine';
import { DIST_RAMP, SOURCE_COLORS } from '../lib/astro';
import { tempGradientCss } from '../lib/colors';
import { laneGraphJson } from '../lib/laneExport';
import { distLimitToSlider, sliderToDistLimit, SLIDER_MAX } from '../lib/sliders';
import { formatDistance, formatDistanceAlt, fmtInt, plural, toUnit, fromUnit } from '../lib/units';
import { ADQL } from '../data/gaiaCsv';
import { loadGaiaCsv } from '../data/loadCsv';
import { Icon, Segmented, Slider, Switch } from './controls';

const TABS: [Panel, string][] = [['view', 'View'], ['time', 'Time'], ['advanced', 'Advanced']];

export function SidePanel({ onClose }: { onClose?: () => void }) {
  const panel = useStore((s) => s.panel) ?? 'view';
  const set = useStore((s) => s.set);
  return (
    <aside className="side panel" aria-label="Map settings">
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={panel === k} aria-controls={`tabpanel-${k}`}
            onClick={() => set({ panel: k })}>{label}</button>
        ))}
        {onClose && <button type="button" className="btn ghost icon sheet-close" aria-label="Close settings" onClick={onClose}><Icon name="close" /></button>}
      </div>
      <div className="tab-body" role="tabpanel" id={`tabpanel-${panel}`} aria-labelledby={`tab-${panel}`}>
        {panel === 'view' && <ViewTab />}
        {panel === 'time' && <TimeTab />}
        {panel === 'advanced' && <AdvancedTab />}
      </div>
    </aside>
  );
}

function Legend() {
  const mode = useStore((s) => s.colorMode);
  const upload = useStore((s) => s.table?.isGaiaUpload);
  const units = useStore((s) => s.units);
  if (mode === 'src') {
    return (
      <div className="legend">
        <span><i style={{ background: SOURCE_COLORS.gaia }} />Gaia DR3 parallax</span>
        {!upload && <span><i style={{ background: SOURCE_COLORS.other }} />Hipparcos or other</span>}
      </div>
    );
  }
  const temp = mode === 'temp';
  return (
    <div className="ramp-legend">
      <div className="ramp" style={{ background: temp ? tempGradientCss() : `linear-gradient(90deg, ${DIST_RAMP.join(', ')})` }} />
      <div className="ramp-ticks">
        {temp ? <><span>Hot · 20,000 K</span><span>Sun</span><span>Cool · 3,000 K</span></> : [1, 10, 100, 1000].map((pc) => <span key={pc}>{formatDistance(pc, units)}</span>)}
      </div>
    </div>
  );
}

function ViewTab() {
  const s = useStore();
  const maxPc = s.table?.maxDist ?? 5000;
  const shown = useShownCount();
  return (
    <div className="stack">
      <Segmented label="Colour stars by" value={s.colorMode === 'src' ? null : s.colorMode} onChange={(v) => s.set({ colorMode: v })}
        options={[{ value: 'temp', label: 'Temperature' }, { value: 'dist', label: 'Distance' }]} />
      {s.colorMode === 'src' && <p className="note">Showing distance source (set in Advanced).</p>}
      <Legend />
      <Slider label="Brightness" value={s.brightness} min={0} max={100} onChange={(v) => s.set({ brightness: v })}
        display={`${s.brightness}%`} title="Fainter stars appear as the brightness goes up" />
      <Slider label="Show stars within" value={distLimitToSlider(s.distLimit, maxPc)} min={0} max={SLIDER_MAX}
        onChange={(v) => s.set({ distLimit: sliderToDistLimit(v, maxPc) })}
        display={isFinite(s.distLimit) ? formatDistance(s.distLimit, s.units) : 'Everything'}
        title={isFinite(s.distLimit) ? formatDistanceAlt(s.distLimit, s.units) : undefined} />
      <p className="note">{shown}</p>
      <div className="switches">
        <Switch label="Faint stars" hint="Keep distant and dim stars visible" checked={s.showFaint} onChange={(v) => s.set({ showFaint: v })} />
        <Switch label="Star names" checked={s.starNames} onChange={(v) => s.set({ starNames: v })} />
        <Switch label="Distance rings" checked={s.rings} onChange={(v) => s.set({ rings: v })} />
        <Switch label="Auto-rotate" checked={s.autoRotate} onChange={(v) => s.set({ autoRotate: v })} />
      </div>
    </div>
  );
}

/** "2,431 of 118,658 stars shown" for the current limit and time. */
function useShownCount() {
  const table = useStore((s) => s.table);
  const limit = useStore((s) => s.distLimit);
  const time = useStore((s) => s.time);
  const memo = useRef<{ k: string; v: string }>({ k: '', v: '' });
  if (!table) return '';
  const k = `${table.source}|${limit}|${time}`;
  if (memo.current.k !== k) {
    let n = table.n;
    if (isFinite(limit)) {
      n = 0;
      const L2 = limit * limit;
      for (let i = 0; i < table.n; i++) {
        const x = table.x[i] + table.vx[i] * time, y = table.y[i] + table.vy[i] * time, z = table.z[i] + table.vz[i] * time;
        if (x * x + y * y + z * z <= L2) n++;
      }
    }
    memo.current = { k, v: `${fmtInt.format(n)} of ${plural(table.n, 'star')} shown` };
  }
  return memo.current.v;
}

function TimeTab() {
  const s = useStore();
  const upload = s.table?.isGaiaUpload;
  return (
    <div className="stack">
      <Switch label="Stellar motion" hint="Move every star along its measured velocity, up to 5 million years either way"
        checked={s.motion} onChange={(v) => s.setMotion(v)} />
      {s.motion ? (
        <>
          <Segmented label="Reference frame" value={s.frame} onChange={(v) => s.set({ frame: v })}
            options={[
              { value: 'sun', label: 'Sun fixed', title: 'Velocities as seen from the Sun; the Sun stays put' },
              { value: 'lsr', label: 'Galaxy frame', title: 'Local standard of rest: the Sun drifts too' },
            ]} />
          <Switch label="Motion trails" checked={s.trails} onChange={(v) => s.set({ trails: v })} />
          <p className="note">Use the timeline at the bottom of the map to play, pause and scrub.</p>
        </>
      ) : (
        <p className="note">Turn on to see how the neighbourhood changes over time. Stars without a measured radial velocity move only across the sky.</p>
      )}
      {!upload && (
        <div className="preset">
          <div className="preset-title">Gliese 710 flyby</div>
          <p className="note">A red dwarf that will pass about 0.05 pc (10,000 AU) from the Sun in roughly 1.29 million years, through the Oort cloud.</p>
          <button type="button" className="btn primary" onClick={() => engine()?.gliese710()}>Watch the flyby</button>
        </div>
      )}
    </div>
  );
}

function AdvancedTab() {
  const s = useStore();
  const u = s.units;
  const [copyMsg, setCopyMsg] = useState('');
  const [fallback, setFallback] = useState('');
  const exportGraph = async () => {
    const g = engine()?.laneGraph;
    if (!g || !s.table) return;
    const txt = laneGraphJson(s.table, g);
    try {
      await navigator.clipboard.writeText(txt);
      setCopyMsg(`Copied ${fmtInt.format(Math.round(txt.length / 1024))} KB of JSON`);
      setFallback('');
    } catch {
      setFallback(txt);
      setCopyMsg('Clipboard blocked: select the text below and copy it');
    }
    setTimeout(() => setCopyMsg(''), 3000);
  };
  const download = () => {
    const g = engine()?.laneGraph;
    if (!g || !s.table) return;
    const blob = new Blob([laneGraphJson(s.table, g)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `star-lanes-${Math.round(g.params.radius)}pc.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // slider ranges in the display unit
  const rMin = u === 'ly' ? 15 : 5, rMax = u === 'ly' ? 200 : 60, rStep = u === 'ly' ? 1 : 0.5;
  const jMin = u === 'ly' ? 2 : 0.5, jMax = u === 'ly' ? 26 : 8, jStep = u === 'ly' ? 0.5 : 0.1;
  const ls = s.laneStats;
  return (
    <div className="stack">
      <section className="sub-section">
        <Switch label="Star lanes" hint="Link each star to its nearest neighbours and find routes between stars"
          checked={s.lanesOn} onChange={(v) => s.set({ lanesOn: v })} />
        {s.lanesOn && (
          <div className="stack">
            <Slider label="Region around the Sun" min={rMin} max={rMax} step={rStep}
              value={Math.min(rMax, Math.max(rMin, +toUnit(s.laneRadiusPc, u).toFixed(1)))}
              onChange={(v) => s.set({ laneRadiusPc: fromUnit(v, u) })}
              display={formatDistance(s.laneRadiusPc, u)} title={formatDistanceAlt(s.laneRadiusPc, u)} />
            <Slider label="Longest jump" min={jMin} max={jMax} step={jStep}
              value={Math.min(jMax, Math.max(jMin, +toUnit(s.laneJumpPc, u).toFixed(1)))}
              onChange={(v) => s.set({ laneJumpPc: fromUnit(v, u) })}
              display={formatDistance(s.laneJumpPc, u)} title={formatDistanceAlt(s.laneJumpPc, u)} />
            <Segmented label="Links per star" value={s.laneLinks} onChange={(v) => s.set({ laneLinks: v })}
              options={[2, 3, 4, 6].map((k) => ({ value: k, label: String(k) }))} />
            <p className="note stat">
              {ls ? <>{plural(ls.stars, 'star')} · {plural(ls.lanes, 'lane')} · {plural(ls.clusters, 'cluster')}, the largest holds {Math.round(ls.largestShare * 100)}%</> : 'Building…'}
            </p>
            <p className="note">Select a star, then use <b>Route from start</b> in its panel. Faint red dwarfs are missing beyond about {formatDistance(20, u)}, so lanes out there are longer than real ones would be.</p>
            <div className="row">
              <button type="button" className="btn" onClick={exportGraph} disabled={!ls}>Copy graph as JSON</button>
              <button type="button" className="btn" onClick={download} disabled={!ls}>Download</button>
            </div>
            {copyMsg && <p className="note" role="status">{copyMsg}</p>}
            {fallback && <textarea className="code" readOnly value={fallback} aria-label="Lane graph JSON" onFocus={(e) => e.target.select()} />}
          </div>
        )}
      </section>
      {!s.table?.isGaiaUpload && (
        <section className="sub-section">
          <Switch label="Colour by distance source" hint="Blue: Gaia DR3 parallax. Orange: Hipparcos or other, mostly stars too bright for Gaia."
            checked={s.colorMode === 'src'} onChange={(v) => s.set({ colorMode: v ? 'src' : 'temp' })} />
        </section>
      )}
      <ImportSection />
    </div>
  );
}

function ImportSection() {
  const s = useStore();
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <section className="sub-section">
      <div className="sub-title">Load your own Gaia data</div>
      <p className="note">
        Run this query in the <a href="https://gea.esac.esa.int/archive/" target="_blank" rel="noopener noreferrer">Gaia Archive</a> (Search → Advanced (ADQL)),
        download the result as CSV, then choose the file or drop it on the map. Required columns: ra, dec, parallax, phot_g_mean_mag.
        bp_rp adds colour; pmra, pmdec and radial_velocity add motion.
      </p>
      <pre className="code">{ADQL}</pre>
      <div className="row">
        <button type="button" className="btn" onClick={async () => {
          try { await navigator.clipboard.writeText(ADQL); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the text stays selectable */ }
        }}>{copied ? 'Copied' : 'Copy query'}</button>
        <button type="button" className="btn primary" onClick={() => fileRef.current?.click()}>Choose CSV…</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }} />
        {s.table?.isGaiaUpload && s.builtin && (
          <button type="button" className="btn" onClick={() => { s.useTable(s.builtin!); engine()?.view('near'); }}>Back to built-in stars</button>
        )}
      </div>
    </section>
  );
}

export async function importFile(file: File) {
  const s = useStore.getState();
  s.set({ loading: `Reading ${file.name}…`, error: null });
  try {
    const { table, skipped, noColour } = await loadGaiaCsv(file);
    s.useTable(table);
    const parts = [`Loaded ${plural(table.n, 'star')} from ${file.name}`];
    if (skipped) parts.push(`${plural(skipped, 'row')} skipped (no positive parallax)`);
    if (noColour) parts.push(`${plural(noColour, 'star')} without BP−RP drawn in a Sun-like colour`);
    s.set({ loading: null, distLimit: Infinity, notice: parts.join('. ') + '.' });
  } catch (err) {
    s.set({ loading: null, notice: null, error: err instanceof Error ? err.message : String(err) });
  }
}

