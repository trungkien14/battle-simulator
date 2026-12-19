import { blockedByProtect, cutSkillVfx, dodgeAttack, isSacredSwordActive, mitigate, SACRED_SWORD_ATK_MULT } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { boostOutgoing, justiceHeartPhysicalMult } from '../passives';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/** Secret Sword (Keldeo): bỏ qua thêm 35% giáp của mục tiêu (tính lên giáp vật lý). */
const SECRET_SWORD_ARMOR_IGNORE = 0.35;

/**
 * Secret Sword (Keldeo): chém kiếm cận/tầm trung vào địch gần nhất trong `sk.range`,
 * tính sát thương lên giáp (thay vì kháng phép) và bỏ qua một phần giáp.
 */
export const secretSword: SkillModule = {
  id: 'secret_sword',
  tryCast(host, u, sk, nowSec) {
    const nearby = host.visibleEnemies(u, nowSec).filter(
      (e) => Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2,
    );
    if (nearby.length < 1) return false;
    nearby.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
    const tgt = nearby[0];

    spendSkillCost(u, sk);

    const dodged = dodgeAttack(host, tgt, nowSec);
    if (!dodged && !blockedByProtect(tgt, nowSec, PROTECT_SKILL_COST)) {
      const pierce = Math.min(1, u.stats.armorPierce + SECRET_SWORD_ARMOR_IGNORE);
      const effArmor = Math.max(0, tgt.stats.armor * (1 - pierce));
      const atk = u.stats.physicalAttack * justiceHeartPhysicalMult(u) * (isSacredSwordActive(u, nowSec) ? SACRED_SWORD_ATK_MULT : 1);
      const raw = Math.max(1, Math.round(atk * sk.multiplier - effArmor));
      const dmg = mitigate(tgt, boostOutgoing(u, raw));
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.35;
      host.hitOccurred = true;
      if (tgt.hp <= 0) host.killUnit(tgt, nowSec);
      if (u.stats.lifeSteal > 0 && dmg > 0) {
        u.hp = Math.min(u.maxHp, u.hp + dmg * u.stats.lifeSteal);
      }
    }

    host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: u.x,
      y1: u.y,
      x2: tgt.x,
      y2: tgt.y,
      radius: 26,
      time: nowSec,
    });
    if (dodged) cutSkillVfx(host, u, sk.id, nowSec);
    return true;
  },
};
