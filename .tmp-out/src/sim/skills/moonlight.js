"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.moonlight = void 0;
const skillTypes_1 = require("./skillTypes");
const MOONLIGHT_TRIGGER_HP_FRAC = 0.85;
// Lượng hồi = % máu TỐI ĐA của Cresselia (người tung), áp như nhau cho mọi đồng đội trong tầm.
const MOONLIGHT_CASTER_MAX_HP_HEAL_FRAC = 0.1;
/**
 * Moonlight (Cresselia): hồi máu cho bản thân và đồng đội trong bán kính `sk.range`
 * khi có ít nhất một đồng minh (hoặc bản thân) dưới 85% máu.
 * Mỗi người được hồi `u.maxHp * MOONLIGHT_CASTER_MAX_HP_HEAL_FRAC` (theo máu của Cresselia,
 * không theo máu người nhận); hồi không vượt quá máu tối đa của người nhận.
 */
exports.moonlight = {
    id: 'moonlight',
    tryCast(host, u, sk, nowSec) {
        const r2 = sk.range * sk.range;
        const allies = host.units.filter((a) => {
            if (!a.alive || a.team !== u.team)
                return false;
            const dx = a.x - u.x;
            const dy = a.y - u.y;
            return dx * dx + dy * dy <= r2;
        });
        if (!allies.some((a) => a.hp < a.maxHp * MOONLIGHT_TRIGGER_HP_FRAC))
            return false;
        const heal = u.maxHp * MOONLIGHT_CASTER_MAX_HP_HEAL_FRAC;
        for (const a of allies) {
            a.hp = Math.min(a.maxHp, a.hp + heal);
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
            radius: sk.range,
            time: nowSec,
        });
        return true;
    },
};
