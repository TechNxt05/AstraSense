export type QuestionId = "flare_m" | "flare_x" | "storm";
export type TargetId = QuestionId | "clearance" | "planet";

export interface SpacePrediction {
  id: QuestionId;
  p: number;
  ref: { noaa: number | null; climatology: number };
  y: 0 | 1 | null;
  evidence: string | null;
}
export interface SpaceRound {
  round_id: string;
  date: string;
  issued_at: string;
  q: SpacePrediction[];
}
export interface SpaceWeatherData {
  questions: Record<QuestionId, string>;
  rounds: SpaceRound[];
}

export interface Comparison {
  n: number;
  brier: number;
  skill?: number;
  ci?: [number, number];
}
export interface ScoreSummary {
  n: number;
  events: number;
  enough: boolean;
  brier?: number;
  auc?: number | null;
  reliability?: Array<{ lo: number; hi: number; p: number; y: number; n: number }>;
  vs?: Record<string, Comparison>;
}
export interface ModelCard {
  version: string;
  type: "logistic" | "lightgbm";
  trained_at: string;
  trained_on: string;
  features: string[];
  notes: string;
  backtest: ScoreSummary;
}
export interface RecentOutcome {
  stream: "space_weather" | "asteroids" | "exoplanets";
  round_id: string;
  id: string;
  y: 0 | 1;
  p: number;
  evidence: string;
  resolved_at: string;
  date: string | null;
}
export interface Scoreboard {
  min_n: number;
  recent: RecentOutcome[];
  live: Record<TargetId, ScoreSummary>;
  models: Record<TargetId, ModelCard>;
}

export type AsteroidRow = [
  des: string, p: number | null, discovered: string | null, h: number | null, diameter: number | null,
  impact: number | null, palermo: number | null, lastObs: string, years: string,
];
export interface AsteroidData {
  round_id: string;
  issued_at: string;
  horizon_end: string;
  base_rate: number;
  rows: AsteroidRow[];
  /** Listed by NASA since the last weekly round, so not predicted yet. */
  new: AsteroidRow[];
  recently_cleared: Array<[string, string]>;
  early_hits: number;
}

type N = number | null;
export type ExoRow = [
  toi: string, tic: number, p: number, round: string, ra: N, dec: N, tmag: N, t0: N, t0Err: N,
  period: N, periodErr: N, dur: N, depth: N, rp: N, teq: N, dist: N, disp: string,
];
export interface ExoData {
  columns: string[];
  rows: ExoRow[];
}

export interface Status {
  generated_at: string;
  errors: Record<string, string>;
  ledger_ok: boolean;
  problems: string[];
  rounds: number;
  sealed: Record<"space_weather" | "asteroids" | "exoplanets", number>;
  resolved: number;
  open_planets: number;
  first_round: string | null;
  head: string | null;
}
export interface ChainEntry {
  seq: number;
  round_id: string;
  file: string;
  sha256: string;
  n: number;
  sealed_at: string;
  prev: string;
  entry: string;
}
