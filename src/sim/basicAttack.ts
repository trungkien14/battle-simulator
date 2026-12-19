import { BUSH_REVEAL_SEC } from './bush';
import { blockedByProtect, dodgeAttack, isSacredSwordActive, KYUREM_BASIC_DR_DURATION, mitigate, SACRED_SWORD_ASPD_MULT, SACRED_SWORD_ATK_MULT, SAFEGUARD_BASIC_HIT_COST } from './combat';
import { PROTECT_BASIC_COST } from './constants';
import { boostOutgoing, justiceHeartPhysicalMult, onCrit } from './passives';
import type { SkillHost } from './skills';
import type { Unit } from './types';

/**
 * Phần của sim mà đòn đánh thường được phép dùng (tập con của SkillHost + cờ SFX bắn).
 * Không import class Sim nên không vòng phụ thuộc và test được bằng sim giả.
 */
export type BasicAttackHost = Pick<SkillHost, 'units' | 'hitOccurred' | 'random' | 'dodgeRandom' | 'castEvents' | 'killUnit'> & {
  /** Bật true khi có đòn tấn công vừa phóng ra (phục vụ SFX bắn). */
  shootOccurred: boolean;
};

/**
 * Đặt lại hồi đòn đánh thường: 1 / (attackSpeed * 1.25 nếu đang buff Dragon Dance) * (1 - giảm hồi chiêu, tối đa 75%).
 */
function resetAttackCooldown(u: Unit, nowSec: number) {
  const cdr = Math.min(0.75, Math.max(0, u.stats.cooldownReduction));
  const isDragonDanceBuff = u.dragonDanceUntil && nowSec < u.dragonDanceUntil;
  const sacredSwordMult = isSacredSwordActive(u, nowSec) ? SACRED_SWORD_ASPD_MULT : 1.0;
  const auraSlow = u.auraSlow ?? 0;
  const effectiveAttackSpeed = Math.max(0.1, u.stats.attackSpeed * (isDragonDanceBuff ? 1.25 : 1.0) * sacredSwordMult * (1 - auraSlow));
  u.cd = (1 / effectiveAttackSpeed) * (1 - cdr);
}

/** Áp dụng một lần đánh thường lên `target` (né -> Protect -> sát thương vật lý/phép -> `mitigate` -> hút máu). */
function applyBasicHit(host: BasicAttackHost, attacker: Unit, target: Unit, nowSec: number) {
  if (dodgeAttack(host, target, nowSec)) return;
  if (blockedByProtect(target, nowSec, PROTECT_BASIC_COST)) return;

  const effectiveArmor = Math.max(0, target.stats.armor * (1 - Math.min(1, attacker.stats.armorPierce)));
  let physical = attacker.stats.physicalAttack * justiceHeartPhysicalMult(attacker);
  if (attacker.dragonDanceUntil && nowSec < attacker.dragonDanceUntil) {
    physical *= 1.4;
  }
  if (isSacredSwordActive(attacker, nowSec)) {
    physical *= SACRED_SWORD_ATK_MULT;
  }
  if (attacker.stats.critRate > 0 && host.random() < attacker.stats.critRate) {
    physical *= attacker.stats.critDamage;
    onCrit(attacker); // passive Delta Stream (Rayquaza)
  }
  const physicalDamage = Math.max(0, physical - effectiveArmor);

  const effectiveMagicDefense = Math.max(0, target.stats.magicDefense * (1 - Math.min(1, attacker.stats.magicPierce)));
  const magicDamage = Math.max(0, attacker.stats.magicAttack - effectiveMagicDefense);

  const totalDamage = mitigate(target, boostOutgoing(attacker, Math.max(1, Math.round(physicalDamage + magicDamage))), false, SAFEGUARD_BASIC_HIT_COST);
  target.hp -= totalDamage;
  target.hurtUntil = nowSec + 0.25;
  host.hitOccurred = true;
  if (target.hp <= 0) host.killUnit(target, nowSec);

  if (attacker.stats.lifeSteal > 0 && physicalDamage > 0) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + physicalDamage * attacker.stats.lifeSteal);
  }
  if (attacker.stats.magicLifeSteal > 0 && magicDamage > 0) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + magicDamage * attacker.stats.magicLifeSteal);
  }
}

/** Black Kyurem: nửa góc hình quạt đòn đánh thường (70° / 2 = 35°), dùng cos để kiểm tra hướng không cần atan2. */
const KYUREM_FAN_HALF_COS = Math.cos((70 * Math.PI) / 180 / 2);

/**
 * Đòn đánh thường của `attacker` lên `target` (sim gọi khi mục tiêu trong tầm và đã hết hồi đòn).
 * - Dio: tung chuỗi Muda Muda.
 * - Black Kyurem: đánh thường AoE hình quạt ~70° về phía tấn công tính từ tay, gây sát thương mọi địch trong vùng và giảm 20% sát thương nhận vào trong 3s.
 * - Tướng khác: đánh đơn mục tiêu -> +10 mana -> đặt hồi đòn.
 */
export function performBasicAttack(host: BasicAttackHost, attacker: Unit, target: Unit, nowSec: number) {
  host.shootOccurred = true;
  attacker.revealUntil = Math.max(attacker.revealUntil ?? 0, nowSec + BUSH_REVEAL_SEC);

  // Dio đặc biệt: tung chuỗi liên hoàn đấm Muda Muda (1.3s)
  if (attacker.defId === 'dio') {
    attacker.mudaBarrageUntil = nowSec + 1.35;
    attacker.mudaNextHit = nowSec;
    attacker.targetId = target.id;
    attacker.cd = 1.35; // không còn khoảng nghỉ: hết đợt là nối đợt mới (updateDioMuda) hoặc đánh lại ngay khi địch vào tầm
    return;
  }

  if (attacker.defId === 'black_kyurem') {
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const d = Math.hypot(dx, dy);
    const ux = d > 1e-4 ? dx / d : attacker.team === 0 ? 1 : -1;
    const uy = d > 1e-4 ? dy / d : 0;
    const aoeRadius = attacker.stats.attackRange + attacker.size / 2;

    for (const e of host.units) {
      if (!e.alive || e.team === attacker.team) continue;
      const ex = e.x - attacker.x;
      const ey = e.y - attacker.y;
      const ed = Math.hypot(ex, ey);
      if (ed > aoeRadius + e.size / 2) continue;
      if (e.id === target.id || ed <= e.size * 0.5 || (ex * ux + ey * uy) / ed >= KYUREM_FAN_HALF_COS) {
        applyBasicHit(host, attacker, e, nowSec);
      }
    }
    attacker.kyuremDrRemaining = KYUREM_BASIC_DR_DURATION;

    const handX = attacker.x + ux * (attacker.size * 0.4);
    const handY = attacker.y + uy * (attacker.size * 0.4) - 4;
    const fanRadius = attacker.stats.attackRange + attacker.size * 0.25;
    host.castEvents.push({
      casterId: attacker.id,
      skillId: 'kyurem_basic_aoe',
      skillName: '',
      x1: handX,
      y1: handY,
      x2: handX + ux * fanRadius,
      y2: handY + uy * fanRadius,
      radius: fanRadius,
      time: nowSec,
    });
  } else {
    applyBasicHit(host, attacker, target, nowSec);
  }

  // Tích mana khi đánh
  if (attacker.maxMana > 0) {
    attacker.mana = Math.min(attacker.maxMana, attacker.mana + 10);
  }

  resetAttackCooldown(attacker, nowSec);
}
