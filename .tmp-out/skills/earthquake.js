"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.earthquake = void 0;
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const skillTypes_1 = require("./skillTypes");
/**
 * Earthquake (Rayquaza): khi có địch trong `sk.range`, giậm đất tạo chấn động bán kính 65px quanh caster:
 * sát thương vật lý (x1.45 nếu Dragon Dance), choáng 0.75s, làm chậm 40% trong 1.5s, hất văng 16px. Khiên Protect chặn trọn đòn.
 */
exports.earthquake = {
    id: 'earthquake',
    tryCast(host, u, sk, nowSec) {
        const nearbyEnemies = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2);
        if (nearbyEnemies.length < 1)
            return false;
        (0, skillTypes_1.spendSkillCost)(u, sk);
        const physAtk = u.stats.physicalAttack * ((0, combat_1.isDragonDanceActive)(u, nowSec) ? 1.45 : 1.0);
        const eqRadius = 65;
        const targetsInEq = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= eqRadius + e.size / 2);
        let anyDodged = false;
        let anyHit = false;
        for (const tgt of targetsInEq) {
            if ((0, combat_1.dodgeAttack)(host, tgt, nowSec)) {
                anyDodged = true;
                continue;
            }
            if ((0, combat_1.blockedByProtect)(tgt, nowSec, constants_1.PROTECT_SKILL_COST))
                continue;
            anyHit = true;
            const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
            const dmg = (0, combat_1.mitigate)(tgt, Math.max(1, Math.round(physAtk * sk.multiplier - effArmor)));
            tgt.hp -= dmg;
            tgt.hurtUntil = nowSec + 0.35;
            (0, combat_1.applyDebuff)(tgt, 'stun', 0.75, 1);
            (0, combat_1.applyDebuff)(tgt, 'slow', 1.5, 0.4);
            if (!tgt.megaTransformingUntil) {
                const kdx = tgt.x - u.x;
                const kdy = tgt.y - u.y;
                const kdist = Math.hypot(kdx, kdy) || 1;
                host.knockback(tgt, kdx / kdist, kdy / kdist, 16, nowSec);
            }
            host.hitOccurred = true;
            if (tgt.hp <= 0)
                host.killUnit(tgt, nowSec);
        }
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: eqRadius,
            time: nowSec,
        });
        if (anyDodged && !anyHit)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec); // ai cũng né: không vẽ sóng chấn động
        return true;
    },
};
