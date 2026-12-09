/// <reference lib="webworker" />
import { parseGaiaCsv } from '../data/gaiaCsv';

self.onmessage = async (e: MessageEvent<File>) => {
  try {
    const out = parseGaiaCsv(await e.data.text());
    const bufs = [out.x, out.y, out.z, out.vx, out.vy, out.vz, out.hasrv, out.mag, out.absmag, out.ci].map((a) => a.buffer);
    (self as unknown as Worker).postMessage({ ok: true, data: out }, bufs);
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
