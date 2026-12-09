import { useStore } from '../state/store';
import { sliderToTime, SLIDER_MAX, timeToSlider, TIME_RANGE_MYR } from '../lib/sliders';
import { formatEpoch, formatSpan } from '../lib/units';
import { Icon, Segmented } from './controls';

const SPEEDS = [
  { value: 0.001, label: '1,000 yr/s' },
  { value: 0.01, label: '10,000 yr/s' },
  { value: 0.1, label: '100,000 yr/s' },
];

/** Playback bar for stellar motion. Only shown while motion is on. */
export function Timeline() {
  const s = useStore();
  if (!s.motion) return null;
  const toggle = () => {
    if (!s.playing && Math.abs(s.time) >= TIME_RANGE_MYR) s.setTime(s.time > 0 ? -TIME_RANGE_MYR : 0);
    s.set({ playing: !s.playing });
  };
  return (
    <section className="timeline panel" aria-label="Stellar motion timeline" data-occlude="bottom">
      <div className="tl-top">
        <button type="button" className="play" aria-label={s.playing ? 'Pause' : 'Play'} onClick={toggle}>
          <Icon name={s.playing ? 'pause' : 'play'} size={14} />
        </button>
        <div className="tl-read">
          <div className="tl-time">{formatSpan(s.time)}</div>
          <div className="tl-sub">{formatEpoch(s.time)} · {s.frame === 'lsr' ? 'galaxy frame' : 'Sun fixed'}</div>
        </div>
        <div className="tl-speed">
          <Segmented compact value={s.speed} onChange={(v) => s.set({ speed: v })} options={SPEEDS} />
        </div>
        <button type="button" className="btn" disabled={s.time === 0} onClick={() => { s.set({ playing: false }); s.setTime(0); }}>Today</button>
        <button type="button" className="btn ghost icon" aria-label="Turn off stellar motion" title="Turn off stellar motion" onClick={() => s.setMotion(false)}>
          <Icon name="close" />
        </button>
      </div>
      <input type="range" className="tl-range" min={-SLIDER_MAX} max={SLIDER_MAX} value={timeToSlider(s.time)}
        aria-label="Time from today" aria-valuetext={formatSpan(s.time)}
        onChange={(e) => { s.set({ playing: false }); s.setTime(sliderToTime(+e.target.value)); }} />
      <div className="tl-scale" aria-hidden="true">
        <span>−5 Myr</span><span>−1.25</span><span>Today</span><span>+1.25</span><span>+5 Myr</span>
      </div>
    </section>
  );
}
