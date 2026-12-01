import { clampX, clampY } from '../arena';
import { cutSkillVfx, KYUREM_CHARGE_TIME_REDUCTION } from '../combat';
import { applyKyuremAoe } from './kyuremAoe';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/** Thời gian tụ lực gốc (giây) trước khi áp `KYUREM_CHARGE_TIME_REDUCTION`. */
const FREEZE_SHOCK_BASE_CHARGE = 0.95;
const FREEZE_SHOCK_RADIUS = 55;
const FREEZE_SHOCK_STUN_CHANCE = 0.4;
const FREEZE_SHOCK_STUN_DUR = 2;

/**
 * Freeze Shock (Black Kyurem): tụ năng lượng băng điện 0.45s rồi lao vào địch gần nhất trong tầm,
 * tạo vụ nổ băng giá AOE bán kính 55px, 40% khả năng đóng băng (stun 2s).
 */
export const freezeShock: SkillModule = {
  id: 'freeze_shock',
  tryCast(host, u, sk, nowSec) {
    const target = host.nearestEnemy(u);
    if (!target || Math.hypot(target.x - u.x, target.y - u.y) > sk.range) return false;

    const dx = target.x - u.x;
    const dy = target.y - u.y;
    const dist = Math.hypot(dx, dy) || 1;
    const stopDist = Math.max(0, dist - target.size / 2 - 2);
    const destX = clampX(u.x + (dx / dist) * stopDist, u.size);
    const destY = clampY(u.y + (dy / dist) * stopDist, u.size);
    const chargeDuration = FREEZE_SHOCK_BASE_CHARGE * (1 - KYUREM_CHARGE_TIME_REDUCTION);

    u.chargingSkill = {
      skillId: sk.id,
      name: sk.name,
      x1: u.x,
      y1: u.y,
      x2: destX,
      y2: destY,
      remaining: chargeDuration,
      duration: chargeDuration,
      multiplier: sk.multiplier,
    };
    spendSkillCost(u, sk);

    host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: u.x,
      y1: u.y,
      x2: destX,
      y2: destY,
      radius: FREEZE_SHOCK_RADIUS,
      time: nowSec,
      chargeDuration,
    });
    return true;
  },

  resolve(host, u, cs, nowSec) {
    u.x = clampX(cs.x2, u.size);
    u.y = clampY(cs.y2, u.size);
    const targets = host.units.filter(
      (e) => e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= FREEZE_SHOCK_RADIUS + e.size / 2,
    );
    const anyHit = applyKyuremAoe(host, u, targets, cs.multiplier, FREEZE_SHOCK_STUN_CHANCE, FREEZE_SHOCK_STUN_DUR, nowSec);
    if (targets.length > 0 && !anyHit) cutSkillVfx(host, u, cs.skillId, nowSec);
  },
};
