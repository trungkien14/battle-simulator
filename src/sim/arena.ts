import { WORLD } from './types';

/** Kẹp v vào đoạn [lo, hi]. */
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Giới hạn biên an toàn trên trục Y để nhân vật, thanh máu (HP bar) không bị khuất bởi hàng cây trên/dưới và các thanh UI (Minimap, Status Pill, Nút điều khiển) */
export const ARENA_MIN_Y = 46;
export const ARENA_MAX_Y = WORLD.h - 32;

/** Vùng đệm sát mép trên/dưới (px): chỉ kích hoạt khi thực sự tiệm cận biên (18px) để chống chạm tường, không hút quân giữa sân */
export const EDGE_ZONE = 18;

/** Trả về lực hướng vào giữa theo trục Y: chỉ phát sinh khi sát mép biên (dưới 18px). */
export function edgeInward(y: number): number {
  if (y < ARENA_MIN_Y + EDGE_ZONE) return Math.min(1, (ARENA_MIN_Y + EDGE_ZONE - y) / EDGE_ZONE);
  if (y > ARENA_MAX_Y - EDGE_ZONE) return -Math.min(1, (y - (ARENA_MAX_Y - EDGE_ZONE)) / EDGE_ZONE);
  return 0;
}

/** Kẹp tọa độ X của quân kích thước `size` vào trong sân (không tràn mép trái/phải). */
export const clampX = (x: number, size = 26) => clamp(x, size / 2, WORLD.w - size / 2);
/** Kẹp tọa độ Y của quân kích thước `size` vào vùng an toàn [ARENA_MIN_Y, ARENA_MAX_Y]. */
export const clampY = (y: number, size = 26) => clamp(y, Math.max(size / 2, ARENA_MIN_Y), Math.min(WORLD.h - size / 2, ARENA_MAX_Y));

/** Khoảng cách từ điểm P đến đoạn thẳng AB (chiếu P lên AB, kẹp tham số t vào [0,1]) */
export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
}
