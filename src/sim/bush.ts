import { WORLD } from './types';
import type { Unit } from './types';

/** Công tắc biên dịch cho cơ chế bụi cỏ (B20). Tắt = không sinh bụi và bỏ qua mọi logic bụi. */
export const ENABLE_BUSH = true;

/** Thời gian bị lộ (giây sim) khi đánh thường hoặc tung chiêu từ trong bụi. */
export const BUSH_REVEAL_SEC = 0.6;

/** Kích thước ô lưới tra cứu bụi O(1) mỗi tick. */
const BUSH_GRID_CELL = 64;
const BUSH_GRID_COLS = Math.ceil(WORLD.w / BUSH_GRID_CELL);
const BUSH_GRID_ROWS = Math.ceil(WORLD.h / BUSH_GRID_CELL);

/** Số cụm bụi tối thiểu và tối đa trên MỖI bên sân (random độc lập hai bên). */
export const BUSH_MIN_COUNT = 5;
export const BUSH_MAX_COUNT = 7;
/** Nhân số cụm theo diện tích sân so với khung nhìn gốc (360): sân cao hơn thì nhiều bụi hơn để mật độ không loãng. Không đổi số lần gọi rng. */
const BUSH_AREA_SCALE = WORLD.h / WORLD.viewH;

/** Bán kính một cụm bụi (px thế giới). */
export const BUSH_RADIUS_MIN = 40;
export const BUSH_RADIUS_MAX = 56;

/** Khoảng hở tối thiểu giữa mép 2 cụm bụi để tách vùng tầm nhìn riêng biệt. */
export const BUSH_MIN_GAP = 14;

/** Lề an toàn khỏi mép sân và dải đường đất giữa (không đè đường). */
export const BUSH_EDGE_MARGIN = 18;
export const BUSH_ROAD_MARGIN = 12;

/** Số lần thử tối đa khi gieo cụm bụi để không lặp vô hạn. */
export const BUSH_MAX_ATTEMPTS = 100;

export interface Bush {
  id: number;
  x: number;
  y: number;
  r: number;
}

const ROAD_L = WORLD.wallX - WORLD.wallW / 2;
const ROAD_R = WORLD.wallX + WORLD.wallW / 2;

/**
 * Sinh ngẫu nhiên `BUSH_MIN_COUNT`–`BUSH_MAX_COUNT` (5–7, rồi nhân `BUSH_AREA_SCALE`) cụm bụi cho MỖI bên sân (không đối xứng), tránh đè đường giữa và các bụi khác.
 * Khi `corridor = true` (bố cục `forest_path`), ưu tiên đặt 2 hàng bụi (trên + dưới) kéo từ dải giữa ra phía sau.
 * Hàm thuần: nhận RNG riêng từ Sim để không làm lệch chuỗi RNG chính của trận đấu.
 */
export function generateRandomBushes(rng: () => number, corridor = false): Bush[] {
  if (!ENABLE_BUSH) return [];
  const result: Bush[] = [];
  let nextId = 1;
  const minYBase = BUSH_EDGE_MARGIN;
  const maxYBase = WORLD.h - BUSH_EDGE_MARGIN;

  for (const [teamIdx, [boundL, boundR]] of (
    [
      [BUSH_EDGE_MARGIN, ROAD_L - BUSH_ROAD_MARGIN],
      [ROAD_R + BUSH_ROAD_MARGIN, WORLD.w - BUSH_EDGE_MARGIN],
    ] as const
  ).entries()) {
    let placed = 0;
    if (corridor) {
      for (const top of [true, false]) {
        let r = Math.round(BUSH_RADIUS_MIN + rng() * (BUSH_RADIUS_MAX - BUSH_RADIUS_MIN));
        let x = teamIdx === 0 ? ROAD_L - BUSH_ROAD_MARGIN - r : ROAD_R + BUSH_ROAD_MARGIN + r;
        const n = 3 + Math.floor(rng() * 2);
        for (let i = 0; i < n; i++) {
          const y = Math.round(top ? minYBase + r + rng() * 20 : maxYBase - r - rng() * 20);
          if (x - r >= boundL && x + r <= boundR) {
            result.push({ id: nextId++, x: Math.round(x), y, r });
            placed++;
          }
          const nr = Math.round(BUSH_RADIUS_MIN + rng() * (BUSH_RADIUS_MAX - BUSH_RADIUS_MIN));
          x += (teamIdx === 0 ? -1 : 1) * (r + nr + BUSH_MIN_GAP + rng() * 12);
          r = nr;
        }
      }
    }
    const targetCount = Math.max(
      placed,
      Math.round((BUSH_MIN_COUNT + Math.floor(rng() * (BUSH_MAX_COUNT - BUSH_MIN_COUNT + 1))) * BUSH_AREA_SCALE),
    );

    for (let attempt = 0; attempt < BUSH_MAX_ATTEMPTS && placed < targetCount; attempt++) {
      const r = Math.round(BUSH_RADIUS_MIN + rng() * (BUSH_RADIUS_MAX - BUSH_RADIUS_MIN));
      const minX = boundL + r;
      const maxX = boundR - r;
      const minY = minYBase + r;
      const maxY = maxYBase - r;
      if (maxX <= minX || maxY <= minY) continue;

      const x = Math.round(minX + rng() * (maxX - minX));
      const y = Math.round(minY + rng() * (maxY - minY));

      let overlaps = false;
      for (const b of result) {
        if (Math.hypot(x - b.x, y - b.y) < r + b.r + BUSH_MIN_GAP) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      result.push({ id: nextId++, x, y, r });
      placed++;
    }
  }

  return result;
}

export interface BushGrid {
  cells: (Bush[] | undefined)[];
}

/** Dựng lưới tĩnh tra bụi O(1) mỗi khi danh sách bụi thay đổi. */
export function buildBushGrid(bushes: readonly Bush[]): BushGrid {
  const cells: (Bush[] | undefined)[] = new Array(BUSH_GRID_COLS * BUSH_GRID_ROWS);
  for (const b of bushes) {
    const x0 = Math.max(0, Math.floor((b.x - b.r) / BUSH_GRID_CELL));
    const x1 = Math.min(BUSH_GRID_COLS - 1, Math.floor((b.x + b.r) / BUSH_GRID_CELL));
    const y0 = Math.max(0, Math.floor((b.y - b.r) / BUSH_GRID_CELL));
    const y1 = Math.min(BUSH_GRID_ROWS - 1, Math.floor((b.y + b.r) / BUSH_GRID_CELL));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const idx = cy * BUSH_GRID_COLS + cx;
        (cells[idx] ??= []).push(b);
      }
    }
  }
  return { cells };
}

