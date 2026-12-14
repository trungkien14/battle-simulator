"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.psychic = void 0;
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const passives_1 = require("../passives");
const tactics_1 = require("../tactics");
const skillTypes_1 = require("./skillTypes");
/**
 * Psychic (Cresselia): sóng tâm linh đơn mục tiêu vào địch trong tầm `sk.range`,
 * gây sát thương phép và làm chậm 35% trong 1.5s.
 */
exports.psychic = {
    id: 'psychic',
    tryCast(host, u, sk, nowSec) {
        const nearby = host.visibleEnemies(u, nowSec).filter((e) => Math.hypot(e.x - u.x, e.y - u.y) <= sk.range + (u.size + e.size) / 2);
        if (nearby.length < 1)
            return false;
        const score = (e) => Math.hypot(e.x - u.x, e.y - u.y) * (0, tactics_1.chainCcFactor)(u, e, host.units);
        nearby.sort((a, b) => score(a) - score(b));
        const tgt = nearby[0];
        (0, skillTypes_1.spendSkillCost)(u, sk);
        const dodged = (0, combat_1.dodgeAttack)(host, tgt, nowSec);
        if (!dodged && !(0, combat_1.blockedByProtect)(tgt, nowSec, constants_1.PROTECT_SKILL_COST)) {
            const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, u.stats.magicPierce)));
            const dmg = (0, combat_1.mitigate)(tgt, (0, passives_1.boostOutgoing)(u, Math.max(1, Math.round(u.stats.magicAttack * sk.multiplier - effMDef))));
            tgt.hp -= dmg;
            tgt.hurtUntil = nowSec + 0.25;
            (0, combat_1.applyDebuff)(tgt, 'slow', 1.5, 0.35);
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
            radius: 34,
            time: nowSec,
        });
        if (dodged)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec);
        return true;
    },
};
