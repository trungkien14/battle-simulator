/**
 * Đo hiệu năng SIM (headless): chạy hàng loạt trận tự động, đo thời gian mỗi `sim.step` để tìm tác vụ gây lag.
 * Chỉ đo phần sim (JS thuần). Phần vẽ Skia/VFX KHÔNG đo được ở đây; chỉ có số liệu thay thế: số castEvents sống cùng lúc (tải vẽ).
 *
 * Hai lượt chạy, cùng seed nên cùng diễn biến trận:
 *   Lượt 1 (THÔ, không gắn probe): phân phối ms/tick (mean/p50/p95/p99/max), tỉ lệ tick vượt ngưỡng, ms/tick của tick có tung chiêu X so với tick không tung chiêu.
 *   Lượt 2 (PROBE, chỉ kịch bản tệ nhất của lượt 1): bọc hàm của sim/tactics/skills bằng bộ đo để chia thời gian theo hàm (self = trừ thời gian hàm con).
 * Số ms là của máy chạy script (Node/V8), nhanh hơn điện thoại (Hermes) nhiều lần: dùng để SO SÁNH tương đối giữa các hàm/chiêu, không phải số tuyệt đối trên máy.
 *
 * Chạy (thư mục gốc dự án; cần Node + typescript):
 *   npx tsc --ignoreConfig --ignoreDeprecations 6.0 --outDir .tmp-out --module commonjs --moduleResolution node10 --target ES2020 --strict --skipLibCheck scripts/lagProfile.headless.ts
 *   node .tmp-out/scripts/lagProfile.headless.js [--sizes=100] [--comps=mixed,dio] [--seeds=3] [--maxSec=60] [--events=on|off] [--dist=near|far] [--warn=4] [--bad=10] [--probe=0|1] [--json=out.json] [--csv=out.csv] [--noOut=0|1]
 * Mặc định: sizes=100 (100 quân mỗi đội); comps=mixed + từng tướng đơn lẻ; seeds=3; maxSec=60; events=on; dist=near (hai đội đặt sát dải giữa, giao tranh ngay).
 * Mặc định luôn xuất JSON (.tmp-out/lagProfile-report.json) và CSV (.tmp-out/lagProfile-scenarios.csv) để phân tích (tắt bằng --noOut=1).
 */
import { ARENA_MAX_Y, ARENA_MIN_Y } from '../src/sim/arena';
import { Sim } from '../src/sim/sim';
import { makeStats } from '../src/sim/stats';
import type { UnitDef } from '../src/sim/types';
import * as assassin from '../src/sim/assassin';
import * as basicAttack from '../src/sim/basicAttack';
import * as combat from '../src/sim/combat';
import * as dioMuda from '../src/sim/dioMuda';
import * as meteorEvasion from '../src/sim/meteorEvasion';
import * as passives from '../src/sim/passives';
import * as tactics from '../src/sim/tactics';
import * as skillsIndex from '../src/sim/skills/index';
import * as beam from '../src/sim/skills/beam';
import * as dash from '../src/sim/skills/dash';
import * as megaEvolution from '../src/sim/skills/megaEvolution';
import * as roadRollerMod from '../src/sim/skills/roadRoller';
import { aeroblast } from '../src/sim/skills/aeroblast';
import { braveBird } from '../src/sim/skills/braveBird';
import { dragonAscent } from '../src/sim/skills/dragonAscent';
import { dragonClaw } from '../src/sim/skills/dragonClaw';
import { dragonDance } from '../src/sim/skills/dragonDance';
import { earthquake } from '../src/sim/skills/earthquake';
import { flareBlitz } from '../src/sim/skills/flareBlitz';
import { freezeShock } from '../src/sim/skills/freezeShock';
import { fusionBolt } from '../src/sim/skills/fusionBolt';
import { iceBeam } from '../src/sim/skills/iceBeam';
import { protect } from '../src/sim/skills/protect';
import { recover } from '../src/sim/skills/recover';
import { roadRoller } from '../src/sim/skills/roadRoller';
import { rockSlide } from '../src/sim/skills/rockSlide';
import { sacredFire } from '../src/sim/skills/sacredFire';
import { teleport } from '../src/sim/skills/teleport';
import { timeStop } from '../src/sim/skills/timeStop';
import { whirlwind } from '../src/sim/skills/whirlwind';

