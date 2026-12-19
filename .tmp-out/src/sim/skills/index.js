"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateRoadRollerCharge = exports.updateMegaEvolution = exports.updateDash = void 0;
exports.castReadySkills = castReadySkills;
exports.resolveChargedSkill = resolveChargedSkill;
const bush_1 = require("../bush");
const aeroblast_1 = require("./aeroblast");
const beam_1 = require("./beam");
const braveBird_1 = require("./braveBird");
const dragonAscent_1 = require("./dragonAscent");
const dragonClaw_1 = require("./dragonClaw");
const dragonDance_1 = require("./dragonDance");
const earthquake_1 = require("./earthquake");
const flareBlitz_1 = require("./flareBlitz");
const protect_1 = require("./protect");
const recover_1 = require("./recover");
const rockSlide_1 = require("./rockSlide");
const sacredFire_1 = require("./sacredFire");
const timeStop_1 = require("./timeStop");
const roadRoller_1 = require("./roadRoller");
const teleport_1 = require("./teleport");
const freezeShock_1 = require("./freezeShock");
const fusionBolt_1 = require("./fusionBolt");
const iceBeam_1 = require("./iceBeam");
const moonlight_1 = require("./moonlight");
const safeguard_1 = require("./safeguard");
const psychic_1 = require("./psychic");
const hydroPump_1 = require("./hydroPump");
const secretSword_1 = require("./secretSword");
const sacredSword_1 = require("./sacredSword");
const whirlwind_1 = require("./whirlwind");
var dash_1 = require("./dash");
Object.defineProperty(exports, "updateDash", { enumerable: true, get: function () { return dash_1.updateDash; } });
var megaEvolution_1 = require("./megaEvolution");
Object.defineProperty(exports, "updateMegaEvolution", { enumerable: true, get: function () { return megaEvolution_1.updateMegaEvolution; } });
var roadRoller_2 = require("./roadRoller");
Object.defineProperty(exports, "updateRoadRollerCharge", { enumerable: true, get: function () { return roadRoller_2.updateRoadRollerCharge; } });
/**
 * Danh sách chiêu theo id. THÊM CHIÊU MỚI: tạo file `skills/<tên>.ts` export một `SkillModule`, rồi thêm vào mảng này
 * (và thêm skill vào units.json). Chiêu có pha tụ lực/lao tới thì viết thêm `resolve`.
 */
const SKILL_MODULES = [
    recover_1.recover,
    whirlwind_1.whirlwind,
    aeroblast_1.aeroblast,
    sacredFire_1.sacredFire,
    braveBird_1.braveBird,
    protect_1.protect,
    dragonDance_1.dragonDance,
    dragonClaw_1.dragonClaw,
    flareBlitz_1.flareBlitz,
    dragonAscent_1.dragonAscent,
    earthquake_1.earthquake,
    rockSlide_1.rockSlide,
    timeStop_1.timeStop,
    roadRoller_1.roadRoller,
    teleport_1.teleport,
    freezeShock_1.freezeShock,
    fusionBolt_1.fusionBolt,
    iceBeam_1.iceBeam,
    moonlight_1.moonlight,
    safeguard_1.safeguard,
    psychic_1.psychic,
    hydroPump_1.hydroPump,
    secretSword_1.secretSword,
    sacredSword_1.sacredSword,
];
const BY_ID = new Map(SKILL_MODULES.map((m) => [m.id, m]));
/**
 * Xét các chiêu của `u` theo thứ tự khai báo: chiêu đầu tiên đủ mana + hết hồi chiêu + thỏa điều kiện chiến thuật (`tryCast` trả true) được tung,
 * các chiêu sau bỏ qua trong tick này. Dash không nằm ở đây (xem updateDash).
 */
function castReadySkills(host, u, nowSec) {
    if (!u.skills)
        return;
    for (const sk of u.skills) {
        if (sk.id === 'dash')
            continue;
        if (u.mana >= sk.manaCost && (u.skillCds?.[sk.id] ?? 0) <= 0) {
            const mod = BY_ID.get(sk.id);
            if (mod && mod.tryCast(host, u, sk, nowSec)) {
                u.revealUntil = Math.max(u.revealUntil ?? 0, nowSec + bush_1.BUSH_REVEAL_SEC);
                break;
            }
        }
    }
}
/**
 * Áp hiệu ứng khi chiêu tụ lực của `u` kết thúc: dùng `resolve` của chiêu đó; chiêu không có module riêng được coi là chiêu tia (`resolveBeam`).
 */
function resolveChargedSkill(host, u, nowSec) {
    const cs = u.chargingSkill;
    if (!cs)
        return;
    u.revealUntil = Math.max(u.revealUntil ?? 0, nowSec + bush_1.BUSH_REVEAL_SEC);
    const mod = BY_ID.get(cs.skillId);
    if (mod?.resolve)
        mod.resolve(host, u, cs, nowSec);
    else
        (0, beam_1.resolveBeam)(host, u, cs, nowSec);
}
