"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recover = void 0;
const skillTypes_1 = require("./skillTypes");
/**
 * Recover: hồi `multiplier * maxHp` máu khi máu < 50%. Dùng tức thì (không tụ lực), chỉ phát castEvent để VFX vẽ quầng hồi máu.
 */
exports.recover = {
    id: 'recover',
    tryCast(host, u, sk, nowSec) {
        if (u.hp >= u.maxHp * 0.5)
            return false;
        const heal = u.maxHp * sk.multiplier;
        u.hp = Math.min(u.maxHp, u.hp + heal);
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: 36,
            time: nowSec,
        });
        return true;
    },
};
