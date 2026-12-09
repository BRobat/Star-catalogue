/// <reference lib="webworker" />
import { buildLaneGraph, type LaneParams, type Positions } from '../lib/lanes';

export type LaneWorkerIn =
  | { type: 'init'; pos: Positions; generation: number }
  | { type: 'build'; params: LaneParams; id: number; generation: number };

let pos: Positions | null = null;
let gen = -1;

self.onmessage = (e: MessageEvent<LaneWorkerIn>) => {
  const m = e.data;
  if (m.type === 'init') { pos = m.pos; gen = m.generation; return; }
  if (!pos || m.generation !== gen) return;
  const g = buildLaneGraph(pos, m.params);
  (self as unknown as Worker).postMessage({ id: m.id, generation: gen, graph: g }, [g.nodes.buffer, g.ea.buffer, g.eb.buffer, g.ew.buffer, g.comp.buffer]);
};
