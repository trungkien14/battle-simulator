"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rockSlide = void 0;
const arena_1 = require("../arena");
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const tactics_1 = require("../tactics");
const skillTypes_1 = require("./skillTypes");
/**
 * Rock Slide (Regigigas): khi có địch trong `sk.range`, chọn mục tiêu nằm giữa CỤM địch đông nhất (đếm địch trong 45px),
 * nện đá bán kính 50px: sát thương vật lý, choáng 0.6s, làm chậm 45% 1.5s, hất văng 14px. Sau đó sinh 1 tảng đá chướng ngại
 * (bán kính 12, cứng sau 0.3s, sống 7s) tại điểm rơi nếu chưa đủ OBSTACLE_MAX. Vị trí đá lệch ngẫu nhiên qua host.random() (RNG có seed).
 */
exports.rockSlide = {
    id: 'rock_slide',
    tryCast(host, u, sk, nowSec) {
        const candidateFoes = host.visibleEnemies(u, nowSec).filter((e) => Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2);
        if (candidateFoes.length < 1)
            return false;
        // Chọn mục tiêu có đông đối thủ xung quanh nhất (cụm địch); Khống chế dây chuyền (tactics.ts chainCcFactor): chia cho hệ số ưu tiên kẻ đang bị nhắm (trần 0.7 -> tối đa x1.43; không ai bị nhắm = hệ số 1, giữ nguyên cách cũ)
        let bestTarget = candidateFoes[0];
        let maxCrowd = -1;
        for (const foe of candidateFoes) {
            const crowd = candidateFoes.filter((c) => Math.hypot(c.x - foe.x, c.y - foe.y) <= 45).length / (0, tactics_1.chainCcFactor)(u, foe, host.units);
            if (crowd > maxCrowd) {
                maxCrowd = crowd;
                bestTarget = foe;
            }
        }
        (0, skillTypes_1.spendSkillCost)(u, sk);
        const impactX = bestTarget.x;
        const impactY = bestTarget.y;
        const rockRadius = 50;
        const foesInRockSlide = host.units.filter((e) => e.alive && e.team !== u.team && Math.hypot(e.x - impactX, e.y - impactY) <= rockRadius + e.size / 2);
        const physAtk = u.stats.physicalAttack;
        let anyDodged = false;
        let anyHit = false;
        for (const tgt of foesInRockSlide) {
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
            (0, combat_1.applyDebuff)(tgt, 'stun', 0.6, 1); // Làm nao núng (flinch)
            (0, combat_1.applyDebuff)(tgt, 'slow', 1.5, 0.45); // Bụi mù cản bước
            if (!tgt.megaTransformingUntil) {
                const kdx = tgt.x - impactX;
                const kdy = tgt.y - impactY;
                const kdist = Math.hypot(kdx, kdy) || 1;
                host.knockback(tgt, kdx / kdist, kdy / kdist, 14, nowSec);
            }
            host.hitOccurred = true;
            if (tgt.hp <= 0)
                host.killUnit(tgt, nowSec);
        }
        // Chặn đường: tạo tảng đá chướng ngại vật tạm thời (sống 7s) tại vị trí rơi đá
        if (host.obstacleCount() < constants_1.OBSTACLE_MAX) {
            const r = 12 * constants_1.OBSTACLE_SIZE_MULT;
            const obsX = (0, arena_1.clampX)(impactX + (host.random() - 0.5) * 20, r * 2);
            const obsY = (0, arena_1.clampY)(impactY + (host.random() - 0.5) * 20, r * 2);
            host.addObstacle({ x: obsX, y: obsY, r, bornAt: nowSec, solidAt: nowSec + 0.3, expireAt: nowSec + 7.0 });
        }
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: impactX,
            y2: impactY,
            radius: rockRadius,
            time: nowSec,
        });
        if (anyDodged && !anyHit)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec); // ai cũng né: không vẽ đá rơi trúng đòn (tảng đá chắn đường vẫn sinh)
        return true;
    },
};
