"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roadRoller = void 0;
exports.updateRoadRollerCharge = updateRoadRollerCharge;
const arena_1 = require("../arena");
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const passives_1 = require("../passives");
const tactics_1 = require("../tactics");
const skillTypes_1 = require("./skillTypes");
const timeStop_1 = require("./timeStop");
/** Counter toàn cục để đảm bảo castEvent key không bị trùng giữa các muda_hit ticks */
let _mudaHitSeq = 0;
/**
 * Road Roller Da! của Dio (Mô phỏng >= 85-90% theo video Anime Mugen):
 * 1. Pha 1 (0.0s..1.2s): Dio ngưng đọng thời gian khu vực xung quanh mục tiêu (Time Stop Domain R=130),
 *    nhảy vút lên không trung mất hút trên bầu trời. Kẻ địch bị đông cứng tại chỗ không thể chạy thoát.
 * 2. Pha 2 (1.2s..1.8s): Xe lu khổng lồ lao từ trên trời xuống đè bẹp kẻ địch, gây sát thương va chạm đầu tiên và khóa choáng.
 * 3. Pha 3 (1.8s..4.2s): Dio & The World đứng trên nóc xe lu liên hoàn đấm "MUDA MUDA MUDA!" dồn dập (mỗi 0.14s),
 *    gây sát thương đa tầng liên tục và bung tia lửa va chạm.
 * 4. Pha 4 & 5 (4.2s..5.6s): Dio gầm thét "WRYYYYYYYYY!", giáng cú đấm đôi sấm sét làm chiếc xe lu NỔ TUNG KINH HOÀNG,
 *    gây sát thương kết liễu cực lớn, hất văng mọi kẻ địch và làm vỡ vụn xe lu thành nhiều mảnh.
 */
exports.roadRoller = {
    id: 'road_roller',
    tryCast(host, caster, sk, nowSec) {
        const visible = host.visibleEnemies(caster, nowSec);
        if (visible.length < 1)
            return false;
        // Khống chế dây chuyền (tactics.ts chainCcFactor): trong tầm `sk.range`, chấm = khoảng cách x hệ số ưu tiên kẻ đang bị nhắm
        let enemy = null;
        let bestScore = Infinity;
        for (const e of visible) {
            const d = Math.hypot(e.x - caster.x, e.y - caster.y);
            if (d > sk.range)
                continue;
            const score = d * (0, tactics_1.chainCcFactor)(caster, e, host.units);
            if (score < bestScore) {
                bestScore = score;
                enemy = e;
            }
        }
        if (!enemy)
            return false;
        (0, skillTypes_1.spendSkillCost)(caster, sk);
        // Thời gian tụ lực từ lúc nhảy lên đến khi nổ tung xe lu: 4.6s (khớp chuẩn nhịp hét WRYYY và phát nổ)
        const duration = 4.6;
        caster.rrNextPunch = undefined;
        caster.rrInitialHit = false;
        caster.chargingSkill = {
            skillId: 'road_roller',
            name: 'Road Roller Da!',
            x1: caster.x,
            y1: caster.y,
            x2: enemy.x,
            y2: enemy.y,
            remaining: duration,
            duration,
            multiplier: sk.multiplier,
        };
        // Đóng băng thời gian quanh mục tiêu: kẻ địch trong vòng chỉ bị giữ TIME_STOP_FREEZE_SEC (1.5s),
        // riêng kẻ địch trung tâm (mục tiêu) bị giữ đến hết chiêu (duration). Đồng đội không bị ảnh hưởng.
        host.timeStop = {
            casterId: caster.id,
            team: caster.team,
            x: enemy.x,
            y: enemy.y,
            r: 130,
            until: nowSec + duration,
            freezeUntil: nowSec + timeStop_1.TIME_STOP_FREEZE_SEC,
            centerId: enemy.id,
            centerUntil: nowSec + duration,
        };
        (0, timeStop_1.freezeEnemiesInDome)(host, caster, enemy.x, enemy.y, 130, nowSec, enemy.id, nowSec + duration);
        host.castEvents.push({
            casterId: caster.id,
            skillId: 'road_roller',
            skillName: 'Road Roller Da!',
            x1: caster.x,
            y1: caster.y,
            x2: enemy.x,
            y2: enemy.y,
            radius: 60,
            time: nowSec,
            chargeDuration: duration,
            // KHÔNG điền `danger` (chủ ý, giống Earthquake): quân địch không né/giãn vì Road Roller.
        });
        return true;
    },
    resolve(host, caster, cs, nowSec) {
        const impactX = cs.x2;
        const impactY = cs.y2;
        // Dio tiếp đất tại vị trí xe lu nổ tung
        caster.x = (0, arena_1.clampX)(impactX, caster.size);
        caster.y = (0, arena_1.clampY)(impactY, caster.size);
        caster.rrNextPunch = undefined;
        caster.rrInitialHit = undefined;
        // Sát thương kết liễu khi xe lu nổ tung (Finisher Explosion)
        const blastRadius = 65;
        for (const u of host.units) {
            if (!u.alive || u.team === caster.team)
                continue;
            if (Math.hypot(u.x - impactX, u.y - impactY) <= blastRadius + u.size / 2) {
                if ((0, combat_1.blockedByProtect)(u, nowSec, constants_1.PROTECT_SKILL_COST))
                    continue;
                const effectiveArmor = Math.max(0, u.stats.armor * (1 - Math.min(1, caster.stats.armorPierce)));
                const rawDmg = Math.max(1, Math.round(caster.stats.physicalAttack * cs.multiplier * 2.2 - effectiveArmor));
                const finalDmg = (0, combat_1.mitigate)(u, (0, passives_1.boostOutgoing)(caster, rawDmg));
                u.hp -= finalDmg;
                u.hurtUntil = nowSec + 0.45;
                u.smokeUntil = nowSec + 0.8;
                host.hitOccurred = true;
                // Hất văng cực mạnh ra xa khỏi tâm vụ nổ
                const kx = u.x - impactX;
                const ky = u.y - impactY;
                const kl = Math.hypot(kx, ky) || 1;
                host.knockback(u, kx / kl, (ky / kl) - 1.2, 55, nowSec);
                // Làm choáng sau vụ nổ
                (0, combat_1.applyDebuff)(u, 'stun', 1.0);
                if (u.hp <= 0) {
                    host.killUnit(u, nowSec);
                }
            }
        }
        // Phát sự kiện nổ rung chuyển khi xe lu phát nổ
        host.castEvents.push({
            casterId: caster.id,
            skillId: 'wryyy_impact',
            skillName: 'Road Roller!',
            x1: impactX,
            y1: impactY,
            x2: impactX,
            y2: impactY,
            radius: 20,
            time: nowSec,
        });
    },
};
/**
 * Cập nhật sát thương đa tầng trong lúc đang thi triển Road Roller:
 * - 1.6s: Xe lu tiếp đất đè bẹp địch lần đầu.
 * - 1.8s..4.2s: Bão đấm Muda Muda liên hồi gây sát thương mỗi 0.14s.
 */
