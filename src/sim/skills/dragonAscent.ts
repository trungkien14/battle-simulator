import { clampX, clampY } from '../arena';
import { blockedByProtect, cutSkillVfx, dodgeAttack, isDragonDanceActive, mitigate } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { assassinMageDiveBlocked, diveTarget } from '../tactics';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/**
 * Dragon Ascent (Rayquaza): bay vút lên rồi lao xuống địch GẦN NHẤT (toàn sân), tổng 0.85s (pha lên/xuống chia theo ASCENT_SPLIT trong sprites.ts).
 * `tryCast` đặt `chargingSkill` + castEvent. `resolve`: nổ AoE 45px tại đích, sát thương = (vật lý [x1.45 nếu Dragon Dance] - giáp) + (phép x1.5 - kháng phép),
 * hất văng 45px. Khiên Protect chặn trọn đòn, Mega gồng miễn.
 */
export const dragonAscent: SkillModule = {
  id: 'dragon_ascent',
  tryCast(host, u, sk, nowSec) {
    const allEnemies = host.units.filter((e) => e.alive && e.team !== u.team);
    if (allEnemies.length < 1) return false;
    allEnemies.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
    const target = diveTarget(u, host.units, allEnemies[0]); // Sát thủ + Pháp sư: lao xuống mục tiêu pickTarget (máu thấp/lẻ) thay vì địch gần nhất; quân khác vẫn gần nhất
    if (assassinMageDiveBlocked(u, target, host.units)) return false; // Sát thủ + Pháp sư (Rayquaza): không lao từ xa xuống giữa cụm địch đông (tactics.ts)

    const ddx = target.x - u.x;
    const ddy = target.y - u.y;
    const ddist = Math.hypot(ddx, ddy) || 1;
    const stopDist = Math.max(0, ddist - target.size / 2 - 2);
    const destX = u.x + (ddx / ddist) * stopDist;
    const destY = u.y + (ddy / ddist) * stopDist;

    const dashDuration = 0.85; // 0.49s bay vút lên + 0.36s lao xuống

    u.chargingSkill = {
      skillId: sk.id,
      name: sk.name,
      x1: u.x,
      y1: u.y,
      x2: destX,
      y2: destY,
      remaining: dashDuration,
      duration: dashDuration,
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
      radius: 45,
      time: nowSec,
      chargeDuration: dashDuration,
      // Không điền `danger`: địch không né vùng hạ cánh (người dùng yêu cầu Phiên 192, xem PROGRESS.md)
    });
    return true;
  },

  resolve(host, u, cs, nowSec) {
    u.x = clampX(cs.x2, u.size);
    u.y = clampY(cs.y2, u.size);
    const impactRadius = 45;
    const impactTargets = host.units.filter(
      (e) => e.alive && e.team !== u.team && Math.hypot(e.x - cs.x2, e.y - cs.y2) <= impactRadius + e.size / 2
    );
    const physAtk = u.stats.physicalAttack * (isDragonDanceActive(u, nowSec) ? 1.45 : 1.0);
    let anyDodged = false;
    let anyHit = false;
    for (const tgt of impactTargets) {
      if (dodgeAttack(host, tgt, nowSec)) {
        anyDodged = true;
        continue;
      }
      if (blockedByProtect(tgt, nowSec, PROTECT_SKILL_COST)) continue;
      anyHit = true;
      const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
      const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, u.stats.magicPierce)));
      const phys = physAtk * cs.multiplier;
      const magic = u.stats.magicAttack * 1.5;
      const dmg = mitigate(tgt, Math.max(1, Math.round((phys - effArmor) + (magic - effMDef))));
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.35;
      tgt.smokeUntil = nowSec + 0.8;
      if (!tgt.megaTransformingUntil) {
        const kdx = tgt.x - cs.x2;
        const kdy = tgt.y - cs.y2;
        const kdist = Math.hypot(kdx, kdy) || 1;
        host.knockback(tgt, kdx / kdist, kdy / kdist, 45, nowSec);
      }
      host.hitOccurred = true;
      if (tgt.hp <= 0) host.killUnit(tgt, nowSec);
    }
    if (anyDodged && !anyHit) cutSkillVfx(host, u, cs.skillId, nowSec); // ai cũng né: không vẽ vụ nổ lúc hạ cánh
  },
};
