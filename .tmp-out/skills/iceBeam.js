"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.iceBeam = void 0;
const arena_1 = require("../arena");
const combat_1 = require("../combat");
const types_1 = require("../types");
const kyuremAoe_1 = require("./kyuremAoe");
const skillTypes_1 = require("./skillTypes");
const ICE_BEAM_HALF_WIDTH = 22;
const ICE_BEAM_STUN_CHANCE = 0.4;
const ICE_BEAM_STUN_DUR = 2;
/**
 * Ice Beam (Black Kyurem): chọn kẻ địch xa nhất trong tầm `sk.range`, phóng tia băng xanh lam
 * xuyên hàng hết tầm `sk.range`, gây sát thương AOE mọi địch trên đường tia (40% đóng băng 2s).
 */
exports.iceBeam = {
    id: 'ice_beam',
    tryCast(host, u, sk, nowSec) {
        let target = null;
        let maxDist = -1;
        for (const e of host.units) {
            if (!e.alive || e.team === u.team)
                continue;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d <= sk.range && d > maxDist) {
                maxDist = d;
                target = e;
            }
        }
        if (!target)
            return false;
        const mouth = (0, types_1.getUnitMouthPos)(u);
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
            radius: ICE_BEAM_HALF_WIDTH,
            time: nowSec,
        });
        const targets = host.units.filter((e) => e.alive &&
            e.team !== u.team &&
            (0, arena_1.distToSegment)(e.x, e.y, mouth.x, mouth.y, endX, endY) <= ICE_BEAM_HALF_WIDTH + e.size * 0.5);
        const anyHit = (0, kyuremAoe_1.applyKyuremAoe)(host, u, targets, sk.multiplier, ICE_BEAM_STUN_CHANCE, ICE_BEAM_STUN_DUR, nowSec);
        if (targets.length > 0 && !anyHit)
            (0, combat_1.cutSkillVfx)(host, u, sk.id, nowSec);
        return true;
    },
};
