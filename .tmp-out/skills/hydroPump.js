"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hydroPump = void 0;
const arena_1 = require("../arena");
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const passives_1 = require("../passives");
const types_1 = require("../types");
const skillTypes_1 = require("./skillTypes");
const HYDRO_PUMP_HALF_WIDTH = 20;
/**
 * Hydro Pump (Keldeo): chọn kẻ địch xa nhất trong tầm `sk.range`, phóng tia nước áp lực cao
 * xuyên hàng hết tầm `sk.range`, gây sát thương vật lý lên mọi địch trên đường tia.
 */
exports.hydroPump = {
    id: 'hydro_pump',
    tryCast(host, u, sk, nowSec) {
        let target = null;
        let maxDist = -1;
        for (const e of host.visibleEnemies(u, nowSec)) {
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d <= sk.range && d > maxDist) {
                maxDist = d;
                target = e;
            }
        }
        if (!target)
            return false;
        const mouth = (0, types_1.getUnitMouthPos)(u, target.x, target.y);
        const dx = target.x - mouth.x;
        const dy = target.y - mouth.y;
        const dist = Math.hypot(dx, dy) || 1;
        const endX = mouth.x + (dx / dist) * sk.range;
        const endY = mouth.y + (dy / dist) * sk.range;
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: mouth.x,
            y1: mouth.y,
            x2: endX,
            y2: endY,
            radius: HYDRO_PUMP_HALF_WIDTH,
            time: nowSec,
        });
        const targets = host.units.filter((e) => e.alive &&
            e.team !== u.team &&
            (0, arena_1.distToSegment)(e.x, e.y, mouth.x, mouth.y, endX, endY) <= HYDRO_PUMP_HALF_WIDTH + e.size * 0.5);
        const atk = u.stats.physicalAttack * (0, passives_1.justiceHeartPhysicalMult)(u) * ((0, combat_1.isSacredSwordActive)(u, nowSec) ? combat_1.SACRED_SWORD_ATK_MULT : 1);
        const pierce = Math.min(1, u.stats.armorPierce);
        let anyHit = false;
        for (const e of targets) {
            if ((0, combat_1.dodgeAttack)(host, e, nowSec))
                continue;
            if ((0, combat_1.blockedByProtect)(e, nowSec, constants_1.PROTECT_SKILL_COST))
                continue;
            anyHit = true;
            const effArmor = Math.max(0, e.stats.armor * (1 - pierce));
            const raw = Math.max(1, Math.round(atk * sk.multiplier - effArmor));
            const dmg = (0, combat_1.mitigate)(e, (0, passives_1.boostOutgoing)(u, raw));
            e.hp -= dmg;
            e.hurtUntil = nowSec + 0.3;
            host.hitOccurred = true;
            if (e.hp <= 0)
                host.killUnit(e, nowSec);
            if (u.stats.lifeSteal > 0 && dmg > 0) {
                u.hp = Math.min(u.maxHp, u.hp + dmg * u.stats.lifeSteal);
            }
        }
        if (targets.length > 0 && !anyHit)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec);
        return true;
    },
};
