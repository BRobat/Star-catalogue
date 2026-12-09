import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useStore } from './state/store';
import { Engine, setEngine } from './engine/Engine';
import { loadBuiltin } from './data/loadBuiltin';
import { TopBar } from './ui/TopBar';
import { importFile, SidePanel } from './ui/SidePanel';
import { StarInspector } from './ui/StarInspector';
import { Timeline } from './ui/Timeline';
import { HRDiagram } from './ui/HRDiagram';
import { About } from './ui/About';
import { Icon } from './ui/controls';

const phoneQuery = matchMedia('(max-width: 760px)');
const usePhone = () =>
  useSyncExternalStore((cb) => { phoneQuery.addEventListener('change', cb); return () => phoneQuery.removeEventListener('change', cb); }, () => phoneQuery.matches);

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const phone = usePhone();
  const s = useStore();

  useEffect(() => {
    const e = new Engine(canvasRef.current!, labelsRef.current!);
    setEngine(e);
    let live = true;
    loadBuiltin()
      .then((t) => { if (live) { useStore.getState().useTable(t); useStore.getState().set({ builtin: t, loading: null }); } })
      .catch((err) => live && useStore.getState().set({ loading: null, error: `Could not load the star data (${err.message}). Reload the page to try again.` }));
    return () => { live = false; setEngine(null); e.dispose(); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement).closest('input, textarea, [role=dialog]')) return;
      const st = useStore.getState();
      if (st.sheet) st.set({ sheet: null });
      else if (st.selected >= 0) st.select(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!s.notice) return;
    const id = setTimeout(() => useStore.getState().set({ notice: null }), 7000);
    return () => clearTimeout(id);
  }, [s.notice]);

  const sheet = phone ? s.sheet : null;
  return (
    <>
      <canvas ref={canvasRef} className="gl" aria-label="3D map of stars around the Sun. Drag to orbit, scroll or pinch to zoom, click a star for details." />
      <div ref={labelsRef} className="labels" aria-hidden="true" />
      <DropZone />

      <TopBar />
      {phone ? (
        <>
          {!sheet && <StarInspector />}
          <div className="dock" data-occlude="bottom">
            <Timeline />
            {sheet === 'panel' && <SidePanel onClose={() => s.set({ sheet: null })} />}
            {sheet === 'hr' && <HRDiagram onClose={() => s.set({ sheet: null })} />}
            <nav className="dock-bar panel" aria-label="Panels">
              <button type="button" className="btn ghost" aria-pressed={sheet === 'panel'} onClick={() => s.set({ sheet: sheet === 'panel' ? null : 'panel' })}>
                <Icon name="sliders" /> Settings
              </button>
              <button type="button" className="btn ghost" aria-pressed={sheet === 'hr'} onClick={() => s.set({ sheet: sheet === 'hr' ? null : 'hr' })}>
                <Icon name="chart" /> HR diagram
              </button>
            </nav>
          </div>
        </>
      ) : (
        <>
          <SidePanel />
          <div className="right-col">
            <StarInspector />
            <HRDiagram />
          </div>
          <Timeline />
        </>
      )}

      {s.loading && <div className="loading" role="status"><span className="spinner" />{s.loading}</div>}
      {(s.error || s.notice) && (
        <div className={`toast${s.error ? ' error' : ''}`} role={s.error ? 'alert' : 'status'}>
          <span>{s.error || s.notice}</span>
          <button type="button" className="btn ghost icon" aria-label="Dismiss" onClick={() => s.set({ error: null, notice: null })}><Icon name="close" /></button>
        </div>
      )}
      {s.aboutOpen && <About onClose={() => s.set({ aboutOpen: false })} />}
    </>
  );
}

/** Full-window target while a file is dragged over the page. */
function DropZone() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    const enter = (e: DragEvent) => { if (hasFiles(e)) { depth++; setOver(true); } };
    const leave = () => { if (--depth <= 0) { depth = 0; setOver(false); } };
    const overFn = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); depth = 0; setOver(false);
      const f = e.dataTransfer!.files[0];
      if (f) importFile(f);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', overFn);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', overFn);
      window.removeEventListener('drop', drop);
    };
  }, []);
  return over ? <div className="drop">Drop a Gaia CSV to load it</div> : null;
}
