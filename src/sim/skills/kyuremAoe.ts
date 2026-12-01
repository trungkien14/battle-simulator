import { applyDebuff, blockedByProtect, dodgeAttack, mitigate } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { boostOutgoing } from '../passives';
import type { Unit } from '../types';
import type { SkillHost } from './skillTypes';

/** Sát thương cộng thêm cố định cho MỖI chiêu của Black Kyurem (cộng vào tổng vật lý + phép, sau giáp/kháng phép, trước `mitigate`). Chỉnh cân bằng = sửa hằng số này. */
const KYUREM_SKILL_FLAT_BONUS = 3;

/**
 * Áp sát thương AOE lai (vật lý + phép) và xác suất đóng băng/tê liệt cho bộ chiêu Black Kyurem.
 * Trả true nếu có ít nhất 1 mục tiêu không né được đòn.
 */
export function applyKyuremAoe(
  host: SkillHost,
  caster: Unit,
  targets: Unit[],
  multiplier: number,
  stunChance: number,
  stunDur: number,
  nowSec: number,
): boolean {
  let anyNotDodged = false;
  for (const tgt of targets) {
    if (dodgeAttack(host, tgt, nowSec)) continue;
    anyNotDodged = true;
    if (blockedByProtect(tgt, nowSec, PROTECT_SKILL_COST)) continue;

    const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, caster.stats.armorPierce)));
    const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, caster.stats.magicPierce)));
    const phys = caster.stats.physicalAttack * multiplier * 0.4;
    const magic = caster.stats.magicAttack * multiplier * 0.8;
    const raw = Math.max(1, Math.round((phys - effArmor) + (magic - effMDef) + KYUREM_SKILL_FLAT_BONUS));
    const dmg = mitigate(tgt, boostOutgoing(caster, raw));

    tgt.hp -= dmg;
    tgt.hurtUntil = nowSec + 0.25;
    host.hitOccurred = true;
    if (stunChance > 0 && host.random() < stunChance) {
      applyDebuff(tgt, 'stun', stunDur);
    }
    if (tgt.hp <= 0) host.killUnit(tgt, nowSec);
  }
  return anyNotDodged;
}
