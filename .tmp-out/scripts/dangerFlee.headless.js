"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Kiểm thử headless B1 (né chủ động vùng `danger`): đặt 1 quân đội 1 vào trong vùng Road Roller giả của đội 0,
 * chạy 4.6s sim, đo: bao lâu thì ra khỏi vùng, có đổi chiều ngang (rung) không, có vào lại vùng TRƯỚC khi hết hiệu lực không.
 * Chạy (cần Node + typescript; thư mục gốc dự án):
 *   npx tsc --ignoreConfig --ignoreDeprecations 6.0 --outDir .tmp-out --module commonjs --moduleResolution node10 --target ES2020 --strict --skipLibCheck scripts/dangerFlee.headless.ts
 *   node .tmp-out/scripts/dangerFlee.headless.js
 * Kỳ vọng: mọi ca "ra sau Xs", đổi chiều ngang=0, và lần "vào lại" duy nhất (nếu có) rơi ở t~4.57 = lúc vùng hết hiệu lực.
 */
const sim_1 = require("../src/sim/sim");
const stats_1 = require("../src/sim/stats");
const DT = 1 / 30;
const R = 65;
const UNTIL = 4.6;
function def(id, range, size = 24) {
    return { id, name: id, color: '#fff', size, stats: (0, stats_1.makeStats)({ maxHp: 1e6, attackRange: range, physicalAttack: 1, moveSpeed: 40 }) };
}
const cases = [
    { name: 'melee trong vùng', range: 14, x: 900, y: 180 },
    { name: 'tầm xa trong vùng', range: 100, x: 900, y: 180 },
    { name: 'tâm đúng', range: 14, x: 880, y: 180 },
    { name: 'sát mép trên', range: 14, x: 890, y: 60, cx: 880, cy: 60 },
    { name: 'sát mép dưới', range: 100, x: 890, y: 320, cx: 880, cy: 320 },
];
for (const c of cases) {
    const CX = c.cx ?? 880;
    const CY = c.cy ?? 180;
    const sim = new sim_1.Sim(7);
    sim.place(def('foe', c.range), 0, 300, 180);
    const u = sim.place(def('me', c.range), 1, c.x, c.y);
    if (!u) {
        console.log(`${c.name}: place() trả null (tọa độ ngoài sân)`);
        continue;
    }
    sim.start();
    sim.castEvents.push({
        casterId: -1, skillId: 'road_roller', skillName: 'RR', x1: 0, y1: 0, x2: CX, y2: CY, time: 0,
        danger: { x: CX, y: CY, r: R, fromSec: 0, untilSec: UNTIL, team: 0 },
    });
    const reach = R + u.size / 2 + 18; // cùng biên với dangerAvoidDir/entersDangerZone
    let exitTick = -1;
    let reentries = 0;
    let flips = 0;
    let prevDx = 0;
    let wasOut = false;
    for (let t = 0; t < Math.round(UNTIL / DT); t++) {
        const px = u.x;
        sim.step(DT);
        const out = Math.hypot(u.x - CX, u.y - CY) >= reach;
        if (out && exitTick < 0)
            exitTick = t;
        if (wasOut && !out) {
            reentries++;
            console.log(`  [vào lại] ${c.name} t=${(t * DT).toFixed(2)}`);
        }
        if (out) {
            const dx = Math.sign(u.x - px);
            if (dx !== 0 && prevDx !== 0 && dx !== prevDx)
                flips++;
            if (dx !== 0)
                prevDx = dx;
        }
        wasOut = out;
    }
    console.log(`${c.name}: ra sau ${exitTick < 0 ? 'KHÔNG RA' : (exitTick * DT).toFixed(2) + 's'}, vào lại=${reentries}, đổi chiều ngang=${flips}`);
}