// Khai báo cục bộ (phạm vi module) để không phụ thuộc @types/node.
declare const require: (id: string) => any;
declare const process: { argv: string[]; cwd(): string };
declare const performance: { now(): number };
const fs = require('fs');
const path = require('path');

const DT = 1 / 30;

// ---------------------------------------------------------------- tham số dòng lệnh
type Opts = {
  sizes: number[];
  comps: string[];
  seeds: number;
  maxSec: number;
  events: boolean;
  near: boolean;
  warn: number;
  bad: number;
  probe: boolean;
  json?: string;
  csv?: string;
  noOut: boolean;
};

function parseArgs(defIds: string[]): Opts {
  const m = new Map<string, string>();
  for (const a of process.argv.slice(2)) {
    const s = a.replace(/^--/, '');
    const i = s.indexOf('=');
    m.set(i < 0 ? s : s.slice(0, i), i < 0 ? '1' : s.slice(i + 1));
  }
  const num = (k: string, d: number) => (m.has(k) ? Number(m.get(k)) : d);
  const list = (k: string, d: string) => (m.get(k) ?? d).split(',').map((s) => s.trim()).filter(Boolean);
  const noOut = (m.get('noOut') ?? '0') === '1';
  return {
    sizes: list('sizes', '100').map(Number),
    comps: list('comps', ['mixed', ...defIds].join(',')),
    seeds: num('seeds', 3),
    maxSec: num('maxSec', 60),
    events: (m.get('events') ?? 'on') !== 'off',
    near: (m.get('dist') ?? 'near') !== 'far',
    warn: num('warn', 4),
    bad: num('bad', 10),
    probe: (m.get('probe') ?? '1') !== '0',
    json: noOut ? undefined : (m.get('json') ?? '.tmp-out/lagProfile-report.json'),
    csv: noOut ? undefined : (m.get('csv') ?? '.tmp-out/lagProfile-scenarios.csv'),
    noOut,
  };
}

// ---------------------------------------------------------------- dữ liệu tướng
function loadDefs(): UnitDef[] {
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/data/units.json'), 'utf8')) as Array<Omit<UnitDef, 'stats'> & { stats: Record<string, number> }>;
  return raw.map((d) => ({ ...d, stats: makeStats(d.stats) })); // giống App: units.json chỉ ghi chỉ số khác mặc định
}

// ---------------------------------------------------------------- dựng trận
function buildSim(defs: UnitDef[], size: number, comp: string, seed: number, o: Opts): Sim {
  const sim = new Sim(seed);
  sim.setRandomEvents(o.events);
  const step = 36;
  const rows = Math.max(1, Math.floor((ARENA_MAX_Y - ARENA_MIN_Y) / step) + 1);
  const byId = new Map(defs.map((d) => [d.id, d]));
  let skipped = 0;
  for (const team of [0, 1] as const) {
    for (let i = 0; i < size; i++) {
      const def = comp === 'mixed' ? defs[(i + team * 2) % defs.length] : byId.get(comp);
      if (!def) throw new Error(`Không có tướng "${comp}" trong units.json`);
      const col = Math.floor(i / rows);
      const row = i % rows;
      const y = ARENA_MIN_Y + row * step;
      const dx = col * 40;
      const x = o.near ? (team === 0 ? 745 - dx : 855 + dx) : team === 0 ? 40 + dx : 1560 - dx;
      if (!sim.place(def, team, x, y)) skipped++;
    }
  }
  if (skipped > 0) console.log(`  [cảnh báo] ${skipped} quân không đặt được (${comp}, size=${size}); giảm size hoặc đổi --dist`);
  sim.start();
  return sim;
}

// ---------------------------------------------------------------- bộ đo theo hàm (probe)
type Stat = { calls: number; incl: number; self: number; maxSelf: number; tickSelf: number; maxTick: number };
const probeStats = new Map<string, Stat>();
const probeStack: { child: number }[] = [];

function wrap(label: string, fn: (...a: unknown[]) => unknown): (...a: unknown[]) => unknown {
  let st = probeStats.get(label);
  if (!st) {
    st = { calls: 0, incl: 0, self: 0, maxSelf: 0, tickSelf: 0, maxTick: 0 };
    probeStats.set(label, st);
  }
  const s = st;
  return function (this: unknown, ...args: unknown[]) {
    const frame = { child: 0 };
    probeStack.push(frame);
    const t0 = performance.now();
    try {
      return fn.apply(this, args);
    } finally {
      const dur = performance.now() - t0;
      probeStack.pop();
      const self = dur - frame.child;
      if (probeStack.length > 0) probeStack[probeStack.length - 1].child += dur;
      s.calls++;
      s.incl += dur;
      s.self += self;
      s.tickSelf += self;
      if (self > s.maxSelf) s.maxSelf = self;
    }
  };
}

