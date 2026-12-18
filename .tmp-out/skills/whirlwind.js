"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.whirlwind = void 0;
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const skillTypes_1 = require("./skillTypes");
/**
 * Whirlwind (Lugia): khi có địch áp sát trong `sk.range`, quét gió: hất văng 45px (qua host.knockback), choáng 0.5s
 * và gây sát thương phép `magicAttack * multiplier` lên MỌI địch trong tầm. Khiên Protect chặn trọn đòn (trừ 3 điểm).
 */
exports.whirlwind = {
    id: 'whirlwind',
    tryCast(host, u, sk, nowSec) {
        const nearby = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= sk.range);
        if (nearby.length < 1)
            return false;
        let anyDodged = false;
        let anyHit = false;
        for (const e of nearby) {
            if ((0, combat_1.dodgeAttack)(host, e, nowSec)) {
                anyDodged = true;
                continue;
            }
            if ((0, combat_1.blockedByProtect)(e, nowSec, constants_1.PROTECT_SKILL_COST))
                continue;
            anyHit = true;
            if (!e.megaTransformingUntil) {
                const edx = e.x - u.x;
                const edy = e.y - u.y;
                const d = Math.hypot(edx, edy) || 1;
                host.knockback(e, edx / d, edy / d, 45, nowSec);
            }
            (0, combat_1.applyDebuff)(e, 'stun', 0.5);
            const dmg = (0, combat_1.mitigate)(e, Math.max(1, Math.round(u.stats.magicAttack * sk.multiplier)));
            e.hp -= dmg;
            e.hurtUntil = nowSec + 0.25;
            host.hitOccurred = true;
            if (e.hp <= 0)
                host.killUnit(e, nowSec);
        }
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: 70,
            time: nowSec,
        });
        if (anyDodged && !anyHit)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec); // ai cũng né: không vẽ cơn lốc quét trúng đòn
        return true;
    },
};
