"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.protect = void 0;
const constants_1 = require("../constants");
const skillTypes_1 = require("./skillTypes");
/**
 * Protect: dựng khiên 3 điểm khi máu < 75% và chưa có khiên còn hiệu lực. Khiên chặn đòn thường (trừ 1) và đòn chiêu (trừ 3)
 * qua `blockedByProtect` (combat.ts); thời hạn an toàn PROTECT_MAX_DURATION. Bản thân chiêu chỉ đặt trạng thái + phát castEvent cho VFX.
 */
exports.protect = {
    id: 'protect',
    tryCast(host, u, sk, nowSec) {
        if (!(u.hp < u.maxHp * 0.75 && (!u.protectUntil || nowSec >= u.protectUntil)))
            return false;
        u.protectUntil = nowSec + constants_1.PROTECT_MAX_DURATION;
        u.protectCharges = constants_1.PROTECT_CHARGES;
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: 26,
            time: nowSec,
            chargeDuration: 1.5,
        });
        return true;
    },
};
