import type { ParsedGaia } from './gaiaCsv';
import { finalizeTable, type StarTable } from './types';

/** Parses a Gaia Archive CSV off the main thread and returns it as a star table. */
export function loadGaiaCsv(file: File): Promise<{ table: StarTable; skipped: number; noColour: number }> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('../workers/csv.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ ok: true; data: ParsedGaia } | { ok: false; error: string }>) => {
      w.terminate();
      if (!e.data.ok) return reject(new Error(e.data.error));
      const d = e.data.data;
      const table = finalizeTable({
        ...d,
        gaia: new Float32Array(d.n).fill(1),
        hip: null, spect: null, spectList: null, names: {},
        ciLabel: 'BP−RP', isGaiaUpload: true, source: `Your file: ${file.name}`,
      });
      resolve({ table, skipped: d.skipped, noColour: d.noColour });
    };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message || 'Could not read the file')); };
    w.postMessage(file);
  });
}
