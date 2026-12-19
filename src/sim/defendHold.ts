/**
 * LÙI-GIỮ của kế hoạch đội 'defend' (B23 [2b]). Lớp THUẦN: không rng, không trạng thái, không import class Sim.
 * Quyết định: KHÔNG thêm luật đi riêng cho pha giao tranh. Chỉ thay luật TIẾN QUÂN (ngoài tầm): khi đội ở 'defend'
 * và địch còn xa thì quân lùi/đi về ĐIỂM THỦ (cổ chai, defense.ts) rồi đứng chờ; địch vào gần thì trả về luật cũ
 * (`engage`) nên giao tranh, orbit/kiting, giữ hàng, né thiên thạch... chạy y nguyên.
 * Phản công ([2c], Phiên 293): khi địch lọt vào vùng quanh điểm thủ mà lực lượng tại chỗ của ta vượt trội (`defendCounterReady`), cả đội bỏ giữ chỗ trong DEFEND_COUNTER_SEC giây (Sim giữ mốc `defendCounterUntil`) để tiến đánh theo luật tiến quân cũ.
 */

import { isFrontline } from './tactics';
import type { Obstacle, Unit } from './types';

/** Công tắc: false = 'defend' lại chỉ là nhãn như trước [2b]. */
export const ENABLE_DEFEND_HOLD = true;
/** Quân đã trong bán kính này quanh mốc thủ hậu tuyến thì đứng chờ. */
export const DEFEND_HOLD_RADIUS = 45;
/** Địch cách <= tầm đánh + mức này thì thôi giữ chỗ và vào luật tiến quân/giao tranh thường. */
export const DEFEND_ENGAGE_MARGIN = 60;

/** Công tắc: false = mọi quân đứng ở điểm thủ chung. */
export const ENABLE_DEFEND_FRONT = true;
/** Tiền tuyến (`isFrontline`) đứng tại/chớm cửa cổ chai (lệch nhẹ về phía địch), hậu tuyến đứng lùi sau cổ chai để bắn qua đầu tiền tuyến. */
export const DEFEND_FRONT_OFFSET = 15;
/** Hậu tuyến đứng lùi về phía sân nhà so với điểm thủ (px). */
export const DEFEND_BACK_OFFSET = -45;
/** Bán kính đứng chờ của tiền tuyến quanh cửa cổ chai. */
export const DEFEND_FRONT_HOLD_RADIUS = 30;

/** Đệm (px) ngoài bán kính đá/địa hình + nửa size khi kiểm mốc lệch có rơi sát địa hình không. */
export const DEFEND_FRONT_TERRAIN_PAD = 8;
/** Các độ lệch thử theo thứ tự (px): mốc bị địa hình chắn thì thử độ lệch ngắn hơn, hết cả thì đứng đúng điểm thủ. */
const DEFEND_FRONT_STEPS = [DEFEND_FRONT_OFFSET, 0];
const DEFEND_BACK_STEPS = [DEFEND_BACK_OFFSET, -25];

/**
 * Mốc thủ theo vai trò quanh điểm thủ `point`:
 * - Tiền tuyến (`isFrontline`): giữ ngay cửa cổ chai (`DEFEND_FRONT_OFFSET` về phía sân địch), dàn nhẹ theo chiều dọc để chắn cửa mà không chồng lên nhau.
 * - Hậu tuyến: lùi sau cổ chai (`DEFEND_BACK_OFFSET` về phía sân nhà) và dàn hàng dọc để tránh ăn trọn chiêu AoE vào một điểm.
 * Dùng hướng trục X cố định theo phe (`team === 0 ? 1 : -1`) nên không bị lật đội hình khi sát thủ địch bọc hậu.
 * Mốc bị địa hình/đá cứng (`obstacles`) chắn thì thử độ lệch ngắn hơn (hoặc bỏ lệch dọc), hết thì trả `null` (dùng điểm thủ chung).
 */
export function defendRoleAnchor(
  u: Unit,
  point: { x: number; y: number },
  obstacles: ReadonlyArray<Obstacle>,
  nowSec: number,
): { x: number; y: number } | null {
  if (!ENABLE_DEFEND_FRONT) return null;
  const fwd = u.team === 0 ? 1 : -1;
  const front = isFrontline(u);
  const steps = front ? DEFEND_FRONT_STEPS : DEFEND_BACK_STEPS;
  const ySpread = front ? ((u.id % 3) - 1) * 20 : ((u.id % 5) - 2) * 28;
  for (const off of steps) {
    for (const dy of ySpread !== 0 ? [ySpread, 0] : [0]) {
      const ax = point.x + fwd * off;
      const ay = point.y + dy;
      let blocked = false;
      for (const o of obstacles) {
        if (nowSec < o.solidAt) continue;
        if (Math.hypot(o.x - ax, o.y - ay) < o.r + u.size / 2 + DEFEND_FRONT_TERRAIN_PAD) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x: ax, y: ay };
    }
  }
  return null;
}

