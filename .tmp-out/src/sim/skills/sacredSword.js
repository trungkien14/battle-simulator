"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sacredSword = void 0;
const combat_1 = require("../combat");
const skillTypes_1 = require("./skillTypes");
const SACRED_SWORD_DURATION = 6.5;
/**
 * Sacred Sword (Keldeo): tự cường hóa bản thân trong 6.5s (+30% công vật lý, +20% tốc đánh),
 * đồng thời cường hóa sừng trên đầu thành thanh kiếm năng lượng vàng cam.
 */
exports.sacredSword = {
    id: 'sacred_sword',
    tryCast(_host, u, sk, nowSec) {
        if ((0, combat_1.isSacredSwordActive)(u, nowSec))
            return false;
        u.sacredSwordUntil = nowSec + SACRED_SWORD_DURATION;
        (0, skillTypes_1.spendSkillCost)(u, sk);
        _host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: 28,
            time: nowSec,
        });
        return true;
    },
};
