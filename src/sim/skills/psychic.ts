import { applyDebuff, blockedByProtect, cutSkillVfx, dodgeAttack, mitigate } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { boostOutgoing } from '../passives';
import { chainCcFactor } from '../tactics';
import type { Unit } from '../types';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/**
 * Psychic (Cresselia): sóng tâm linh đơn mục tiêu vào địch trong tầm `sk.range`,
 * gây sát thương phép và làm chậm 35% trong 1.5s.
 */
export const psychic: SkillModule = {
  id: 'psychic',
  tryCast(host, u, sk, nowSec) {
    const nearby = host.visibleEnemies(u, nowSec).filter(
      (e) => Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2,
    );
    if (nearby.length < 1) return false;

    const score = (e: Unit) => Math.hypot(e.x - u.x, e.y - u.y) * chainCcFactor(u, e, host.units);
    nearby.sort((a, b) => score(a) - score(b));
    const tgt = nearby[0];
    spendSkillCost(u, sk);

    const dodged = dodgeAttack(host, tgt, nowSec);
    if (!dodged && !blockedByProtect(tgt, nowSec, PROTECT_SKILL_COST)) {
      const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, u.stats.magicPierce)));
      const dmg = mitigate(tgt, boostOutgoing(u, Math.max(1, Math.round(u.stats.magicAttack * sk.multiplier - effMDef))));
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.25;
      applyDebuff(tgt, 'slow', 1.5, 0.35);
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
      radius: 34,
      time: nowSec,
    });
    if (dodged) cutSkillVfx(host, u, sk.id, nowSec);
    return true;
  },
};
