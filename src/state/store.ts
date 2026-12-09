import { create } from 'zustand';
import type { StarTable } from '../data/types';
import { NameIndex } from '../data/names';
import type { ColorMode } from '../lib/colors';
import type { DistanceUnit } from '../lib/units';
import { PC_LY } from '../lib/astro';

export type Panel = 'view' | 'time' | 'advanced';
export type Frame = 'sun' | 'lsr';
/** [ci min, ci max, abs mag min, abs mag max] */
export type HrBox = [number, number, number, number];

export interface NeighbourInfo { count: number; nearest: number; nearestPc: number }
export interface LaneStats { stars: number; lanes: number; clusters: number; largestShare: number }
export interface RouteInfo { target: number; ok: boolean; hops: number; lengthPc: number }

export interface AtlasState {
  // data
  table: StarTable | null;
  names: NameIndex | null;
  builtin: StarTable | null;
  loading: string | null;
  error: string | null;
  notice: string | null;

  // view
  units: DistanceUnit;
  colorMode: ColorMode;
  brightness: number;
  showFaint: boolean;
  distLimit: number;
  rings: boolean;
  starNames: boolean;
  autoRotate: boolean;

  // selection
  selected: number;
  keepCentred: boolean;
  neighboursOn: boolean;
  neighbourPc: number;
  neighbourInfo: NeighbourInfo | null;

  // time
  motion: boolean;
  time: number;
  playing: boolean;
  speed: number;
  frame: Frame;
  trails: boolean;

  // HR diagram
  hrBox: HrBox | null;
  hrOpen: boolean;

  // lanes
  lanesOn: boolean;
  laneRadiusPc: number;
  laneJumpPc: number;
  laneLinks: number;
  laneStats: LaneStats | null;
  routeOrigin: number;
  route: RouteInfo | null;

  // layout
  panel: Panel | null;
  /** Phone only: which bottom sheet is open. */
  sheet: 'panel' | 'hr' | null;
  aboutOpen: boolean;

  set: (p: Partial<AtlasState>) => void;
  useTable: (t: StarTable) => void;
  select: (i: number) => void;
  setMotion: (on: boolean) => void;
  setTime: (t: number) => void;
}

export const useStore = create<AtlasState>()((set, get) => ({
  table: null,
  names: null,
  builtin: null,
  loading: 'Loading 118,658 stars…',
  error: null,
  notice: null,

  units: 'ly',
  colorMode: 'temp',
  brightness: 75,
  showFaint: true,
  distLimit: 100 / PC_LY,
  rings: true,
  starNames: true,
  autoRotate: true,

  selected: -1,
  keepCentred: true,
  neighboursOn: true,
  neighbourPc: 25 / PC_LY,
  neighbourInfo: null,

  motion: false,
  time: 0,
  playing: false,
  speed: 0.01,
  frame: 'sun',
  trails: true,

  hrBox: null,
  hrOpen: false,

  lanesOn: true,
  laneRadiusPc: 25 / PC_LY,
  laneJumpPc: 8 / PC_LY,
  laneLinks: 3,
  laneStats: null,
  routeOrigin: 0,
  route: null,

  panel: 'view',
  sheet: null,
  aboutOpen: false,

  set: (p) => set(p),
  useTable: (t) =>
    set({
      table: t,
      names: new NameIndex(t),
      selected: -1,
      hrBox: null,
      route: null,
      routeOrigin: t.home,
      neighbourInfo: null,
      colorMode: t.isGaiaUpload && get().colorMode === 'src' ? 'temp' : get().colorMode,
    }),
  select: (i) => set(i === get().selected ? {} : { selected: i, neighbourInfo: null, sheet: i >= 0 ? null : get().sheet }),
  setMotion: (on) => set(on ? { motion: true } : { motion: false, playing: false, time: 0 }),
  setTime: (t) => set({ time: Math.abs(t) * 1e6 < 0.5 ? 0 : t }),
}));

export const getState = useStore.getState;
