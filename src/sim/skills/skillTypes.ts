import type { ChargingSkill, MeteorEvent, Obstacle, SkillCastEvent, SkillDef, TimeStopState, Unit } from '../types';

/**
 * Phần của `Sim` mà các chiêu được phép dùng. Chiêu chỉ nói chuyện với sim qua giao diện này
 * (không import class Sim) nên không vòng phụ thuộc và dễ test bằng sim giả.
 */
export interface SkillHost {
  units: Unit[];
  castEvents: SkillCastEvent[];
  meteors?: MeteorEvent[];
  /** Bật true khi có đòn trúng (phục vụ SFX/rung). */
  hitOccurred: boolean;
  /** Số ngẫu nhiên [0,1) từ RNG có seed của sim (giữ replay tất định). */
  random(): number;
  /** Số ngẫu nhiên [0,1) từ luồng rng RIÊNG cho né đòn (dùng qua `dodgeAttack` trong combat.ts, không gọi trực tiếp). */
  dodgeRandom(): number;
  /** Hất văng có kiểm tra va đá (xem Sim.knockback). */
  knockback(tgt: Unit, ux: number, uy: number, dist: number, nowSec: number): void;
  killUnit(target: Unit, time: number): void;
  nearestEnemy(u: Unit): Unit | null;
  /** Danh sách địch còn sống mà `u` nhìn thấy được (tính bụi cỏ `canSee`). */
  visibleEnemies(u: Unit, nowSec: number): Unit[];
  obstacleCount(): number;
  addObstacle(o: Omit<Obstacle, 'id'>): void;
  timeStop?: TimeStopState;
}

/**
 * Một chiêu thức = một module.
 * - `tryCast`: được gọi khi đủ mana + hết hồi chiêu. Trả true nếu chiêu đã tung (sim dừng xét chiêu khác trong tick này), false nếu điều kiện chiến thuật chưa thỏa.
 * - `resolve` (tùy chọn): chiêu có pha tụ lực/lao tới (`chargingSkill`); gọi khi hết tụ lực để áp sát thương/hiệu ứng.
 */
export interface SkillModule {
  id: string;
  tryCast(host: SkillHost, caster: Unit, sk: SkillDef, nowSec: number): boolean;
  resolve?(host: SkillHost, caster: Unit, cs: ChargingSkill, nowSec: number): void;
}

/** Trừ mana của chiêu và đặt hồi chiêu (đã giảm theo cooldownReduction, tối đa 75%). */
export function spendSkillCost(u: Unit, sk: SkillDef) {
  const cdr = Math.min(0.75, Math.max(0, u.stats.cooldownReduction));
  u.mana = Math.max(0, u.mana - sk.manaCost);
  u.skillCds = u.skillCds || {};
  u.skillCds[sk.id] = sk.cooldown * (1 - cdr);
}
