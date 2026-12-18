import { PaintStyle, Skia, StrokeCap } from '@shopify/react-native-skia';
import type { SkCanvas, SkPaint, SkPicture } from '@shopify/react-native-skia';
import { ARENA_MAX_Y, ARENA_MIN_Y } from '../sim/arena';
import { findChokes, pickDefensePoint } from '../sim/defense';
import type { Choke } from '../sim/defense';
import type { Sim } from '../sim/sim';
import { AMBUSH_TRIGGER_PAD, BLITZKRIEG_Y_BANDS, isAmbushBait, isBlitzSpearhead, isFrontline, isPincerCenter, pincerFlankSide } from '../sim/tactics';
import type { TeamPlanKind } from '../sim/tactics';
import { WORLD } from '../sim/types';
import type { Unit } from '../sim/types';
import { pen } from './skiaDraw';

/**
 * LỚP HIỂN THỊ KẾ HOẠCH ĐỘI (B16): chỉ ĐỌC `sim.planOf` / `sim.wingsOf` / vị trí quân, không rng, không ghi vào sim
 * -> bật/tắt hay đổi cách vẽ KHÔNG đổi kết quả trận (cùng kiểu lớp trình diễn với `src/sim/tension.ts`).
 * Gồm: (1) `buildPlanLayer` = 1 SkPicture/khung vẽ dải Y yếu + mũi tên đậm (Blitzkrieg) và 2 mũi tên cong 2 cánh (Pincer);
 * (2) `planRoleColor` = màu chấm vai nhỏ trên thanh máu, do `buildUnitLayer` (unitLayer.ts) gọi; (3) `PLAN_LABEL` cho nhãn HUD/chữ nổi ở App.tsx.
 * Hỗ trợ đầy đủ: Blitzkrieg (dải Y + mũi tên + vòng mũi nhọn), Pincer (2 mũi tên cong + chấm vai trung tâm/cánh), Ambush (bụi sáng + vòng kích hoạt + chấm vai mồi/ẩn).
 */

/** Công tắc của người chơi (nút "Kế hoạch" ở App.tsx). Là cài đặt trình diễn, không phải trạng thái trận nên reset trận KHÔNG đụng tới. */
export const planOverlay = { enabled: true };

/** Tên hiển thị của từng kế hoạch (chuỗi rỗng = chưa có kế hoạch). */
export const PLAN_LABEL: Record<TeamPlanKind, string> = { none: '', blitzkrieg: 'Đột phá', pincer: 'Gọng kìm', ambush: 'Mai phục', defend: 'Thế thủ' };

const TEAM_RGB = ['59, 130, 246', '239, 68, 68'];
const SPEARHEAD_RGB = '251, 146, 60';
const ROLE_SPEARHEAD = '#fb923c'; // mũi nhọn: tiền tuyến + sát thủ/đấu sĩ đang được cộng ưu tiên đánh vào dải yếu (Blitzkrieg)
const ROLE_WING_UPPER = '#22d3ee'; // cánh trên (Pincer)
const ROLE_WING_LOWER = '#f472b6'; // cánh dưới (Pincer)
const ROLE_CENTER = '#facc15'; // trung tâm giữ chân (Pincer, B17) / mồi dụ (Ambush, B21)
const ROLE_AMBUSH = '#a3e635'; // quân ẩn mai phục (Ambush, B21)
const ROAD_L = WORLD.wallX - WORLD.wallW / 2;
const ROAD_R = WORLD.wallX + WORLD.wallW / 2;
const PINCER_BULGE = 0.34; // độ phình của cánh = tỉ lệ này x nửa chiều cao sân
const PINCER_END_OFFSET_Y = 34; // tách 2 đầu mũi tên gọng kìm khỏi tâm địch để không đè nhau
const MIN_ARROW_LEN = 48; // hai bên đã dính nhau (mũi tên ngắn hơn) thì không vẽ

/** B23 bước 1 (chỉ để kiểm tra bằng mắt): vẽ chấm ĐIỂM THỦ (cổ chai) mỗi đội, kể cả lúc đặt quân. Chưa nối vào sim. Đặt false để tắt. */
export const SHOW_DEFENSE_POINTS = true;

