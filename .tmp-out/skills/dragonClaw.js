"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dragonClaw = exports.DRAGON_CLAW_DAMAGE_BOOST = void 0;
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const passives_1 = require("../passives");
const tactics_1 = require("../tactics");
const skillTypes_1 = require("./skillTypes");
/** Hệ số sát thương cuối (sau trừ giáp) của Dragon Claw: 1.15 = +15% (cân bằng, chỉnh tại đây). */
exports.DRAGON_CLAW_DAMAGE_BOOST = 1.15;
/**
 * Dragon Claw (Charizard): vuốt rồng đơn mục tiêu vào địch GẦN NHẤT trong `sk.range` (+ nửa kích thước hai bên).
 * Sát thương = (công vật lý [x1.4 nếu Dragon Dance] * multiplier * critDamage - giáp), choáng 0.4s. Khiên Protect chặn trọn đòn.
 * Đặt `clawUntil` để sprite phát animation lao tới cào xé 0.45s.
 */
exports.dragonClaw = {
    id: 'dragon_claw',
    tryCast(host, u, sk, nowSec) {
        const nearby = host.visibleEnemies(u, nowSec).filter((e) => Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2);
        if (nearby.length < 1)
            return false;
        // Khống chế dây chuyền (tactics.ts chainCcFactor): chấm = khoảng cách x hệ số ưu tiên kẻ đang bị nhắm (hệ số 1 khi không ai bị nhắm = vẫn địch gần nhất như cũ)
        const ccScore = (e) => Math.hypot(e.x - u.x, e.y - u.y) * (0, tactics_1.chainCcFactor)(u, e, host.units);
        nearby.sort((a, b) => ccScore(a) - ccScore(b));
        const tgt = nearby[0];
        (0, skillTypes_1.spendSkillCost)(u, sk);
        u.clawUntil = nowSec + 0.45;
        const dodged = (0, combat_1.dodgeAttack)(host, tgt, nowSec);
        if (!dodged && !(0, combat_1.blockedByProtect)(tgt, nowSec, constants_1.PROTECT_SKILL_COST)) {
            const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
            const atk = u.stats.physicalAttack * ((0, combat_1.isDragonDanceActive)(u, nowSec) ? 1.4 : 1.0);
            const dmg = (0, combat_1.mitigate)(tgt, (0, passives_1.boostOutgoing)(u, Math.max(1, Math.round((atk * sk.multiplier * u.stats.critDamage - effArmor) * exports.DRAGON_CLAW_DAMAGE_BOOST))));
            tgt.hp -= dmg;
            tgt.hurtUntil = nowSec + 0.35;
            (0, combat_1.applyDebuff)(tgt, 'stun', 0.4);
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
            x2: tgt.x,
            y2: tgt.y,
            radius: 24,
            time: nowSec,
        });
        if (dodged)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec); // trượt: không vẽ vết cào trúng đòn (chữ "Né!" đã hiện)
        return true;
    },
};
