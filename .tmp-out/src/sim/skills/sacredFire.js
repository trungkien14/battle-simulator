"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sacredFire = void 0;
const beam_1 = require("./beam");
/**
 * Sacred Fire (Ho-oh): tụ lực 0.25s rồi bắn luồng thánh hỏa tới địch XA NHẤT trong `sk.range`, bay 0.16s, nổ bùng bán kính 55px.
 * Cơ chế tia + nổ dùng chung với Aeroblast (xem beam.ts).
 */
exports.sacredFire = {
    id: 'sacred_fire',
    tryCast: (host, u, sk, nowSec) => (0, beam_1.castBeamSkill)(host, u, sk, nowSec, { range: sk.range, chargeDuration: 0.25, flyDuration: 0.16, radius: 55 }),
    resolve: beam_1.resolveBeam,
};