function updateRoadRollerCharge(host, caster, nowSec, _dt) {
    const cs = caster.chargingSkill;
    if (!cs || cs.skillId !== 'road_roller')
        return;
    const age = cs.duration - cs.remaining;
    const impactX = cs.x2;
    const impactY = cs.y2;
    const halfW = 55;
    const halfH = 28;
    // 1. Đòn đè đầu tiên khi xe lu chạm đất lúc 1.6s
    if (age >= 1.6 && !caster.rrInitialHit) {
        caster.rrInitialHit = true;
        for (const u of host.units) {
            if (!u.alive || u.team === caster.team)
                continue;
            if (Math.abs(u.x - impactX) <= halfW + u.size / 2 && Math.abs(u.y - impactY) <= halfH + u.size / 2) {
                if ((0, combat_1.blockedByProtect)(u, nowSec, 1))
                    continue;
                const effectiveArmor = Math.max(0, u.stats.armor * (1 - Math.min(1, caster.stats.armorPierce)));
                const rawDmg = Math.max(1, Math.round(caster.stats.physicalAttack * 1.2 - effectiveArmor));
                const finalDmg = (0, combat_1.mitigate)(u, (0, passives_1.boostOutgoing)(caster, rawDmg));
                u.hp -= finalDmg;
                u.hurtUntil = nowSec + 0.35;
                (0, combat_1.applyDebuff)(u, 'stun', 3.0); // Khóa choáng địch dưới xe lu
                host.hitOccurred = true;
                if (u.hp <= 0)
                    host.killUnit(u, nowSec);
            }
        }
        return;
    }
    // 2. Liên hoàn đấm Muda Muda trên nóc xe lu (1.8s .. 4.2s)
    if (age >= 1.8 && age < 4.2) {
        if (nowSec < (caster.rrNextPunch ?? 0))
            return;
        caster.rrNextPunch = nowSec + 0.14; // Nhịp đấm mỗi 0.14s
        let anyHit = false;
        for (const u of host.units) {
            if (!u.alive || u.team === caster.team)
                continue;
            if (Math.abs(u.x - impactX) <= halfW + u.size / 2 && Math.abs(u.y - impactY) <= halfH + u.size / 2) {
                if ((0, combat_1.blockedByProtect)(u, nowSec, 1))
                    continue;
                const effectiveArmor = Math.max(0, u.stats.armor * (1 - Math.min(1, caster.stats.armorPierce)));
                const rawDmg = Math.max(1, Math.round(caster.stats.physicalAttack * 0.45 - effectiveArmor));
                const finalDmg = (0, combat_1.mitigate)(u, (0, passives_1.boostOutgoing)(caster, rawDmg));
                u.hp -= finalDmg;
                u.hurtUntil = nowSec + 0.2;
                anyHit = true;
                if (u.hp <= 0)
                    host.killUnit(u, nowSec);
            }
        }
        if (anyHit) {
            host.hitOccurred = true;
            // Phát sự kiện muda_hit với seq number đảm bảo key React không trùng
            _mudaHitSeq++;
            host.castEvents.push({
                casterId: caster.id,
                skillId: 'road_roller_muda',
                skillName: 'MUDA!',
                x1: impactX + (host.random() - 0.5) * 40,
                y1: impactY - 25 + (host.random() - 0.5) * 16,
                x2: impactX,
                y2: impactY,
                time: nowSec + _mudaHitSeq * 0.0001, // micro-offset để time luôn unique
                radius: 16,
            });
        }
    }
}