let chokeCache: { version: number; chokes: Choke[] } | null = null;
/** Cổ chai của địa hình hiện tại, chỉ tính lại khi `sim.terrainVersion` đổi (findChokes là O(N^2)). */
function getChokes(sim: Sim): Choke[] {
  if (!chokeCache || chokeCache.version !== sim.terrainVersion) chokeCache = { version: sim.terrainVersion, chokes: findChokes(sim.terrain.blobs) };
  return chokeCache.chokes;
}

/** Điểm thủ: vòng đường kính = bề rộng khe + chấm đặc ở tâm, màu đội. */
function drawDefensePoint(canvas: SkCanvas, p: SkPaint, rgb: string, c: Choke, pulse: number) {
  pen(p, rgb, 0.55 + 0.3 * pulse, PaintStyle.Stroke, 2);
  canvas.drawCircle(c.x, c.y, c.gap / 2, p);
  pen(p, rgb, 0.9, PaintStyle.Fill);
  canvas.drawCircle(c.x, c.y, 4, p);
}

let planPaint: SkPaint | null = null;
/** Paint riêng (đầu mũi tên bo tròn); không dùng chung `getAAPaint` vì setStrokeCap sẽ rò sang các lớp vẽ khác. */
function getPlanPaint(): SkPaint {
  if (!planPaint) {
    planPaint = Skia.Paint();
    planPaint.setAntiAlias(true);
    planPaint.setStrokeCap(StrokeCap.Round);
  }
  return planPaint;
}

/**
 * Màu chấm vai của quân `u` theo kế hoạch của đội nó, hoặc null = không vẽ chấm.
 * Blitzkrieg: chỉ tiền tuyến (đúng nhóm `blitzkriegTargetFactor` tác động) là "mũi nhọn". Pincer: màu theo cánh `pincerFlankSide` (cùng hàm sim dùng để chọn cánh bọc sườn).
 */
export function planRoleColor(sim: Sim, u: Unit): string | null {
  if (!planOverlay.enabled || sim.phase !== 'fighting') return null;
  const plan = sim.planOf(u.team);
  if (plan.kind === 'blitzkrieg') return isBlitzSpearhead(u) ? ROLE_SPEARHEAD : null;
  if (plan.kind === 'pincer') {
    const wings = sim.wingsOf(u.team);
    if (!wings) return null;
    if (wings.upper + wings.lower > 0 && isPincerCenter(u)) return ROLE_CENTER; // cùng điều kiện với sim.ts: có quân cánh thì tiền tuyến là trung tâm
    return pincerFlankSide(u, wings) < 0 ? ROLE_WING_UPPER : ROLE_WING_LOWER;
  }
  if (plan.kind === 'ambush') return isAmbushBait(u) ? ROLE_CENTER : ROLE_AMBUSH;
  return null;
}

/** Vẽ đầu mũi tên gọn tại `(ex, ey)` hướng theo góc `ang`. */
function drawArrowHead(canvas: SkCanvas, p: SkPaint, rgb: string, ex: number, ey: number, ang: number, width: number, alpha: number) {
  const len = 7 + width * 1.2;
  pen(p, rgb, alpha, PaintStyle.Stroke, width);
  for (const side of [-2.55, 2.55]) {
    canvas.drawLine(ex, ey, ex + Math.cos(ang + side) * len, ey + Math.sin(ang + side) * len, p);
  }
}

