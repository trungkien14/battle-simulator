"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.braveBird = void 0;
const arena_1 = require("../arena");
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const skillTypes_1 = require("./skillTypes");
/**
 * Brave Bird (Ho-oh): lao vật lý vào địch GẦN NHẤT (toàn sân), dừng sát người địch (cách tâm = size/2 + 2px) sau 0.28s tụ lực/lao.
 * `tryCast` chỉ đặt `chargingSkill` (đích + thời gian) và phát castEvent cho VFX dash; `resolve` mới áp sát thương:
 * mọi địch trong 32px quanh đích nhận sát thương vật lý + hất văng 38px, caster chịu recoil 25% tổng sát thương (không tự giết: hp tối thiểu 1).
 */
exports.braveBird = {
    id: 'brave_bird',
    tryCast(host, u, sk, nowSec) {
        const allEnemies = host.units.filter((e) => e.alive && e.team !== u.team);
        if (allEnemies.length < 1)
            return false;
        allEnemies.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
        const target = allEnemies[0];
        // Điểm đích: dừng ngay sát người địch (cách tâm địch = size địch / 2 + 2px)
        const ddx = target.x - u.x;
        const ddy = target.y - u.y;
        const ddist = Math.hypot(ddx, ddy) || 1;
        const stopDist = Math.max(0, ddist - target.size / 2 - 2);
        const destX = u.x + (ddx / ddist) * stopDist;
        const destY = u.y + (ddy / ddist) * stopDist;
        const dashDuration = 0.28; // đủ nhanh để cảm giác "lao" nhưng vẫn thấy animation
        u.chargingSkill = {
            skillId: sk.id,
            name: sk.name,
            x1: u.x, // vị trí xuất phát (cho VFX trail)
            y1: u.y,
            x2: destX, // điểm đích thực (nơi snap đến khi kết thúc dash)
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
            x2: target.x, // tọa độ tâm địch (điểm nổ impact)
            y2: target.y,
            radius: 32,
            time: nowSec,
            chargeDuration: dashDuration, // VFX dùng để tính phase
        });
        return true;
    },
    resolve(host, u, cs, nowSec) {
        // Snap Ho-oh đến vị trí đích
        u.x = (0, arena_1.clampX)(cs.x2, u.size);
        u.y = (0, arena_1.clampY)(cs.y2, u.size);
        const impactTargets = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - cs.x2, e.y - cs.y2) <= 32 + e.size / 2);
        let totalDmg = 0;
        let anyDodged = false;
        let anyHit = false;
        for (const tgt of impactTargets) {
            if ((0, combat_1.dodgeAttack)(host, tgt, nowSec)) {
                anyDodged = true;
                continue;
            }
            if ((0, combat_1.blockedByProtect)(tgt, nowSec, constants_1.PROTECT_SKILL_COST))
                continue;
            anyHit = true;
            const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
            const dmg = (0, combat_1.mitigate)(tgt, Math.max(1, Math.round(u.stats.physicalAttack * cs.multiplier - effArmor)));
            totalDmg += dmg;
            tgt.hp -= dmg;
            tgt.hurtUntil = nowSec + 0.3;
            // Hất văng địch 38px tính từ điểm va chạm (miễn nhiễm hất văng nếu đang gồng Mega)
            if (!tgt.megaTransformingUntil) {
                const kdx = tgt.x - cs.x2;
                const kdy = tgt.y - cs.y2;
                const kdist = Math.hypot(kdx, kdy) || 1;
                host.knockback(tgt, kdx / kdist, kdy / kdist, 38, nowSec);
            }
            host.hitOccurred = true;
            if (tgt.hp <= 0)
                host.killUnit(tgt, nowSec);
        }
        // Recoil 25% tổng sát thương gây ra — không kill caster (clamp HP min = 1)
        if (totalDmg > 0) {
            const recoil = Math.max(1, Math.round(totalDmg * 0.25));
            u.hp = Math.max(1, u.hp - recoil);
            u.hurtUntil = nowSec + 0.2;
        }
        if (anyDodged && !anyHit)
            (0, combat_1.cutSkillVfx)(host, u, cs.skillId, nowSec); // ai cũng né: không vẽ va chạm trúng đòn
    },
};
