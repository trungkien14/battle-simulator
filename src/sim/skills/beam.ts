import { distToSegment } from '../arena';
import { blockedByProtect, cutSkillVfx, dodgeAttack, mitigate } from '../combat';
import { PROTECT_SKILL_COST } from '../constants';
import { getUnitMouthPos } from '../types';
import type { ChargingSkill, SkillDef, Unit } from '../types';
import { spendSkillCost } from './skillTypes';
import type { SkillHost } from './skillTypes';

/** Aeroblast: mỗi 1% máu đã mất của người tùng tăng 0.8% sát thương gốc (magicAttack * multiplier, trước khi trừ giáp phép). Tối đa +80% khi máu về 0. */
const AEROBLAST_BONUS_PER_MISSING_PCT = 0.008;

/** Cấu hình một chiêu tia (Aeroblast, Sacred Fire): tầm chọn địch xa nhất, thời gian tụ lực / bay, bán kính nổ hiển thị. */
export interface BeamConfig {
  range: number;
  chargeDuration: number;
  flyDuration: number;
  radius: number;
}

/**
 * Tung chiêu tia: chọn địch XA NHẤT trong `range`, bắn từ miệng caster tới địch đó. Đặt `chargingSkill`
 * (tụ lực + bay) rồi phát castEvent cho VFX; sát thương áp ở `resolveBeam` khi hết tụ lực. Không có địch trong tầm thì không tung.
 */
export function castBeamSkill(host: SkillHost, u: Unit, sk: SkillDef, nowSec: number, cfg: BeamConfig): boolean {
  let targetEnemy: Unit | null = null;
  let maxDist = -1;
  for (const e of host.units) {
    if (!e.alive || e.team === u.team) continue;
    const d = Math.hypot(e.x - u.x, e.y - u.y);
    if (d > cfg.range) continue;
    if (d > maxDist) {
      maxDist = d;
      targetEnemy = e;
    }
  }
  if (!targetEnemy) return false;

  const mouth = getUnitMouthPos(u, targetEnemy.x, targetEnemy.y);
  const enemyTargetY = targetEnemy.y - (targetEnemy.defId === 'lugia' || targetEnemy.defId === 'hooh' ? 12 : 4);
  const x2 = targetEnemy.x;
  const y2 = enemyTargetY;

  spendSkillCost(u, sk);

  const totalDelay = cfg.chargeDuration + cfg.flyDuration;
  u.chargingSkill = {
    skillId: sk.id,
    name: sk.name,
    x1: mouth.x,
    y1: mouth.y,
    x2,
    y2,
    remaining: totalDelay,
    duration: totalDelay,
    multiplier: sk.multiplier,
  };

  host.castEvents.push({
    casterId: u.id,
    skillId: sk.id,
    skillName: sk.name,
    x1: mouth.x,
    y1: mouth.y,
    x2,
    y2,
    radius: cfg.radius,
    time: nowSec,
    chargeDuration: cfg.chargeDuration,
  });
  return true;
}

/**
 * Áp sát thương chiêu tia khi hết tụ lực: địch trúng nếu nằm trên đường tia (bề rộng 14-16px) HOẶC trong vòng nổ ở đích
 * (50-55px). Khiên Protect chặn cả chiêu (trừ 3 điểm), Mega gồng miễn qua `mitigate`. Có hút máu phép cho caster.
 */
export function resolveBeam(host: SkillHost, u: Unit, cs: ChargingSkill, nowSec: number) {
  const explosionRadius = cs.skillId === 'sacred_fire' ? 55 : 50;
  const beamWidth = cs.skillId === 'sacred_fire' ? 16 : 14;
  const targets = host.units.filter((e) => e.alive && e.team !== u.team);
  const missingPct = u.maxHp > 0 ? Math.min(100, Math.max(0, (1 - u.hp / u.maxHp) * 100)) : 0;
  const scale = cs.skillId === 'aeroblast' ? 1 + AEROBLAST_BONUS_PER_MISSING_PCT * missingPct : 1;
  let anyHit = false;
  let anyDodged = false;

  for (const tgt of targets) {
    const tgtY = tgt.y - (tgt.defId === 'lugia' || tgt.defId === 'hooh' ? 10 : 0);
    const lineDist = distToSegment(tgt.x, tgtY, cs.x1, cs.y1, cs.x2, cs.y2);
    const onBeam = lineDist <= beamWidth + tgt.size / 2;
    const distToExplosion = Math.hypot(tgt.x - cs.x2, tgtY - cs.y2);
    const inExplosion = distToExplosion <= explosionRadius + tgt.size / 2;

    if (onBeam || inExplosion) {
      if (dodgeAttack(host, tgt, nowSec)) {
        anyDodged = true; // né từng mục tiêu, trước khiên
        continue;
      }
      if (blockedByProtect(tgt, nowSec, PROTECT_SKILL_COST)) continue;
      anyHit = true;
      const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, u.stats.magicPierce)));
      const dmg = mitigate(tgt, Math.max(1, Math.round(u.stats.magicAttack * cs.multiplier * scale - effMDef)));
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.25;
      tgt.smokeUntil = nowSec + 0.8; // kích hoạt hiệu ứng khói xanh trên người kẻ địch
      host.hitOccurred = true;
      if (tgt.hp <= 0) host.killUnit(tgt, nowSec);
      if (u.stats.magicLifeSteal > 0) {
        u.hp = Math.min(u.maxHp, u.hp + dmg * u.stats.magicLifeSteal);
      }
    }
  }
  // Mọi mục tiêu trong vùng đều né (không ai trúng): không vẽ vụ nổ/cột lốc trúng đòn
  if (anyDodged && !anyHit) cutSkillVfx(host, u, cs.skillId, nowSec);
}
