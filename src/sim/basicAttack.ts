import { blockedByProtect, dodgeAttack, mitigate } from './combat';
import { PROTECT_BASIC_COST } from './constants';
import { boostOutgoing, onCrit } from './passives';
import type { SkillHost } from './skills';
import type { Unit } from './types';

/**
 * Phần của sim mà đòn đánh thường được phép dùng (tập con của SkillHost + cờ SFX bắn).
 * Không import class Sim nên không vòng phụ thuộc và test được bằng sim giả.
 */
export type BasicAttackHost = Pick<SkillHost, 'hitOccurred' | 'random' | 'dodgeRandom' | 'castEvents' | 'killUnit'> & {
  /** Bật true khi có đòn tấn công vừa phóng ra (phục vụ SFX bắn). */
  shootOccurred: boolean;
};

/**
 * Đặt lại hồi đòn đánh thường: 1 / (attackSpeed * 1.25 nếu đang buff Dragon Dance) * (1 - giảm hồi chiêu, tối đa 75%).
 */
function resetAttackCooldown(u: Unit, nowSec: number) {
  const cdr = Math.min(0.75, Math.max(0, u.stats.cooldownReduction));
  const isDragonDanceBuff = u.dragonDanceUntil && nowSec < u.dragonDanceUntil;
  const effectiveAttackSpeed = u.stats.attackSpeed * (isDragonDanceBuff ? 1.25 : 1.0);
  u.cd = (1 / effectiveAttackSpeed) * (1 - cdr);
}

/**
 * Đòn đánh thường của `attacker` lên `target` (sim gọi khi mục tiêu trong tầm và đã hết hồi đòn).
 * Thứ tự: bật cờ bắn -> Protect của địch chặn thì chỉ đặt hồi đòn rồi dừng ->
 * sát thương vật lý (trừ giáp sau xuyên giáp, nhân 1.4 nếu Dragon Dance, chí mạng bằng rng seed) + sát thương phép (trừ kháng phép sau xuyên phép)
 * -> qua `mitigate` (Mega gồng miễn) -> trừ máu, đánh dấu hurt/hit, kiểm tra chết -> hút máu -> +10 mana -> đặt hồi đòn.
 */
export function performBasicAttack(host: BasicAttackHost, attacker: Unit, target: Unit, nowSec: number) {
  host.shootOccurred = true;

  // Dio đặc biệt: tung chuỗi liên hoàn đấm Muda Muda (1.3s)
  if (attacker.defId === 'dio') {
    attacker.mudaBarrageUntil = nowSec + 1.35;
    attacker.mudaNextHit = nowSec;
    attacker.targetId = target.id;
    attacker.cd = 1.35; // không còn khoảng nghỉ: hết đợt là nối đợt mới (updateDioMuda) hoặc đánh lại ngay khi địch vào tầm
    return;
  }

  // Mục tiêu né được đòn (tốc chạy càng cao càng dễ né): đòn trượt, không trừ khiên/máu, vẫn tốn hồi đòn
  if (dodgeAttack(host, target, nowSec)) {
    resetAttackCooldown(attacker, nowSec);
    return;
  }

  // Địch đang có khiên Protect: đòn bị chặn (trừ điểm khiên), không gây sát thương nhưng vẫn tốn hồi đòn
  if (blockedByProtect(target, nowSec, PROTECT_BASIC_COST)) {
    resetAttackCooldown(attacker, nowSec);
    return;
  }

  // Sát thương vật lý (xuyên giáp + chí mạng + Long Vũ buff)
  const effectiveArmor = Math.max(0, target.stats.armor * (1 - Math.min(1, attacker.stats.armorPierce)));
  let physical = attacker.stats.physicalAttack;
  if (attacker.dragonDanceUntil && nowSec < attacker.dragonDanceUntil) {
    physical *= 1.4;
  }
  if (attacker.stats.critRate > 0 && host.random() < attacker.stats.critRate) {
    physical *= attacker.stats.critDamage;
    onCrit(attacker); // passive Delta Stream (Rayquaza)
  }
  const physicalDamage = Math.max(0, physical - effectiveArmor);

  // Sát thương phép (xuyên giáp phép)
  const effectiveMagicDefense = Math.max(0, target.stats.magicDefense * (1 - Math.min(1, attacker.stats.magicPierce)));
  const magicDamage = Math.max(0, attacker.stats.magicAttack - effectiveMagicDefense);

  const totalDamage = mitigate(target, boostOutgoing(attacker, Math.max(1, Math.round(physicalDamage + magicDamage))));
  target.hp -= totalDamage;
  target.hurtUntil = nowSec + 0.25;
  host.hitOccurred = true;
  if (target.hp <= 0) host.killUnit(target, nowSec);

  // Hút máu (vật lý & phép)
  if (attacker.stats.lifeSteal > 0 && physicalDamage > 0) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + physicalDamage * attacker.stats.lifeSteal);
  }
  if (attacker.stats.magicLifeSteal > 0 && magicDamage > 0) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + magicDamage * attacker.stats.magicLifeSteal);
  }

  // Tích mana khi đánh
  if (attacker.maxMana > 0) {
    attacker.mana = Math.min(attacker.maxMana, attacker.mana + 10);
  }

  resetAttackCooldown(attacker, nowSec);
}
