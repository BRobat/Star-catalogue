import { useEffect, useRef, useState } from 'react';
import { useStore, type HrBox } from '../state/store';
import { starColors } from '../lib/colors';
import { fmtInt } from '../lib/units';
import { Icon } from './controls';

const AX = { x0: -0.45, x1: 2.25, y0: -9, y1: 17, padL: 34, padB: 30, padT: 6, padR: 8 };
const ACCENT = '#d8b46a';
const MUTED = '#8d96ad';
const LINE = 'rgba(160, 176, 214, 0.25)';

/** Hertzsprung–Russell diagram (colour vs absolute magnitude). Drag a box to isolate those stars in 3D. */
export function HRDiagram({ onClose }: { onClose?: () => void }) {
  const open = useStore((s) => s.hrOpen);
  const set = useStore((s) => s.set);
  const box = useStore((s) => s.hrBox);
  const ciLabel = useStore((s) => s.table?.ciLabel ?? 'B−V');
  const phone = !!onClose;
  const expanded = phone || open;
  return (
    <section className={`hr panel${expanded ? '' : ' collapsed'}`} aria-label="HR diagram" data-occlude="bottom">
      <div className="hr-head">
        <button type="button" className="hr-title" aria-expanded={expanded} onClick={() => !phone && set({ hrOpen: !open })}>
          <Icon name="chart" /> Brightness vs colour <span className="muted">(HR diagram)</span>
          {!phone && <Icon name="chevron" size={12} />}
        </button>
        {onClose && <button type="button" className="btn ghost icon" aria-label="Close HR diagram" onClick={onClose}><Icon name="close" /></button>}
      </div>
      {expanded && (
        <>
          <HRCanvas />
          <div className="hr-foot">
            {box ? (
              <>
                <span className="stat">{ciLabel} {box[0].toFixed(2)} to {box[1].toFixed(2)}, abs. mag {box[2].toFixed(1)} to {box[3].toFixed(1)}</span>
                <button type="button" className="btn ghost small" onClick={() => set({ hrBox: null })}>Clear selection</button>
              </>
            ) : <span className="muted">Drag across the diagram to show only those stars in 3D</span>}
          </div>
        </>
      )}
    </section>
  );
}

function HRCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const img = useRef<ImageData | null>(null);
  const size = useRef({ w: 0, h: 0, pr: 1 });
  const drag = useRef<{ start: [number, number]; box: HrBox | null } | null>(null);
  const [count, setCount] = useState('');
  const table = useStore((s) => s.table);
  const colorMode = useStore((s) => s.colorMode);
  const distLimit = useStore((s) => s.distLimit);
  const box = useStore((s) => s.hrBox);
  const selected = useStore((s) => s.selected);
  // time moves the distance cut; refresh at most a few times a second while playing
  const time = useThrottled(useStore((s) => s.time), 250);
  const [tick, setTick] = useState(0);

  const hx = (ci: number) => AX.padL + ((ci - AX.x0) / (AX.x1 - AX.x0)) * (size.current.w - AX.padL - AX.padR);
  const hy = (M: number) => AX.padT + ((M - AX.y0) / (AX.y1 - AX.y0)) * (size.current.h - AX.padT - AX.padB);
  const hxi = (px: number) => AX.x0 + ((px - AX.padL) / (size.current.w - AX.padL - AX.padR)) * (AX.x1 - AX.x0);
  const hyi = (py: number) => AX.y0 + ((py - AX.padT) / (size.current.h - AX.padT - AX.padB)) * (AX.y1 - AX.y0);

  // canvas size follows its CSS box
  useEffect(() => {
    const c = ref.current!;
    const ro = new ResizeObserver(() => {
      const r = c.getBoundingClientRect(), pr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(r.width * pr); c.height = Math.round(r.height * pr);
      size.current = { w: r.width, h: r.height, pr };
      setTick((k) => k + 1);
    });
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  // density image: average colour per pixel, opacity by log count
  useEffect(() => {
    const c = ref.current!;
    if (!table || !size.current.w) return;
    const W = c.width, H = c.height, pr = size.current.pr;
    const cnt = new Float32Array(W * H), r = new Float32Array(W * H), g = new Float32Array(W * H), b = new Float32Array(W * H);
    const col = starColors(table, colorMode);
    const L2 = isFinite(distLimit) ? distLimit * distLimit : Infinity;
    let shown = 0;
    for (let i = 0; i < table.n; i++) {
      if (L2 !== Infinity) {
        const x = table.x[i] + table.vx[i] * time, y = table.y[i] + table.vy[i] * time, z = table.z[i] + table.vz[i] * time;
        if (x * x + y * y + z * z > L2) continue;
      }
      shown++;
      const px = Math.round(hx(table.ci[i]) * pr), py = Math.round(hy(table.absmag[i]) * pr);
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const k = py * W + px;
      cnt[k]++; r[k] += col[i * 3]; g[k] += col[i * 3 + 1]; b[k] += col[i * 3 + 2];
    }
    const im = new ImageData(W, H), d = im.data;
    for (let k = 0; k < W * H; k++) {
      const n = cnt[k];
      if (!n) continue;
      d[k * 4] = (r[k] / n) * 255; d[k * 4 + 1] = (g[k] / n) * 255; d[k * 4 + 2] = (b[k] / n) * 255;
      d[k * 4 + 3] = Math.min(1, 0.35 + Math.log2(1 + n) * 0.22) * 255;
    }
    img.current = im;
    setCount(`${fmtInt.format(shown)} stars`);
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, colorMode, distLimit, time, tick]);

  useEffect(() => { draw(); });

  function draw() {
    const c = ref.current;
    if (!c || !img.current || !table) return;
    const ctx = c.getContext('2d')!;
    const { w, h, pr } = size.current;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.putImageData(img.current, 0, 0);
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.strokeStyle = LINE; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(AX.padL, AX.padT); ctx.lineTo(AX.padL, h - AX.padB); ctx.lineTo(w - AX.padR, h - AX.padB); ctx.stroke();
    ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (const M of [-5, 0, 5, 10, 15]) ctx.fillText(String(M), AX.padL - 5, hy(M));
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const v of [0, 0.5, 1, 1.5, 2]) ctx.fillText(String(v), hx(v), h - AX.padB + 4);
    ctx.font = '10.5px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(`Colour (${table.ciLabel})  →  redder, cooler`, (AX.padL + w - AX.padR) / 2, h - AX.padB + 16);
    ctx.save();
    ctx.translate(10, (AX.padT + h - AX.padB) / 2); ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'middle';
    ctx.fillText('Absolute mag  →  brighter', 0, 0);
    ctx.restore();
    if (!table.isGaiaUpload) {
      ctx.font = 'italic 10px "IBM Plex Sans", system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.globalAlpha = 0.85;
      ctx.fillText('giants', hx(1.15), hy(-1.6));
      ctx.fillText('white dwarfs', hx(-0.35), hy(13.2));
      ctx.fillText('main sequence', hx(0.95), hy(9.0));
      ctx.globalAlpha = 1;
    }
    const b = drag.current?.box ?? box;
    if (b) {
      const x0 = hx(b[0]), x1 = hx(b[1]), y0 = hy(b[2]), y1 = hy(b[3]);
      ctx.strokeStyle = ACCENT; ctx.fillStyle = 'rgba(216,180,106,0.08)'; ctx.lineWidth = 1.2;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    if (selected >= 0 && selected < table.n) {
      ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hx(table.ci[selected]), hy(table.absmag[selected]), 5, 0, Math.PI * 2); ctx.stroke();
    }
  }

  const local = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <div className="hr-canvas-wrap">
      <canvas ref={ref} className="hr-canvas" role="img" aria-label={`HR diagram of ${count}`}
        onPointerDown={(e) => { drag.current = { start: local(e), box: null }; ref.current!.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const p = local(e);
          const xs = [hxi(d.start[0]), hxi(p[0])].sort((a, b) => a - b), ys = [hyi(d.start[1]), hyi(p[1])].sort((a, b) => a - b);
          d.box = [xs[0], xs[1], ys[0], ys[1]];
          draw();
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (d?.box && hx(d.box[1]) - hx(d.box[0]) > 4 && hy(d.box[3]) - hy(d.box[2]) > 4) useStore.getState().set({ hrBox: d.box });
          else draw();
        }}
      />
      <span className="hr-count">{count}</span>
    </div>
  );
}

function useThrottled<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, last.current + ms - performance.now());
    const id = setTimeout(() => { last.current = performance.now(); setV(value); }, wait);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}
