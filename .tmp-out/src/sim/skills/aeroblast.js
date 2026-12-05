"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aeroblast = void 0;
const beam_1 = require("./beam");
/**
 * Aeroblast (Lugia): tụ lực 0.35s rồi bắn luồng bão hình nón xoắn ốc tới địch XA NHẤT trong 7 ô (140px), bay 0.20s, nổ cột lốc xoáy bão khổng lồ tại đích.
 * Cơ chế tia + nổ dùng chung với Sacred Fire (xem beam.ts).
 */
exports.aeroblast = {
    id: 'aeroblast',
    tryCast: (host, u, sk, nowSec) => (0, beam_1.castBeamSkill)(host, u, sk, nowSec, { range: 7 * 20, chargeDuration: 0.35, flyDuration: 0.2, radius: 55 }),
    resolve: beam_1.resolveBeam,
};
