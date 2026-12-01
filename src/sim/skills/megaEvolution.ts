import type { Unit } from '../types';
import type { SkillHost } from './skillTypes';

/** Tiến hóa Mega khi máu <= 65% maxHp (Charizard, Rayquaza). */
const MEGA_TRIGGER_HP_FRAC = 0.65;
/** Thời gian gồng năng lượng (giây): đứng yên, miễn khống chế, miễn 100% sát thương (xem `mitigate` trong combat.ts). */
const MEGA_CHARGE_SECONDS = 2.0;

/** Mức tăng chỉ số khi bộc phát thành Mega; mỗi tướng có bộ số riêng. Tướng không có trong bảng thì không biến hình. */
interface MegaBoost {
  attackMul: number; // nhân physicalAttack và magicAttack (làm tròn)
  defenseBonus: number; // cộng vào armor và magicDefense
  attackSpeedMul: number; // nhân attackSpeed
  critBonus: number; // cộng vào critRate (tối đa 1)
  moveSpeedBonus: number; // cộng vào moveSpeed
}

const MEGA_BOOSTS: Record<string, MegaBoost> = {
  charizard: { attackMul: 1.35, defenseBonus: 3, attackSpeedMul: 1.15, critBonus: 0.1, moveSpeedBonus: 4 },
  rayquaza: { attackMul: 1.35, defenseBonus: 3, attackSpeedMul: 1.2, critBonus: 0.15, moveSpeedBonus: 6 },
};

/**
 * Tiến hóa Mega (không phải chiêu trong units.json nên không nằm trong SkillModule/BY_ID, sim gọi trực tiếp mỗi tick):
 * 3 bước theo thứ tự. (1) Máu <= 65% và chưa Mega: bắt đầu gồng, hủy chiêu đang tụ lực, xóa khống chế, phát castEvent 'mega_charging'.
 * (2) Hết thời gian gồng: đặt isMega, áp MegaBoost, phát castEvent 'mega_evolution'. (3) Còn đang gồng: xóa khống chế mỗi tick.
 * Trả true nếu quân đang gồng (sim phải bỏ qua phần còn lại của tick: không di chuyển, không đánh, không tung chiêu).
 */
export function updateMegaEvolution(host: SkillHost, u: Unit, nowSec: number): boolean {
  const boost = MEGA_BOOSTS[u.defId];
  if (!boost) return false;

  if (!u.isMega && !u.megaTransformingUntil && u.hp <= u.maxHp * MEGA_TRIGGER_HP_FRAC) {
    u.megaTransformStart = nowSec;
    u.megaTransformingUntil = nowSec + MEGA_CHARGE_SECONDS;
    u.chargingSkill = undefined;
    u.effects = [];
    host.castEvents.push({
      casterId: u.id,
      skillId: 'mega_charging',
      skillName: 'Mega Awakening!',
      x1: u.x,
      y1: u.y,
      x2: u.x,
      y2: u.y,
      radius: 40,
      chargeDuration: MEGA_CHARGE_SECONDS,
      time: nowSec,
    });
  }

  if (u.megaTransformingUntil && nowSec >= u.megaTransformingUntil) {
    u.megaTransformingUntil = undefined;
    u.megaTransformStart = undefined;
    u.isMega = true;
    u.stats.physicalAttack = Math.round(u.stats.physicalAttack * boost.attackMul);
    u.stats.magicAttack = Math.round(u.stats.magicAttack * boost.attackMul);
    u.stats.armor += boost.defenseBonus;
    u.stats.magicDefense += boost.defenseBonus;
    u.stats.attackSpeed = Number((u.stats.attackSpeed * boost.attackSpeedMul).toFixed(2));
    u.stats.critRate = Math.min(1, u.stats.critRate + boost.critBonus);
    u.stats.moveSpeed += boost.moveSpeedBonus;
    host.castEvents.push({
      casterId: u.id,
      skillId: 'mega_evolution',
      skillName: 'Mega Evolution!',
      x1: u.x,
      y1: u.y,
      x2: u.x,
      y2: u.y,
      radius: 50,
      time: nowSec,
    });
  }

  if (u.megaTransformingUntil && nowSec < u.megaTransformingUntil) {
    u.effects = [];
    return true;
  }
  return false;
}