const NEVER_WRAP = new Set(['isImmune', 'isAssassin', 'isFrontline', 'isBackline', 'isSoftBody', 'isFighterAssassin', 'isPillarCaster']);

/** Bọc mọi hàm export ghi được của một module (export kiểu getter của re-export bị bỏ qua; hàm đó được bọc ở module gốc). */
function wrapModule(mod: object, prefix: string) {
  const rec = mod as Record<string, unknown>;
  for (const name of Object.keys(rec)) {
    const d = Object.getOwnPropertyDescriptor(rec, name);
    if (!d || !d.writable || typeof d.value !== 'function' || NEVER_WRAP.has(name)) continue;
    rec[name] = wrap(`${prefix}.${name}`, d.value as (...a: unknown[]) => unknown);
  }
}

function installProbes() {
  // Phương thức riêng của Sim (gọi qua this.* nên bọc trên prototype là đủ)
  const proto = Sim.prototype as unknown as Record<string, unknown>;
  for (const n of ['pickTarget', 'nearestEnemy', 'enemyCrowdPush', 'separate', 'collideObstacles', 'rebuildGrids', 'spawnObstacle', 'spawnMeteor', 'resolveMeteorImpact', 'knockback', 'updateRetreat', 'pickOrbitDir']) {
    if (typeof proto[n] === 'function') proto[n] = wrap(`Sim.${n}`, proto[n] as (...a: unknown[]) => unknown);
  }
  wrapModule(tactics, 'tactics');
  wrapModule(assassin, 'assassin');
  wrapModule(combat, 'combat');
  wrapModule(passives, 'passives');
  wrapModule(meteorEvasion, 'meteorEvasion');
  wrapModule(basicAttack, 'basicAttack');
  wrapModule(dioMuda, 'dioMuda');
  wrapModule(skillsIndex, 'skills');
  wrapModule(beam, 'beam');
  wrapModule(dash, 'dash');
  wrapModule(megaEvolution, 'megaEvolution');
  wrapModule(roadRollerMod, 'roadRollerMod');
  // Module chiêu: bọc tryCast/resolve của từng đối tượng (BY_ID trong skills/index.ts giữ cùng tham chiếu)
  const mods = [recover, whirlwind, aeroblast, sacredFire, braveBird, protect, dragonDance, dragonClaw, flareBlitz, dragonAscent, earthquake, rockSlide, timeStop, roadRoller, teleport, freezeShock, fusionBolt, iceBeam];
  for (const m of mods) {
    const o = m as unknown as { id: string; tryCast?: (...a: unknown[]) => unknown; resolve?: (...a: unknown[]) => unknown };
    if (o.tryCast) o.tryCast = wrap(`skill:${o.id}.tryCast`, o.tryCast.bind(o));
    if (o.resolve) o.resolve = wrap(`skill:${o.id}.resolve`, o.resolve.bind(o));
  }
}

/** Chi phí gần đúng (ms) của MỘT lần bọc hàm rỗng: trừ khỏi self để bớt méo số liệu của hàm gọi dày. */
function calibrateOverheadMs(): number {
  const noop = wrap('__calib', () => 0);
  const N = 300000;
  const t0 = performance.now();
  for (let i = 0; i < N; i++) noop();
  const per = (performance.now() - t0) / N;
  probeStats.delete('__calib');
  return per;
}

// ---------------------------------------------------------------- chạy trận
type Attr = { n: number; sum: number; max: number };
type BattleResult = {
  seed: number;
  winner: 0 | 1 | null;
  durationSec: number;
  ticks: number;
  team0Alive: number;
  team1Alive: number;
  team0HpPct: number;
  team1HpPct: number;
  peakEvents: number;
};
type Scenario = {
  label: string;
  size: number;
  comp: string;
  battles: number;
  ticks: number;
  ms: number[];
  simSec: number;
  peakEvents: number;
  peakAlive: number;
  battleResults: BattleResult[];
};
const attr = new Map<string, Attr>();
const noCast: Attr = { n: 0, sum: 0, max: 0 };
const peakBySkill = new Map<string, number>();

function bump(a: Attr, ms: number) {
  a.n++;
  a.sum += ms;
  if (ms > a.max) a.max = ms;
}