/** Tra cụm bụi chứa `(x, y)` trong O(1) qua lưới; trả `undefined` nếu không nằm trong bụi nào. */
export function findBushAt(grid: BushGrid, x: number, y: number): number | undefined {
  const cx = Math.max(0, Math.min(BUSH_GRID_COLS - 1, Math.floor(x / BUSH_GRID_CELL)));
  const cy = Math.max(0, Math.min(BUSH_GRID_ROWS - 1, Math.floor(y / BUSH_GRID_CELL)));
  const list = grid.cells[cy * BUSH_GRID_COLS + cx];
  if (!list) return undefined;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy <= b.r * b.r) return b.id;
  }
  return undefined;
}

/** Quân đang ẩn trong bụi (ở trong bụi và không trong thời gian bị lộ). */
export function isStealthed(u: Unit, nowSec: number): boolean {
  return u.bushId !== undefined && !(u.revealUntil !== undefined && nowSec < u.revealUntil);
}

/** `viewer` có nhìn thấy `target` không: đồng đội luôn thấy; trong bụi ẩn chỉ thấy khi cùng bụi hoặc đang lộ. */
export function canSee(viewer: Unit, target: Unit, nowSec: number): boolean {
  if (viewer.team === target.team) return true;
  if (!isStealthed(target, nowSec)) return true;
  return viewer.bushId === target.bushId;
}

/** Tìm cụm bụi gần `(x, y)` nhất (dùng khi fallback không thấy địch nào). */
export function nearestBush(bushes: readonly Bush[], x: number, y: number): Bush | null {
  let best: Bush | null = null;
  let bd2 = Infinity;
  for (let i = 0; i < bushes.length; i++) {
    const b = bushes[i];
    const dx = b.x - x;
    const dy = b.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bd2) {
      bd2 = d2;
      best = b;
    }
  }
  return best;
}

/** Khoảng cách tối đa (px) sát thủ chịu đi tìm bụi gần nhất khi chờ `assassinStrike`. */
export const ASSASSIN_BUSH_SEEK_DIST = 240;

/**
 * Tìm bụi gần nhất để sát thủ nép vào khi chờ `assassinStrike` (B20.4).
 * Chỉ chọn bụi nằm trong `ASSASSIN_BUSH_SEEK_DIST` và không vượt quá đường giữ `holdDist - slack` về phía mục tiêu.
 */
export function assassinWaitBush(
  u: Unit,
  target: Unit,
  holdDist: number,
  bushes: readonly Bush[],
  slack: number,
): Bush | null {
  const b = nearestBush(bushes, u.x, u.y);
  if (!b) return null;
  if (Math.hypot(b.x - u.x, b.y - u.y) > ASSASSIN_BUSH_SEEK_DIST) return null;
  if (Math.hypot(b.x - target.x, b.y - target.y) < holdDist - slack) return null;
  return b;
}
