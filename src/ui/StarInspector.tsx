import { useState } from 'react';
import { useStore } from '../state/store';
import { engine } from '../engine/Engine';
import { starName } from '../data/names';
import { apparentMag, galacticLB, KMS_PCMYR, luminosity, SUN_ABS_G, SUN_ABS_V } from '../lib/astro';
import { tempOf } from '../lib/colors';
import { neighbourPcToSlider, sliderToNeighbourPc, SLIDER_MAX } from '../lib/sliders';
import { formatDistance, formatDistanceAlt, formatLuminosity, formatTemp, plural } from '../lib/units';
import { Facts, Icon, Slider, Switch } from './controls';

export function StarInspector() {
  const s = useStore();
  const [more, setMore] = useState(false);
  const t = s.table, i = s.selected;
  if (!t || i < 0 || i >= t.n) return null;
  const u = s.units, T = s.time;
  const D = (pc: number) => <span title={formatDistanceAlt(pc, u)}>{formatDistance(pc, u)}</span>;
  const { name, aliases } = starName(t, i);
  const spect = t.spectList && t.spect ? t.spectList[t.spect[i]] : '';
  const px = t.x[i] + t.vx[i] * T, py = t.y[i] + t.vy[i] * T, pz = t.z[i] + t.vz[i] * T;
  const dNow = Math.hypot(px, py, pz);
  const isSun = !t.isGaiaUpload && i === 0;
  const band = t.isGaiaUpload ? 'G' : 'V';
  const magNow = T && dNow > 0 ? apparentMag(t.absmag[i], dNow) : t.mag[i];
  const lum = luminosity(t.absmag[i], t.isGaiaUpload ? SUN_ABS_G : SUN_ABS_V);
  const speed = Math.hypot(t.vx[i], t.vy[i], t.vz[i]) / KMS_PCMYR;
  const rv = (t.x[i] * t.vx[i] + t.y[i] * t.vy[i] + t.z[i] * t.vz[i]) / Math.max(t.dist[i], 1e-9) / KMS_PCMYR;
  const lb = galacticLB(px, py, pz);
  const sign = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);

  const key: [React.ReactNode, React.ReactNode, string?][] = [
    ['Distance from the Sun', isSun ? '—' : D(dNow)],
  ];
  if (T && !isSun) key.push(['Distance today', D(t.dist[i])]);
  key.push(
    ['Brightness from Earth', isSun ? '−26.7' : magNow.toFixed(2), `Apparent ${band} magnitude: lower numbers are brighter. The faintest stars you can see by eye are about 6.`],
    ['Temperature', `≈ ${formatTemp(tempOf(t, i))}`, `Estimated from the ${t.ciLabel} colour index`],
    ['Luminosity', formatLuminosity(lum)],
  );

  const ni = s.neighbourInfo;
  const lanes = s.lanesOn ? engine() : null;
  const inRegion = !!lanes?.inLaneRegion(i);
  const route = s.route && s.route.target === i ? s.route : null;

  return (
    <section className={`inspector panel${more ? ' more' : ''}`} aria-label={`Star: ${name}`} aria-live="polite" data-occlude="top">
      <header className="insp-head">
        <div>
          <h2>{name}</h2>
          <div className="aliases">
            {spect && <span className="chip-static" title="Spectral type">{spect}</span>}
            {aliases && <span>{aliases}</span>}
            {!aliases && !spect && <span>{t.isGaiaUpload ? 'From your Gaia file' : 'Catalogue star'}</span>}
          </div>
        </div>
        <button type="button" className="btn ghost icon" aria-label="Close star details" onClick={() => s.select(-1)}><Icon name="close" /></button>
      </header>

      <Facts rows={key} />

      <div className="row actions">
        <button type="button" className="btn primary" onClick={() => engine()?.flyToStar(i)}><Icon name="target" /> Fly to</button>
        <button type="button" className="btn" onClick={() => engine()?.flyHome()}><Icon name="home" /> Back to the Sun</button>
      </div>
      <Switch label="Keep centred" hint="The camera follows this star as it moves" checked={s.keepCentred} onChange={(v) => s.set({ keepCentred: v })} />

      <button type="button" className="btn ghost more-toggle" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? 'Fewer details' : 'More details'} <Icon name="chevron" size={12} />
      </button>

      <div className="insp-more">
        <div className="insp-section">
          <Switch label="Neighbours" hint="Highlight and label the stars around this one"
            checked={s.neighboursOn} onChange={(v) => s.set({ neighboursOn: v })} />
          {s.neighboursOn && (
            <>
              <Slider label="Within" value={neighbourPcToSlider(s.neighbourPc)} min={0} max={SLIDER_MAX}
                onChange={(v) => s.set({ neighbourPc: sliderToNeighbourPc(v) })}
                display={formatDistance(s.neighbourPc, u)} title={formatDistanceAlt(s.neighbourPc, u)} />
              {ni && (
                <p className="note">
                  {plural(ni.count, 'star')} within {formatDistance(s.neighbourPc, u)}
                  {ni.nearest >= 0 && <>. Nearest: <button type="button" className="link" onClick={() => s.select(ni.nearest)}>{starName(t, ni.nearest).name}</button>, {formatDistance(ni.nearestPc, u)} away</>}
                </p>
              )}
            </>
          )}
        </div>

        {speed > 0 && (
          <div className="insp-section">
            <div className="sub-title">Motion relative to the Sun</div>
            <Facts rows={[
              ['Speed', `${speed.toFixed(1)} km/s`],
              ['Radial velocity', t.hasrv[i] > 0.5 ? `${sign(rv)} km/s` : 'Not measured', 'Positive: moving away from the Sun'],
            ]} />
          </div>
        )}

        {s.lanesOn && (
          <div className="insp-section">
            <div className="sub-title">Star lanes</div>
            {!inRegion ? <p className="note">Outside the lane region. Make it larger in Advanced.</p> : (
              <>
                <p className="note">
                  {plural(lanes!.laneLinks(i), 'lane')} from here.{' '}
                  {s.routeOrigin === i ? 'This is the route start.' : <>Route start: <b>{starName(t, s.routeOrigin).name}</b>.</>}
                </p>
                <div className="row">
                  <button type="button" className="btn" disabled={s.routeOrigin === i} onClick={() => engine()?.routeTo(i)}>Route from start</button>
                  <button type="button" className="btn" disabled={s.routeOrigin === i} onClick={() => s.set({ routeOrigin: i })}>Make route start</button>
                  {s.route && <button type="button" className="btn ghost" onClick={() => s.set({ route: null })}>Clear route</button>}
                </div>
                {route && (
                  <p className="note stat" role="status">
                    {route.ok ? <>{plural(route.hops, 'jump')}, {formatDistance(route.lengthPc, u)} in total</> : 'No lane path connects these stars. Try a longer jump or more links.'}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <details className="insp-section">
          <summary>Catalogue details</summary>
          <Facts rows={[
            ['Absolute magnitude', t.absmag[i].toFixed(2), 'How bright the star would look from 10 pc'],
            [`Colour index (${t.ciLabel})`, t.ci[i].toFixed(3)],
            ['Galactic longitude, latitude', lb ? `${lb.l.toFixed(2)}°, ${lb.b >= 0 ? '+' : '−'}${Math.abs(lb.b).toFixed(2)}°` : '—'],
            ['Distance source', t.gaia[i] > 0.5 ? 'Gaia DR3 parallax' : 'Hipparcos or other'],
            ...(t.hip && t.hip[i] > 0 ? [['Hipparcos number', String(t.hip[i])] as [string, string]] : []),
            ...(t.sid ? [['Gaia DR3 source', t.sid[i]] as [string, string]] : []),
          ]} />
        </details>
      </div>
    </section>
  );
}
