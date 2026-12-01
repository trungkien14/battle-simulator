import type React from 'react';
import type { SkillCastEvent } from '../../sim/types';

/**
 * Dữ liệu BattleCanvas đưa cho mỗi hàm vẽ VFX chiêu thức trong một khung hình.
 * `age` = giây kể từ lúc tung chiêu, `maxAge` = thời gian sống của VFX (xem castLifetime.ts),
 * `fade` = sin(age/maxAge * PI) (0 -> 1 -> 0), `now` = đồng hồ thật (giây) cho chuyển động lặp,
 * `keyBase` = phần khoá React ổn định theo (người tung, tick phát chiêu); mỗi VFX ghép thêm tiền tố riêng của nó.
 */
export interface CastVfxContext {
  ev: SkillCastEvent;
  age: number;
  maxAge: number;
  fade: number;
  now: number;
  keyBase: string;
}

/** Hàm vẽ VFX của MỘT chiêu: trả về cây node Skia (hoặc null nếu không vẽ gì ở khung này). */
export type CastVfxRenderer = (ctx: CastVfxContext) => React.ReactElement | null;
