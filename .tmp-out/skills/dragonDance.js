"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dragonDance = void 0;
const skillTypes_1 = require("./skillTypes");
/**
 * Dragon Dance: tự buff 6s (khi chưa có buff còn hiệu lực). Sim đọc `dragonDanceUntil` để nhân +40% công vật lý và +25% tốc đánh/chạy
 * (xem `isDragonDanceActive` trong combat.ts); chiêu chỉ đặt mốc thời gian + phát castEvent cho VFX.
 */
exports.dragonDance = {
    id: 'dragon_dance',
    tryCast(host, u, sk, nowSec) {
        if (u.dragonDanceUntil && nowSec < u.dragonDanceUntil)
            return false;
        u.dragonDanceUntil = nowSec + 6.0;
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: 30,
            time: nowSec,
        });
        return true;
    },
};
