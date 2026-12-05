"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.flareBlitz = exports.FLARE_BLITZ_DAMAGE_BOOST = void 0;
const arena_1 = require("../arena");
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const passives_1 = require("../passives");
const skillTypes_1 = require("./skillTypes");
/** Hệ số sát thương cuối (sau trừ giáp + kháng phép) của Flare Blitz: 1.05 = +5% (cân bằng, chỉnh tại đây). */
exports.FLARE_BLITZ_DAMAGE_BOOST = 1.05;
/**
 * Flare Blitz (Charizard): khi có địch trong `sk.range`, lao hỏa diễm vào địch GẦN NHẤT (dừng sát người, 0.22s).
 * `tryCast` đặt `chargingSkill` + castEvent. `resolve` áp ĐƠN MỤC TIÊU: chọn 1 địch gần điểm va chạm nhất trong 1.5 ô (30px),
 * sát thương = (vật lý - giáp) + (phép - kháng phép), hất văng 20px, caster chịu recoil 15% (hp tối thiểu 1).
 */
exports.flareBlitz = {
    id: 'flare_blitz',
    tryCast(host, u, sk, nowSec) {
        const enemies = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= sk.range);
        if (enemies.length < 1)
            return false;
        enemies.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
        const target = enemies[0];
        const ddx = target.x - u.x;
        const ddy = target.y - u.y;
        const ddist = Math.hypot(ddx, ddy) || 1;
        const stopDist = Math.max(0, ddist - target.size / 2 - 2);
        const destX = u.x + (ddx / ddist) * stopDist;
        const destY = u.y + (ddy / ddist) * stopDist;
        const dashDuration = 0.22;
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
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: target.x,
            y2: target.y,
            radius: 30, // 1.5 tile = 30px
            time: nowSec,
            chargeDuration: dashDuration,
        });
        return true;
    },
    resolve(host, u, cs, nowSec) {
        u.x = (0, arena_1.clampX)(cs.x2, u.size);
        u.y = (0, arena_1.clampY)(cs.y2, u.size);
        const explosionRadius = 1.5 * 20; // quét mục tiêu trong phạm vi va chạm (30px)
        const potentialTargets = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - cs.x2, e.y - cs.y2) <= explosionRadius + e.size / 2);
        // Đơn mục tiêu: chọn 1 đối thủ gần điểm va chạm nhất
        potentialTargets.sort((a, b) => Math.hypot(a.x - cs.x2, a.y - cs.y2) - Math.hypot(b.x - cs.x2, b.y - cs.y2));
        const tgt = potentialTargets[0];
        let totalDmg = 0;
        const physAtk = u.stats.physicalAttack * ((0, combat_1.isDragonDanceActive)(u, nowSec) ? 1.4 : 1.0);
        const dodged = !!tgt && (0, combat_1.dodgeAttack)(host, tgt, nowSec);
        if (dodged)
            (0, combat_1.cutSkillVfx)(host, u, cs.skillId, nowSec); // trượt: không vẽ va chạm trúng đòn
        if (tgt && !dodged && !(0, combat_1.blockedByProtect)(tgt, nowSec, constants_1.PROTECT_SKILL_COST)) {
            const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
            const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, u.stats.magicPierce)));
            const phys = physAtk * cs.multiplier;
            const magic = u.stats.magicAttack * 1.2;
            const dmg = (0, combat_1.mitigate)(tgt, (0, passives_1.boostOutgoing)(u, Math.max(1, Math.round(((phys - effArmor) + (magic - effMDef)) * exports.FLARE_BLITZ_DAMAGE_BOOST))));
            totalDmg = dmg;
            tgt.hp -= dmg;
            tgt.hurtUntil = nowSec + 0.3;
            tgt.smokeUntil = nowSec + 0.6;
            if (!tgt.megaTransformingUntil) {
                const kdx = tgt.x - cs.x2;
                const kdy = tgt.y - cs.y2;
                const kdist = Math.hypot(kdx, kdy) || 1;
                host.knockback(tgt, kdx / kdist, kdy / kdist, 20, nowSec);
            }
            host.hitOccurred = true;
            if (tgt.hp <= 0)
                host.killUnit(tgt, nowSec);
        }
        if (totalDmg > 0) {
            const recoil = Math.max(1, Math.round(totalDmg * 0.15));
            u.hp = Math.max(1, u.hp - recoil);
            u.hurtUntil = nowSec + 0.2;
        }
    },
};
