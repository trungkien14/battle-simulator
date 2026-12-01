import { ARENA_MAX_Y, ARENA_MIN_Y, clamp } from './arena';
import type { Unit } from './types';

/**
 * Hành vi SÁT THỦ (tra theo defId như MEGA_BOOSTS/PASSIVE_BY_DEF): không xông vào trung tâm mà
 * (1) ưu tiên bắt địch CÔ LẬP / máu thấp, (2) đi vòng qua rìa cụm địch (bọc sườn) rồi mới lao vào.
 * Thuần hàm: chỉ ĐỌC vị trí quân, không dùng rng, không lưu trạng thái -> replay vẫn tất định.
 * Ai là sát thủ do `classes` (units.json) quyết định: thêm sát thủ mới = thêm 'assassin' vào `classes` của nhân vật.
 */
export function isAssassin(u: Unit): boolean {
  return u.classes?.includes('assassin') ?? false;
}

/** Chọn mục tiêu: địch có bao nhiêu đồng đội trong bán kính này thì coi là "đứng cùng đám". */
const ISOLATION_RADIUS = 80;
/** Mỗi đồng đội đứng cạnh làm điểm mục tiêu xấu đi (nhân thêm) ISOLATION_WEIGHT; tối đa tính ISOLATION_MAX_ALLIES người. */
const ISOLATION_WEIGHT = 0.6;
const ISOLATION_MAX_ALLIES = 4;
/** Tầm quét mục tiêu tối thiểu của sát thủ (px) để thấy được kẻ lẻ ở xa, thay vì chỉ nhìn vùng gần nhất. */
export const ASSASSIN_SCAN_RANGE = 260;

/** Bán kính gom "cụm địch quanh mục tiêu" để biết cụm rộng bao nhiêu và đâu là sườn. */
const CLUSTER_RADIUS = 110;
/** Khoảng cách (px) đi vòng cách mép cụm địch. */
const FLANK_MARGIN = 50;
/** Điểm vòng nằm lố qua mục tiêu theo chiều đang tiến, để đánh từ sườn/sau lưng. */
const BEHIND_X = 25;
/** Lao vào khi còn cách mục tiêu <= reach + COMMIT_PAD, hoặc đã tới gần điểm vòng. */
const COMMIT_PAD = 45;
const WAYPOINT_ARRIVE = 50;
/** Lúc đi vòng, né các địch KHÁC mục tiêu trong bán kính này. */
const AVOID_RADIUS = 55;
const AVOID_WEIGHT = 1.2;

/** Số đồng đội của `e` (cùng đội, còn sống) đang đứng trong ISOLATION_RADIUS, dừng đếm khi đạt `cap`. */
export function neighborCount(units: Unit[], e: Unit, cap = ISOLATION_MAX_ALLIES): number {
  let n = 0;
  for (const o of units) {
    if (o.id === e.id || !o.alive || o.team !== e.team) continue;
    if (Math.hypot(o.x - e.x, o.y - e.y) < ISOLATION_RADIUS && ++n >= cap) break;
  }
  return n;
}

/** Hệ số nhân điểm mục tiêu `e` (>= 1): càng nhiều đồng đội đứng cạnh càng lớn -> càng ít được sát thủ chọn. */
export function isolationFactor(units: Unit[], e: Unit): number {
  return 1 + ISOLATION_WEIGHT * neighborCount(units, e);
}

/**
 * Hướng đi (vector đơn vị) của sát thủ `u` khi chưa tới tầm đánh `t`.
 * Đi tới điểm vòng W = rìa cụm địch quanh `t` (phía mục tiêu đang đứng), né địch khác trên đường; khi đã gần mục tiêu
 * (dist <= reach + COMMIT_PAD) hoặc gần W thì lao thẳng vào `t`.
 */
export function assassinApproachDir(units: Unit[], u: Unit, t: Unit, dist: number, reach: number): { x: number; y: number } {
  const toT = { x: (t.x - u.x) / dist, y: (t.y - u.y) / dist };

  // Cụm địch quanh mục tiêu: tâm dọc (ey) và nửa bề rộng dọc (extent)
  let sumY = 0;
  let cnt = 0;
  for (const e of units) {
    if (!e.alive || e.team === u.team) continue;
    if (e.id === t.id || Math.hypot(e.x - t.x, e.y - t.y) <= CLUSTER_RADIUS) {
      sumY += e.y;
      cnt++;
    }
  }
  const ey = cnt > 0 ? sumY / cnt : t.y;
  let extent = 0;
  for (const e of units) {
    if (!e.alive || e.team === u.team) continue;
    if (e.id === t.id || Math.hypot(e.x - t.x, e.y - t.y) <= CLUSTER_RADIUS) extent = Math.max(extent, Math.abs(e.y - ey));
  }

  // Bọc về phía MỤC TIÊU đang đứng so với tâm cụm (đánh vào mép cụm, không chui xuyên cụm); mục tiêu ở giữa cụm thì theo phía sát thủ đang đứng, gần thẳng hàng nữa thì theo chẵn/lẻ id
  const tSide = Math.abs(t.y - ey) >= 10 ? (t.y > ey ? 1 : -1) : 0;
  const side = tSide !== 0 ? tSide : Math.abs(u.y - ey) < 10 ? (u.id % 2 === 0 ? 1 : -1) : u.y > ey ? 1 : -1;
  const wy = clamp(ey + side * (extent + FLANK_MARGIN), ARENA_MIN_Y + u.size, ARENA_MAX_Y - u.size);
  const wx = t.x + (t.x >= u.x ? 1 : -1) * BEHIND_X;
  const dW = Math.hypot(wx - u.x, wy - u.y);

  if (dist <= reach + COMMIT_PAD || dW <= WAYPOINT_ARRIVE) return toT;

  let hx = (wx - u.x) / dW;
  let hy = (wy - u.y) / dW;
  // Né các địch khác (không phải mục tiêu) đang chắn đường
  for (const e of units) {
    if (!e.alive || e.team === u.team || e.id === t.id) continue;
    const d = Math.hypot(u.x - e.x, u.y - e.y);
    if (d > 0.001 && d < AVOID_RADIUS) {
      const push = (1 - d / AVOID_RADIUS) * AVOID_WEIGHT;
      hx += ((u.x - e.x) / d) * push;
      hy += ((u.y - e.y) / d) * push;
    }
  }
  const len = Math.hypot(hx, hy) || 1;
  return { x: hx / len, y: hy / len };
}
