import type { StarTable } from './types';

export interface StarName {
  /** Main display name. */
  name: string;
  /** Other designations, joined with " · ". */
  aliases: string;
}

export function starName(t: StarTable, i: number): StarName {
  const nm = t.names[i];
  const hip = t.hip && t.hip[i] > 0 ? `HIP ${t.hip[i]}` : '';
  let name: string;
  let alt = '';
  if (nm && nm[0]) { name = nm[0]; alt = nm[1]; }
  else if (nm && nm[1]) name = nm[1];
  else if (hip) name = hip;
  else if (t.sid && t.sid[i]) name = `Gaia DR3 ${t.sid[i]}`;
  else name = i === 0 && !t.isGaiaUpload ? 'Sun' : `Star ${i}`;
  if (name === 'Sol') name = 'Sun';
  const aliases = [alt, hip && hip !== name ? hip : ''].filter(Boolean).join(' · ');
  return { name, aliases };
}

export interface SearchHit {
  i: number;
  label: string;
  /** Secondary text, e.g. the other designation. */
  hint: string;
}

interface Entry { key: string; i: number; label: string; hint: string; rank: number }

/**
 * Name lookup for the search box. Proper names rank above catalogue names; prefix matches rank
 * above word matches. "HIP 1234" and Gaia source ids are looked up directly.
 */
export class NameIndex {
  private entries: Entry[] = [];
  private hipOf = new Map<number, number>();
  private sidOf = new Map<string, number>();

  constructor(private table: StarTable) {
    for (const k in table.names) {
      const i = +k;
      const [proper, cat] = table.names[i];
      const shownProper = proper === 'Sol' ? 'Sun' : proper;
      if (shownProper) this.entries.push({ key: shownProper.toLowerCase(), i, label: shownProper, hint: cat, rank: 0 });
      if (cat) this.entries.push({ key: cat.toLowerCase(), i, label: cat, hint: shownProper, rank: 1 });
    }
    if (proper0(table)) this.entries.push({ key: 'sol', i: 0, label: 'Sun', hint: 'Sol', rank: 0 });
    this.entries.sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key));
    if (table.hip) for (let i = 0; i < table.n; i++) if (table.hip[i] > 0) this.hipOf.set(table.hip[i], i);
    if (table.sid) table.sid.forEach((s, i) => s && this.sidOf.set(s, i));
  }

  /** Exact or best match for a typed query, or -1. */
  find(q: string): number {
    const hits = this.search(q, 1);
    return hits.length ? hits[0].i : -1;
  }

  /** Lookup by exact catalogue name, used by presets. */
  byName(name: string): number {
    const k = name.toLowerCase();
    const e = this.entries.find((x) => x.key === k);
    return e ? e.i : -1;
  }

  search(raw: string, limit = 8): SearchHit[] {
    const q = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q) return [];
    const hip = q.match(/^hip ?(\d+)$/);
    if (hip) {
      const i = this.hipOf.get(+hip[1]);
      return i === undefined ? [] : [{ i, label: `HIP ${hip[1]}`, hint: starName(this.table, i).name }];
    }
    const sid = q.replace(/^gaia (dr3 )?/, '');
    if (/^\d{6,}$/.test(sid) && this.sidOf.has(sid)) {
      const i = this.sidOf.get(sid)!;
      return [{ i, label: `Gaia DR3 ${sid}`, hint: '' }];
    }
    const scored: [number, Entry][] = [];
    for (const e of this.entries) {
      let s: number;
      if (e.key === q) s = 0;
      else if (e.key.startsWith(q)) s = 1;
      else if (e.key.includes(' ' + q)) s = 2;
      else if (q.length >= 3 && e.key.includes(q)) s = 3;
      else continue;
      scored.push([s * 2 + e.rank, e]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1].key.length - b[1].key.length);
    const seen = new Set<number>();
    const out: SearchHit[] = [];
    for (const [, e] of scored) {
      if (seen.has(e.i)) continue;
      seen.add(e.i);
      out.push({ i: e.i, label: e.label, hint: e.hint });
      if (out.length >= limit) break;
    }
    return out;
  }

  /** Indices of stars with a proper name (candidates for map labels). */
  get proper(): number[] {
    const out: number[] = [];
    for (const k in this.table.names) if (this.table.names[+k][0]) out.push(+k);
    return out;
  }
}

const proper0 = (t: StarTable) => !t.isGaiaUpload && t.names[0]?.[0] === 'Sol';