/** Blitzkrieg: tô dải Y lối phá nhẹ trên nửa sân địch + mũi tên gọn từ tiền tuyến ta tới giữa dải. */
function drawBlitzkrieg(canvas: SkCanvas, p: SkPaint, rgb: string, team: number, band: number, sx: number, sy: number, ex: number, pulse: number) {
  if (band < 0) return;
  const bandH = (ARENA_MAX_Y - ARENA_MIN_Y) / BLITZKRIEG_Y_BANDS;
  const y0 = ARENA_MIN_Y + band * bandH;
  const x0 = team === 0 ? ROAD_R : 0;
  const w = team === 0 ? WORLD.w - ROAD_R : ROAD_L;
  const rect = Skia.XYWHRect(x0, y0, w, bandH);
  pen(p, rgb, 0.04 + 0.04 * pulse, PaintStyle.Fill);
  canvas.drawRect(rect, p);
  pen(p, rgb, 0.25 + 0.18 * pulse, PaintStyle.Stroke, 1.2);
  canvas.drawRect(rect, p);
  if (Math.abs(ex - sx) < MIN_ARROW_LEN) return;
  const dir = Math.sign(ex - sx);
  const startX = sx + dir * 16;
  const endX = ex - dir * 20;
  const endY = y0 + bandH / 2;
  pen(p, rgb, 0.72, PaintStyle.Stroke, 2.5);
  canvas.drawLine(startX, sy, endX, endY, p);
  drawArrowHead(canvas, p, rgb, endX, endY, Math.atan2(endY - sy, endX - startX), 2.5, 0.72);
}

/**
 * Pincer: mỗi cánh một đường cong Bezier xuất phát từ TÂM THẬT của cánh đó (`wingPts[0]` = cánh trên, `[1]` = cánh dưới; cộng dồn x/y/n),
 * nên mũi tên theo quân thực tế (tiến, vòng địa hình, khép lại) và ngắn dần/ẩn khi cánh đã sát địch. Cánh chưa có quân thì rơi về tâm đội `(sx, sy)`.
 */
function drawPincer(canvas: SkCanvas, p: SkPaint, rgb: string, sx: number, sy: number, ex: number, pivotY: number, wingPts: { x: number; y: number; n: number }[]) {
  const bulge = ((ARENA_MAX_Y - ARENA_MIN_Y) / 2) * PINCER_BULGE;
  for (const side of [-1, 1]) {
    const w = wingPts[side < 0 ? 0 : 1];
    const wx = w.n > 0 ? w.x / w.n : sx;
    const wy = w.n > 0 ? w.y / w.n : sy + side * 20;
    if (Math.abs(ex - wx) < MIN_ARROW_LEN) continue;
    const dir = Math.sign(ex - wx);
    const startX = wx + dir * 14;
    const endX = ex - dir * 16;
    const mx = (startX + endX) / 2;
    const startY = Math.min(ARENA_MAX_Y - 12, Math.max(ARENA_MIN_Y + 12, wy));
    // điểm điều khiển: phình ra ngoài theo phía cánh, nhưng không bao giờ nằm phía trong vị trí thật của cánh (cánh đã lệch xa thì cong theo đó)
    const cyWant = side > 0 ? Math.max(pivotY + bulge * 1.45, startY + 10) : Math.min(pivotY - bulge * 1.45, startY - 10);
    const cy = Math.min(ARENA_MAX_Y - 10, Math.max(ARENA_MIN_Y + 10, cyWant));
    const endY = Math.min(ARENA_MAX_Y - 16, Math.max(ARENA_MIN_Y + 16, pivotY + side * PINCER_END_OFFSET_Y));
    const pb = Skia.PathBuilder.Make();
    pb.moveTo(startX, startY);
    pb.quadTo(mx, cy, endX, endY);
    pen(p, rgb, 0.68, PaintStyle.Stroke, 2);
    canvas.drawPath(pb.build(), p);
    drawArrowHead(canvas, p, rgb, endX, endY, Math.atan2(endY - cy, endX - mx), 2, 0.68);
  }
}

/** Ambush (B21): tô sáng các bụi đang có quân đội `team` mai phục + vòng xung nhịp kích hoạt quanh bụi. */
function drawAmbush(canvas: SkCanvas, p: SkPaint, rgb: string, sim: Sim, team: number, pulse: number) {
  const activeIds = new Set<number>();
  for (const u of sim.units) {
    if (u.alive && u.team === team && u.ambushBushId !== undefined) activeIds.add(u.ambushBushId);
  }
  for (const b of sim.bushes) {
    if (!activeIds.has(b.id)) continue;
    pen(p, rgb, 0.45 + 0.35 * pulse, PaintStyle.Stroke, 2);
    canvas.drawCircle(b.x, b.y, b.r + 3, p);
    pen(p, rgb, 0.14 + 0.12 * pulse, PaintStyle.Stroke, 1.2);
    canvas.drawCircle(b.x, b.y, b.r + AMBUSH_TRIGGER_PAD, p);
  }
}

