import { applyDebuff, blockedByProtect, cutSkillVfx, dodgeAttack, isDragonDanceActive, mitigate } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { boostOutgoing } from '../passives';
import { chainCcFactor } from '../tactics';
import type { Unit } from '../types';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/** Hệ số sát thương cuối (sau trừ giáp) của Dragon Claw: 1.15 = +15% (cân bằng, chỉnh tại đây). */
export const DRAGON_CLAW_DAMAGE_BOOST = 1.15;

/**
 * Dragon Claw (Charizard): vuốt rồng đơn mục tiêu vào địch GẦN NHẤT trong `sk.range` (+ nửa kích thước hai bên).
 * Sát thương = (công vật lý [x1.4 nếu Dragon Dance] * multiplier * critDamage - giáp), choáng 0.4s. Khiên Protect chặn trọn đòn.
 * Đặt `clawUntil` để sprite phát animation lao tới cào xé 0.45s.
 */
export const dragonClaw: SkillModule = {
  id: 'dragon_claw',
  tryCast(host, u, sk, nowSec) {
    const nearby = host.units.filter(
      (e) => e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2
    );
    if (nearby.length < 1) return false;
    // Khống chế dây chuyền (tactics.ts chainCcFactor): chấm = khoảng cách x hệ số ưu tiên kẻ đang bị nhắm (hệ số 1 khi không ai bị nhắm = vẫn địch gần nhất như cũ)
    const ccScore = (e: Unit) => Math.hypot(e.x - u.x, e.y - u.y) * chainCcFactor(u, e, host.units);
    nearby.sort((a, b) => ccScore(a) - ccScore(b));
    const tgt = nearby[0];
    spendSkillCost(u, sk);
    u.clawUntil = nowSec + 0.45;

    const dodged = dodgeAttack(host, tgt, nowSec);
    if (!dodged && !blockedByProtect(tgt, nowSec, PROTECT_SKILL_COST)) {
      const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
      const atk = u.stats.physicalAttack * (isDragonDanceActive(u, nowSec) ? 1.4 : 1.0);
      const dmg = mitigate(tgt, boostOutgoing(u, Math.max(1, Math.round((atk * sk.multiplier * u.stats.critDamage - effArmor) * DRAGON_CLAW_DAMAGE_BOOST))));
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.35;
      applyDebuff(tgt, 'stun', 0.4);
      host.hitOccurred = true;
      if (tgt.hp <= 0) host.killUnit(tgt, nowSec);
    }

    host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: u.x,
      y1: u.y,
      x2: tgt.x,
      y2: tgt.y,
      radius: 24,
      time: nowSec,
    });
    if (dodged) cutSkillVfx(host, u, sk.id, nowSec); // trượt: không vẽ vết cào trúng đòn (chữ "Né!" đã hiện)
    return true;
  },
};
