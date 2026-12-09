import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { plural } from '../lib/units';
import { Icon } from './controls';

export function About({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const table = useStore((s) => s.table);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  let gaiaShare = 0;
  if (table) { for (let i = 0; i < table.n; i++) gaiaShare += table.gaia[i] > 0.5 ? 1 : 0; gaiaShare /= table.n; }
  return (
    <dialog ref={ref} className="about panel" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby="about-title">
      <div className="about-head">
        <h2 id="about-title">About this map</h2>
        <button type="button" className="btn ghost icon" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>
      {table && <p className="stat">{plural(table.n, 'star')} · {Math.round(gaiaShare * 100)}% with Gaia DR3 distances · {table.source}</p>}
      <h3>How to use it</h3>
      <ul>
        <li>Drag to orbit, scroll or pinch to zoom, right-drag or two-finger drag to pan.</li>
        <li>Click a star for its details. Press Esc to close them.</li>
        <li>Star size shows how bright each star would look from the camera's position. Fly close to a star and it gets brighter.</li>
        <li>The galactic plane is horizontal and the Sun is at the centre. The line points toward the galactic centre.</li>
      </ul>
      <h3>The data</h3>
      <p>Gaia DR3 measured about 1.8 billion sources, far more than a browser can hold. The built-in set is the HYGLike subset of AT-HYG v3.2: 118,658 bright stars with positions from Tycho-2 and Hipparcos. For 98% of them the distance and motion come from Gaia DR3 parallaxes. The rest, mostly the brightest stars that saturate Gaia's detectors, keep their Hipparcos distances.</p>
      <p>Stellar motion uses each star's Gaia proper motion and, for 84% of stars, its measured radial velocity. Stars without one move only across the sky. Motion is a straight line. That holds for a few million years, but real orbits curve around the Galaxy over hundreds of millions.</p>
    </dialog>
  );
}