/**
 * Ghi 1 picture vẽ kế hoạch của cả hai đội (null = không có gì để vẽ: tắt công tắc, chưa đánh, hoặc không đội nào có kế hoạch).
 * Gom tâm đội / tâm tiền tuyến MỘT lượt qua `sim.units` (O(số quân)); vẽ nằm dưới lớp thân quân, trên nền/đá.
 */
export function buildPlanLayer(sim: Sim, now: number): SkPicture | null {
  if (!planOverlay.enabled) return null;
  const fighting = sim.phase === 'fighting';
  const showDefense = SHOW_DEFENSE_POINTS && sim.terrain.blobs.length > 1 && (fighting || sim.phase === 'placing');
  const hasPlan = fighting && (sim.planOf(0).kind !== 'none' || sim.planOf(1).kind !== 'none');
  if (!hasPlan && !showDefense) return null;

  const all = [{ x: 0, y: 0, n: 0 }, { x: 0, y: 0, n: 0 }]; // tổng tọa độ + số quân mỗi đội
  const front = [{ x: 0, y: 0, n: 0 }, { x: 0, y: 0, n: 0 }]; // riêng tiền tuyến
  for (const u of sim.units) {
    if (!u.alive) continue;
    const a = all[u.team];
    a.x += u.x;
    a.y += u.y;
    a.n++;
    if (isFrontline(u)) {
      const f = front[u.team];
      f.x += u.x;
      f.y += u.y;
      f.n++;
    }
  }

  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, WORLD.w, WORLD.h));
  const p = getPlanPaint();
  const pulse = 0.5 + 0.5 * Math.sin(now * 5);
  if (showDefense) {
    const chokes = getChokes(sim);
    for (const team of [0, 1] as const) {
      const dp = pickDefensePoint(chokes, team);
      if (dp) drawDefensePoint(canvas, p, TEAM_RGB[team], dp, pulse);
    }
  }
  for (const team of hasPlan ? ([0, 1] as const) : []) {
    const plan = sim.planOf(team);
    const mine = all[team];
    const foe = all[1 - team];
    if (plan.kind === 'none' || mine.n === 0 || foe.n === 0) continue;
    const rgb = TEAM_RGB[team];
    const ex = foe.x / foe.n;
    if (plan.kind === 'blitzkrieg') {
      const from = front[team].n > 0 ? front[team] : mine; // chưa có tiền tuyến (lẽ ra không xảy ra) thì xuất phát từ tâm đội
      drawBlitzkrieg(canvas, p, rgb, team, plan.band, from.x / from.n, from.y / from.n, ex, pulse);
      // B18: VFX vòng xung nhịp dưới chân từng đơn vị mũi nhọn (`isBlitzSpearhead`)
      pen(p, SPEARHEAD_RGB, 0.35 + 0.3 * pulse, PaintStyle.Stroke, 1.5);
      for (const u of sim.units) {
        if (u.alive && u.team === team && isBlitzSpearhead(u)) canvas.drawCircle(u.x, u.y, u.size * 0.65 + 2 * pulse, p);
      }
    } else if (plan.kind === 'ambush') {
      drawAmbush(canvas, p, rgb, sim, team, pulse);
    } else if (plan.kind === 'pincer') {
      const wings = sim.wingsOf(team);
      const wingPts = [{ x: 0, y: 0, n: 0 }, { x: 0, y: 0, n: 0 }]; // tâm thật từng cánh: cùng luật chia cánh với `planRoleColor`
      if (wings) {
        const hasCenter = wings.upper + wings.lower > 0;
        for (const u of sim.units) {
          if (!u.alive || u.team !== team || (hasCenter && isPincerCenter(u))) continue;
          const wp = wingPts[pincerFlankSide(u, wings) < 0 ? 0 : 1];
          wp.x += u.x;
          wp.y += u.y;
          wp.n++;
        }
      }
      drawPincer(canvas, p, rgb, mine.x / mine.n, mine.y / mine.n, ex, wings?.pivotY ?? foe.y / foe.n, wingPts);
    }
  }
  return rec.finishRecordingAsPicture();
}
