"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.performBasicAttack = performBasicAttack;
const bush_1 = require("./bush");
const combat_1 = require("./combat");
const constants_1 = require("./constants");
const passives_1 = require("./passives");
/**
 * Đặt lại hồi đòn đánh thường: 1 / (attackSpeed * 1.25 nếu đang buff Dragon Dance) * (1 - giảm hồi chiêu, tối đa 75%).
 */
function resetAttackCooldown(u, nowSec) {
    const cdr = Math.min(0.75, Math.max(0, u.stats.cooldownReduction));
    const isDragonDanceBuff = u.dragonDanceUntil && nowSec < u.dragonDanceUntil;
    const sacredSwordMult = (0, combat_1.isSacredSwordActive)(u, nowSec) ? combat_1.SACRED_SWORD_ASPD_MULT : 1.0;
    const auraSlow = u.auraSlow ?? 0;
    const effectiveAttackSpeed = Math.max(0.1, u.stats.attackSpeed * (isDragonDanceBuff ? 1.25 : 1.0) * sacredSwordMult * (1 - auraSlow));
    u.cd = (1 / effectiveAttackSpeed) * (1 - cdr);
}
/** Áp dụng một lần đánh thường lên `target` (né -> Protect -> sát thương vật lý/phép -> `mitigate` -> hút máu). */
function applyBasicHit(host, attacker, target, nowSec) {
    if ((0, combat_1.dodgeAttack)(host, target, nowSec))
        return;
    if ((0, combat_1.blockedByProtect)(target, nowSec, constants_1.PROTECT_BASIC_COST))
        return;
    const effectiveArmor = Math.max(0, target.stats.armor * (1 - Math.min(1, attacker.stats.armorPierce)));
    let physical = attacker.stats.physicalAttack * (0, passives_1.justiceHeartPhysicalMult)(attacker);
    if (attacker.dragonDanceUntil && nowSec < attacker.dragonDanceUntil) {
        physical *= 1.4;
    }
    if ((0, combat_1.isSacredSwordActive)(attacker, nowSec)) {
        physical *= combat_1.SACRED_SWORD_ATK_MULT;
    }
    if (attacker.stats.critRate > 0 && host.random() < attacker.stats.critRate) {
        physical *= attacker.stats.critDamage;
        (0, passives_1.onCrit)(attacker); // passive Delta Stream (Rayquaza)
    }
    const physicalDamage = Math.max(0, physical - effectiveArmor);
    const effectiveMagicDefense = Math.max(0, target.stats.magicDefense * (1 - Math.min(1, attacker.stats.magicPierce)));
    const magicDamage = Math.max(0, attacker.stats.magicAttack - effectiveMagicDefense);
    const totalDamage = (0, combat_1.mitigate)(target, (0, passives_1.boostOutgoing)(attacker, Math.max(1, Math.round(physicalDamage + magicDamage))), false, combat_1.SAFEGUARD_BASIC_HIT_COST);
    target.hp -= totalDamage;
    target.hurtUntil = nowSec + 0.25;
    host.hitOccurred = true;
    if (target.hp <= 0)
        host.killUnit(target, nowSec);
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
function performBasicAttack(host, attacker, target, nowSec) {
    host.shootOccurred = true;
    attacker.revealUntil = Math.max(attacker.revealUntil ?? 0, nowSec + bush_1.BUSH_REVEAL_SEC);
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
            if (!e.alive || e.team === attacker.team)
                continue;
            const ex = e.x - attacker.x;
            const ey = e.y - attacker.y;
            const ed = Math.hypot(ex, ey);
            if (ed > aoeRadius + e.size / 2)
                continue;
            if (e.id === target.id || ed <= e.size * 0.5 || (ex * ux + ey * uy) / ed >= KYUREM_FAN_HALF_COS) {
                applyBasicHit(host, attacker, e, nowSec);
            }
        }
        attacker.kyuremDrRemaining = combat_1.KYUREM_BASIC_DR_DURATION;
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
    }
    else {
        applyBasicHit(host, attacker, target, nowSec);
    }
    // Tích mana khi đánh
    if (attacker.maxMana > 0) {
        attacker.mana = Math.min(attacker.maxMana, attacker.mana + 10);
    }
    resetAttackCooldown(attacker, nowSec);
}
