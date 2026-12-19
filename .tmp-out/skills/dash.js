"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateDash = updateDash;
const arena_1 = require("../arena");
const bush_1 = require("../bush");
const constants_1 = require("../constants");
const types_1 = require("../types");
const tactics_1 = require("../tactics");
/** Bán kính (px) quanh điểm đáp mà đồng đội đứng gần được tính là “yểm trợ”. */
const ENGAGE_SUPPORT_RADIUS = 90;
/** Biên (px) cộng vào tầm đánh khi xét một kẻ địch có “với tới” điểm đáp hay không (kẻ địch còn tiến lại được). */
const ENGAGE_THREAT_MARGIN = 30;
const ENGAGE_SUPPORT_RADIUS_SQ = ENGAGE_SUPPORT_RADIUS * ENGAGE_SUPPORT_RADIUS;
const visibleScratch = [];
/**
 * Dash tới (engage) chỉ an toàn khi số kẻ địch có thể đánh trúng điểm đáp <= 1 + số đồng đội đứng quanh đó.
 * Đối đầu 1-1 (1 mối đe dọa) luôn cho phép; điểm đáp nằm trong tầm của cả đội địch mà không có ai đi cùng thì bị chặn.
 */
function engageIsSafe(host, u, lx, ly) {
    let threats = 0;
    let support = 0;
    const units = host.units;
    for (let i = 0; i < units.length; i++) {
        const o = units[i];
        if (!o.alive || o.id === u.id)
            continue;
        const dx = o.x - lx;
        const dy = o.y - ly;
        const d2 = dx * dx + dy * dy;
        if (o.team === u.team) {
            if (d2 <= ENGAGE_SUPPORT_RADIUS_SQ)
                support++;
        }
        else {
            const r = o.stats.attackRange + (o.size + u.size) / 2 + ENGAGE_THREAT_MARGIN;
            if (d2 <= r * r)
                threats++;
        }
    }
    return threats <= 1 + support;
}
/**
 * Dash/Blink (chiêu chung, KHÔNG nằm trong vòng chiêu chính để không cướp mana chiêu đắt). Gọi mỗi tick cho mỗi quân; tự kiểm tra
 * có chiêu `dash`, đủ mana, hết hồi chiêu, không đang tụ lực. Hướng lướt theo địch gần nhất:
 *  - thoát thân (lùi) khi máu < 40% và địch trong tầm + 40px, hoặc khi tướng đánh xa bị địch dí sát (< 45% tầm đánh = kiting);
 *  - lao tới (engage) với tướng cận chiến/tầm gần khi máu >= 50% và địch cách xa vừa phải.
 * Lùi vào chân tường (< 15px di chuyển được) thì né vuông góc về giữa map. Chỉ lướt nếu quãng thực tế >= 15px.
 */
function updateDash(host, u, nowSec) {
    const dashSk = u.skills?.find((s) => s.id === 'dash');
    if (!dashSk || u.chargingSkill || u.mana < dashSk.manaCost || (u.skillCds?.[dashSk.id] ?? 0) > 0)
        return;
    visibleScratch.length = 0;
    let foe = null;
    let minD2 = Infinity;
    const units = host.units;
    for (let i = 0; i < units.length; i++) {
        const e = units[i];
        if (!e.alive || e.team === u.team || !(0, bush_1.canSee)(u, e, nowSec))
            continue;
        visibleScratch.push(e);
        const dx = e.x - u.x;
        const dy = e.y - u.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD2) {
            minD2 = d2;
            foe = e;
        }
    }
    if (!foe)
        return;
    const visible = visibleScratch;
    const fdx = foe.x - u.x;
    const fdy = foe.y - u.y;
    const fd = Math.sqrt(fdx * fdx + fdy * fdy) || 0.0001;
    const reachD = u.stats.attackRange + (u.size + foe.size) / 2;
    // Lao tới (engage) nhắm mục tiêu chiến thuật cho Sát thủ + Pháp sư (diveTarget); lùi/thoát thân vẫn tính theo địch gần nhất `foe`
    const eng = (0, tactics_1.diveTarget)(u, visible, foe);
    const edx = eng.x - u.x;
    const edy = eng.y - u.y;
    const ed = Math.sqrt(edx * edx + edy * edy) || 0.0001;
    const ereachD = u.stats.attackRange + (u.size + eng.size) / 2;
    const isRanged = u.stats.attackRange >= constants_1.RANGED_MIN_RANGE; // Lugia (100) và Ho-oh (112.5) đánh xa; Charizard (65) suýt soát, vẫn engage kiểu cận chiến
    let travel = 0;
    let dirSign = 1; // +1 lao tới địch, -1 thoát thân
    let engage = false;
    if (u.hp < u.maxHp * 0.4 && fd < reachD + 40) {
        travel = dashSk.range;
        dirSign = -1;
    }
    else if (isRanged && fd < reachD * 0.45) {
        travel = dashSk.range;
        dirSign = -1;
    }
    else if (!isRanged && u.hp >= u.maxHp * 0.5 && ed > ereachD + 40 && ed <= ereachD + dashSk.range + 40) {
        travel = Math.min(dashSk.range, ed - ereachD * 0.9);
        engage = true;
    }
    if (travel <= 0)
        return;
    // Lao tới là dịch chuyển tức thì: không được nhảy một mình vào giữa hỏa lực đối phương (hai bên mới tổ chức, đang tiến lại gần nhau)
    const mvx = engage ? edx / ed : fdx / fd; // hướng lao: tới mục tiêu engage, hoặc ra xa `foe` khi thoát thân
    const mvy = engage ? edy / ed : fdy / fd;
    if (engage && ((0, tactics_1.assassinMageDiveBlocked)(u, eng, host.units) || !engageIsSafe(host, u, u.x + mvx * travel, u.y + mvy * travel)))
        return; // Sát thủ + Pháp sư không lao Dash vào giữa cụm đông (tactics.ts)
    let finalX = (0, arena_1.clampX)(u.x + mvx * travel * dirSign, u.size);
    let finalY = (0, arena_1.clampY)(u.y + mvy * travel * dirSign, u.size);
    // Nếu lùi vào chân tường bị kẹt (< 15px), né thoát theo phương vuông góc về giữa map
    if (Math.hypot(finalX - u.x, finalY - u.y) < 15 && dirSign === -1) {
        const pdx = -fdy / fd;
        const pdy = fdx / fd;
        const sideSign = u.y < types_1.WORLD.h / 2 ? 1 : -1;
        const altX = (0, arena_1.clampX)(u.x + pdx * travel * sideSign, u.size);
        const altY = (0, arena_1.clampY)(u.y + pdy * travel * sideSign, u.size);
        if (Math.hypot(altX - u.x, altY - u.y) >= 15) {
            finalX = altX;
            finalY = altY;
        }
    }
    if (Math.hypot(finalX - u.x, finalY - u.y) >= 15) {
        const cdrD = Math.min(0.75, Math.max(0, u.stats.cooldownReduction));
        host.castEvents.push({
            casterId: u.id,
            skillId: dashSk.id,
            skillName: dashSk.name,
            x1: u.x,
            y1: u.y,
            x2: finalX,
            y2: finalY,
            radius: 20,
            time: nowSec,
        });
        u.x = finalX;
        u.y = finalY;
        u.mana = Math.max(0, u.mana - dashSk.manaCost);
        u.skillCds = u.skillCds || {};
        u.skillCds[dashSk.id] = dashSk.cooldown * (1 - cdrD);
    }
}