/** Giữ tương thích chữ ký cũ nếu có nơi gọi ngoài `sim.ts`. */
export function defendFrontAnchor(
  u: Unit,
  point: { x: number; y: number },
  _tx: number,
  _ty: number,
  obstacles: ReadonlyArray<Obstacle>,
  nowSec: number,
): { x: number; y: number } | null {
  return isFrontline(u) ? defendRoleAnchor(u, point, obstacles, nowSec) : null;
}

export type DefendHoldMode = 'engage' | 'stay' | 'go';

/**
 * Chế độ của một quân đang ở nhánh TIẾN QUÂN (địch ngoài tầm) khi đội đang 'defend' và có điểm thủ `point`.
 * - 'engage': địch trong `reach + DEFEND_ENGAGE_MARGIN` -> bỏ giữ chỗ, dùng luật tiến quân cũ.
 * - 'stay': đã trong DEFEND_HOLD_RADIUS quanh điểm thủ -> đứng yên chờ.
 * - 'go': còn xa điểm thủ -> đi/lùi về đó.
 * `enemyDist` = khoảng cách tới mục tiêu hiện tại, `reach` = tầm đánh + nửa size hai bên (cùng định nghĩa `step()`).
 * Không có hysteresis: địch lùi ra ngoài margin thì quân quay về điểm thủ (chủ ý, hành vi thủ).
 */
export function defendHoldMode(ux: number, uy: number, point: { x: number; y: number }, enemyDist: number, reach: number, holdRadius = DEFEND_HOLD_RADIUS): DefendHoldMode {
  if (!ENABLE_DEFEND_HOLD || enemyDist <= reach + DEFEND_ENGAGE_MARGIN) return 'engage';
  return Math.hypot(point.x - ux, point.y - uy) <= holdRadius ? 'stay' : 'go';
}

/** Công tắc phản công ([2c]): false = đội thủ chỉ chờ, không bao giờ chủ động xuất kích. */
export const ENABLE_DEFEND_COUNTER = true;
/** Vùng (bán kính px quanh điểm thủ) dùng để so sánh lực lượng tại chỗ (đủ rộng để thấy đội hình địch đang kéo tới, tránh xuất kích vì 1 quân tiên phong). */
export const DEFEND_COUNTER_RADIUS = 380;
/** Máu tổng của ta trong vùng phải >= máu tổng địch trong vùng x hệ số này mới xuất kích (> 1 = cần vượt trội rõ, tránh xuất kích khi cân bằng). */
export const DEFEND_COUNTER_RATIO = 1.45;
/** Thời gian cả đội bỏ giữ chỗ sau khi xuất kích (giây); hết thì đánh giá lại, nếu hết vượt trội thì quân quay về điểm thủ. */
export const DEFEND_COUNTER_SEC = 4;

/**
 * Có nên PHẢN CÔNG không: có địch trong DEFEND_COUNTER_RADIUS quanh điểm thủ (địch đã lọt vào vùng thủ, với tổng máu >= 25% máu ta để tránh xuất kích vì 1 quân tiên phong)
 * VÀ tổng máu quân ta trong cùng vùng >= tổng máu địch trong vùng x DEFEND_COUNTER_RATIO. Thuần hàm của vị trí/máu, không rng.
 */
export function defendCounterReady(team: number, point: { x: number; y: number }, units: readonly Unit[]): boolean {
  if (!ENABLE_DEFEND_COUNTER) return false;
  const r2 = DEFEND_COUNTER_RADIUS * DEFEND_COUNTER_RADIUS;
  let ownHp = 0;
  let enemyHp = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (!u.alive) continue;
    const dx = u.x - point.x;
    const dy = u.y - point.y;
    if (dx * dx + dy * dy > r2) continue;
    if (u.team === team) ownHp += Math.max(0, u.hp);
    else enemyHp += Math.max(0, u.hp);
  }
  return enemyHp > 0 && enemyHp >= ownHp * 0.25 && ownHp >= enemyHp * DEFEND_COUNTER_RATIO;
}