function teamStats(sim: Sim, team: 0 | 1): { alive: number; hpPct: number } {
  let alive = 0;
  let hp = 0;
  let maxHp = 0;
  for (const u of sim.units) {
    if (u.team !== team) continue;
    alive++;
    hp += Math.max(0, u.hp);
    maxHp += Math.max(1, u.maxHp);
  }
  return { alive, hpPct: maxHp > 0 ? (100 * hp) / maxHp : 0 };
}

function runScenario(defs: UnitDef[], size: number, comp: string, o: Opts, collect: boolean, probe: boolean): Scenario & { stepTotal: number } {
  const sc: Scenario & { stepTotal: number } = {
    label: `${size}v${size} ${comp}`,
    size,
    comp,
    battles: 0,
    ticks: 0,
    ms: [],
    simSec: 0,
    peakEvents: 0,
    peakAlive: 0,
    battleResults: [],
    stepTotal: 0,
  };
  const maxTicks = Math.round(o.maxSec / DT);
  for (let s = 1; s <= o.seeds; s++) {
    const seed = s * 7919;
    const sim = buildSim(defs, size, comp, seed, o);
    let battlePeakEvents = 0;
    const startTicks = sc.ticks;
    while (sim.phase === 'fighting' && sim.tick < maxTicks) {
      const t0 = performance.now();
      sim.step(DT);
      const ms = performance.now() - t0;
      sc.ticks++;
      sc.stepTotal += ms;
      if (probe) {
        for (const st of probeStats.values()) {
          if (st.tickSelf > st.maxTick) st.maxTick = st.tickSelf;
          st.tickSelf = 0;
        }
      }
      if (!collect) continue;
      sc.ms.push(ms);
      const now = sim.tick * DT;
      const ev = sim.castEvents;
      if (ev.length > battlePeakEvents) battlePeakEvents = ev.length;
      if (ev.length > sc.peakEvents) sc.peakEvents = ev.length;
      if (sim.units.length > sc.peakAlive) sc.peakAlive = sim.units.length;
      const cast = new Set<string>();
      const live = new Map<string, number>();
      for (const e of ev) {
        if (Math.abs(e.time - now) < 1e-6) cast.add(e.skillId);
        live.set(e.skillId, (live.get(e.skillId) ?? 0) + 1);
      }
      for (const [k, v] of live) if (v > (peakBySkill.get(k) ?? 0)) peakBySkill.set(k, v);
      if (cast.size === 0) bump(noCast, ms);
      for (const k of cast) {
        let a = attr.get(k);
        if (!a) attr.set(k, (a = { n: 0, sum: 0, max: 0 }));
        bump(a, ms);
      }
    }
    sc.battles++;
    sc.simSec += sim.tick * DT;
    if (collect) {
      const t0s = teamStats(sim, 0);
      const t1s = teamStats(sim, 1);
      sc.battleResults.push({
        seed,
        winner: sim.winner,
        durationSec: Number((sim.tick * DT).toFixed(2)),
        ticks: sc.ticks - startTicks,
        team0Alive: t0s.alive,
        team1Alive: t1s.alive,
        team0HpPct: Number(t0s.hpPct.toFixed(1)),
        team1HpPct: Number(t1s.hpPct.toFixed(1)),
        peakEvents: battlePeakEvents,
      });
    }
  }
  return sc;
}

// ---------------------------------------------------------------- báo cáo
const f = (x: number, d = 2) => x.toFixed(d);
const pad = (s: string | number, n: number) => String(s).padStart(n);
function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))];
}

function summarize(sc: Scenario, o: Opts) {
  const sorted = [...sc.ms].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
  const over = (t: number) => (100 * sorted.filter((x) => x > t).length) / Math.max(1, sorted.length);
  let team0Wins = 0;
  let team1Wins = 0;
  let draws = 0;
  let totalSurvivors = 0;
  for (const b of sc.battleResults) {
    if (b.winner === 0) team0Wins++;
    else if (b.winner === 1) team1Wins++;
    else draws++;
    totalSurvivors += b.team0Alive + b.team1Alive;
  }
  const n = Math.max(1, sc.battleResults.length);
  return {
    label: sc.label,
    size: sc.size,
    comp: sc.comp,
    battles: sc.battles,
    ticks: sc.ticks,
    mean,
    p50: pct(sorted, 0.5),
    p95: pct(sorted, 0.95),
    p99: pct(sorted, 0.99),
    max: sorted[sorted.length - 1] ?? 0,
    overWarn: over(o.warn),
    overBad: over(o.bad),
    avgSec: sc.simSec / Math.max(1, sc.battles),
    peakEvents: sc.peakEvents,
    peakAlive: sc.peakAlive,
    team0Wins,
    team1Wins,
    draws,
    avgSurvivors: totalSurvivors / n,
    battleResults: sc.battleResults,
  };
}

