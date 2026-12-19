import { distToSegment } from '../arena';
import { blockedByProtect, cutSkillVfx, dodgeAttack, isSacredSwordActive, mitigate, SACRED_SWORD_ATK_MULT } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { boostOutgoing, justiceHeartPhysicalMult } from '../passives';
import { getUnitMouthPos } from '../types';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

const HYDRO_PUMP_HALF_WIDTH = 20;

/**
 * Hydro Pump (Keldeo): chọn kẻ địch xa nhất trong tầm `sk.range`, phóng tia nước áp lực cao
 * xuyên hàng hết tầm `sk.range`, gây sát thương vật lý lên mọi địch trên đường tia.
 */
export const hydroPump: SkillModule = {
  id: 'hydro_pump',
  tryCast(host, u, sk, nowSec) {
    let target: (typeof host.units)[number] | null = null;
    let maxDist = -1;
    for (const e of host.visibleEnemies(u, nowSec)) {
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d <= sk.range && d > maxDist) {
        maxDist = d;
        target = e;
      }
    }
    if (!target) return false;

    const mouth = getUnitMouthPos(u, target.x, target.y);
    const dx = target.x - mouth.x;
    const dy = target.y - mouth.y;
    const dist = Math.hypot(dx, dy) || 1;
    const endX = mouth.x + (dx / dist) * sk.range;
    const endY = mouth.y + (dy / dist) * sk.range;

    spendSkillCost(u, sk);
    host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: mouth.x,
      y1: mouth.y,
      x2: endX,
      y2: endY,
      radius: HYDRO_PUMP_HALF_WIDTH,
      time: nowSec,
    });

    const targets = host.units.filter(
      (e) =>
        e.alive &&
        e.team !== u.team &&
        distToSegment(e.x, e.y, mouth.x, mouth.y, endX, endY) <= HYDRO_PUMP_HALF_WIDTH + e.size * 0.5,
    );
    const atk = u.stats.physicalAttack * justiceHeartPhysicalMult(u) * (isSacredSwordActive(u, nowSec) ? SACRED_SWORD_ATK_MULT : 1);
    const pierce = Math.min(1, u.stats.armorPierce);
    let anyHit = false;
    for (const e of targets) {
      if (dodgeAttack(host, e, nowSec)) continue;
      if (blockedByProtect(e, nowSec, PROTECT_SKILL_COST)) continue;
      anyHit = true;
      const effArmor = Math.max(0, e.stats.armor * (1 - pierce));
      const raw = Math.max(1, Math.round(atk * sk.multiplier - effArmor));
      const dmg = mitigate(e, boostOutgoing(u, raw));
      e.hp -= dmg;
      e.hurtUntil = nowSec + 0.3;
      host.hitOccurred = true;
      if (e.hp <= 0) host.killUnit(e, nowSec);
      if (u.stats.lifeSteal > 0 && dmg > 0) {
        u.hp = Math.min(u.maxHp, u.hp + dmg * u.stats.lifeSteal);
      }
    }
    if (targets.length > 0 && !anyHit) cutSkillVfx(host, u, sk.id, nowSec);
    return true;
  },
};