function writeOutFile(filePath: string, content: string) {
  const dir = path.dirname(filePath);
  if (dir) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, content);
}

function toCsv(rows: ReturnType<typeof summarize>[]): string {
  const header = 'label,size,comp,battles,ticks,meanMs,p50Ms,p95Ms,p99Ms,maxMs,overWarnPct,overBadPct,avgSec,peakEvents,team0Wins,team1Wins,draws,avgSurvivors';
  const lines = rows.map((r) => [
    r.label, r.size, r.comp, r.battles, r.ticks,
    r.mean.toFixed(3), r.p50.toFixed(3), r.p95.toFixed(3), r.p99.toFixed(3), r.max.toFixed(3),
    r.overWarn.toFixed(2), r.overBad.toFixed(2), r.avgSec.toFixed(2), r.peakEvents,
    r.team0Wins, r.team1Wins, r.draws, r.avgSurvivors.toFixed(1),
  ].join(','));
  return [header, ...lines].join('\n') + '\n';
}

function main() {
  const defs = loadDefs();
  const o = parseArgs(defs.map((d) => d.id));
  console.log(`Cấu hình: sizes=${o.sizes} comps=${o.comps} seeds=${o.seeds} maxSec=${o.maxSec} events=${o.events ? 'on' : 'off'} dist=${o.near ? 'near' : 'far'} ngưỡng warn=${o.warn}ms bad=${o.bad}ms`);

  // Khởi động JIT (không tính vào số liệu)
  runScenario(defs, 12, 'mixed', { ...o, seeds: 1, maxSec: 20 }, false, false);

  // ---- Lượt 1: THÔ
  const results: Scenario[] = [];
  for (const size of o.sizes) {
    for (const comp of o.comps) {
      results.push(runScenario(defs, size, comp, o, true, false));
    }
  }
  const rows = results.map((r) => summarize(r, o));
  console.log('\n=== LƯỢT 1: ms/tick của sim.step (THÔ, không probe) ===');
  console.log(`${'kịch bản'.padEnd(26)}${pad('tick', 7)}${pad('mean', 7)}${pad('p50', 7)}${pad('p95', 7)}${pad('p99', 7)}${pad('max', 8)}${pad('>' + o.warn + 'ms%', 8)}${pad('>' + o.bad + 'ms%', 8)}${pad('giây', 6)}${pad('ev*', 5)}`);
  for (const r of rows) {
    console.log(`${r.label.padEnd(26)}${pad(r.ticks, 7)}${pad(f(r.mean), 7)}${pad(f(r.p50), 7)}${pad(f(r.p95), 7)}${pad(f(r.p99), 7)}${pad(f(r.max), 8)}${pad(f(r.overWarn, 1), 8)}${pad(f(r.overBad, 1), 8)}${pad(f(r.avgSec, 0), 6)}${pad(r.peakEvents, 5)}`);
  }
  console.log('(ev* = số castEvents sống cùng lúc cao nhất: tải vẽ VFX thay thế; giây = độ dài trận trung bình)');

  console.log('\n=== Kết quả giao tranh theo kịch bản ===');
  console.log(`${'kịch bản'.padEnd(26)}${pad('trận', 6)}${pad('T0 thắng', 10)}${pad('T1 thắng', 10)}${pad('hòa', 6)}${pad('sống TB', 9)}${pad('giây TB', 9)}`);
  for (const r of rows) {
    console.log(`${r.label.padEnd(26)}${pad(r.battles, 6)}${pad(r.team0Wins, 10)}${pad(r.team1Wins, 10)}${pad(r.draws, 6)}${pad(f(r.avgSurvivors, 1), 9)}${pad(f(r.avgSec, 1), 9)}`);
  }

  console.log('\n=== Tick có tung chiêu/sự kiện X so với tick không có (mọi kịch bản gộp) ===');
  console.log(`${'skillId'.padEnd(18)}${pad('số tick', 9)}${pad('mean ms', 9)}${pad('max ms', 9)}${pad('x vs nền', 10)}${pad('đỉnh ev', 9)}`);
  const base = noCast.sum / Math.max(1, noCast.n);
  console.log(`${'(không có cast)'.padEnd(18)}${pad(noCast.n, 9)}${pad(f(base, 3), 9)}${pad(f(noCast.max), 9)}${pad('1.0', 10)}${pad('-', 9)}`);
  for (const [k, a] of [...attr.entries()].sort((x, y) => y[1].sum / y[1].n - x[1].sum / x[1].n)) {
    const mean = a.sum / a.n;
    console.log(`${k.padEnd(18)}${pad(a.n, 9)}${pad(f(mean, 3), 9)}${pad(f(a.max), 9)}${pad(f(mean / Math.max(1e-9, base), 1), 10)}${pad(peakBySkill.get(k) ?? 0, 9)}`);
  }
  console.log('(một tick có thể có nhiều chiêu cùng lúc nên một tick được tính cho từng chiêu; "đỉnh ev" = số event cùng skillId sống cùng lúc cao nhất)');

  // ---- Lượt 2: PROBE trên kịch bản tệ nhất (p99 cao nhất)
  let report: unknown = null;
  if (o.probe && rows.length > 0) {
    let wi = 0;
    rows.forEach((r, i) => {
      if (r.p99 > rows[wi].p99) wi = i;
    });
    const w = results[wi];
    console.log(`\n=== LƯỢT 2: chia theo hàm (probe) — kịch bản tệ nhất: ${w.label} ===`);
    installProbes();
    const ovh = calibrateOverheadMs();
    const pr = runScenario(defs, w.size, w.comp, o, false, true);
    const totalStep = pr.stepTotal;
    let sumSelf = 0;
    const list = [...probeStats.entries()].map(([name, st]) => {
      const adj = Math.max(0, st.self - st.calls * ovh);
      sumSelf += adj;
      return { name, calls: st.calls, self: adj, incl: st.incl, maxSelf: st.maxSelf, maxTick: st.maxTick };
    });
    console.log(`Chi phí bọc hàm ước tính ${f(ovh * 1e6, 0)} ns/lần gọi (đã trừ vào self). Tổng step khi có probe: ${f(totalStep, 0)} ms / ${pr.ticks} tick.`);
    console.log(`${'hàm'.padEnd(34)}${pad('gọi/tick', 10)}${pad('self ms', 10)}${pad('%step', 7)}${pad('incl ms', 10)}${pad('max ms/tick', 13)}`);
    for (const e of list.sort((a, b) => b.self - a.self).slice(0, 14)) {
      console.log(`${e.name.padEnd(34)}${pad(f(e.calls / Math.max(1, pr.ticks), 1), 10)}${pad(f(e.self, 0), 10)}${pad(f((100 * e.self) / Math.max(1e-9, totalStep), 1), 7)}${pad(f(e.incl, 0), 10)}${pad(f(e.maxTick, 2), 13)}`);
    }
    console.log(`${'(thân vòng lặp step, không thuộc hàm nào ở trên)'.padEnd(34)}${pad('', 10)}${pad(f(Math.max(0, totalStep - sumSelf), 0), 10)}${pad(f((100 * Math.max(0, totalStep - sumSelf)) / Math.max(1e-9, totalStep), 1), 7)}`);
    console.log('\nTop hàm theo ms tệ nhất trong MỘT tick (nguồn gây giật đột ngột):');
    for (const e of [...list].sort((a, b) => b.maxTick - a.maxTick).slice(0, 8)) {
      console.log(`  ${e.name.padEnd(34)} ${f(e.maxTick, 2)} ms/tick`);
    }
    report = { worst: w.label, totalStep, ticks: pr.ticks, overheadNs: ovh * 1e6, top: list.sort((a, b) => b.self - a.self).slice(0, 25) };
  }

  if (o.json) {
    writeOutFile(o.json, JSON.stringify({
      generatedAt: new Date().toISOString(),
      opts: o,
      scenarios: rows,
      attribution: [...attr.entries()].map(([k, a]) => ({ skillId: k, ...a })),
      baseline: noCast,
      probe: report,
    }, null, 2));
    console.log(`\nĐã ghi JSON: ${o.json}`);
  }
  if (o.csv) {
    writeOutFile(o.csv, toCsv(rows));
    console.log(`Đã ghi CSV:  ${o.csv}`);
  }
}

main();
