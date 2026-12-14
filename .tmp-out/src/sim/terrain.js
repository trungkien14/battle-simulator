"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FLAT_LAYOUT = exports.NAV_CLEARANCE = exports.NAV_CELL = exports.ASYM_CHANCE = exports.USE_MAPGEN = exports.ENABLE_TERRAIN = void 0;
exports.generateTerrain = generateTerrain;
exports.buildNav = buildNav;
exports.navSteer = navSteer;
const arena_1 = require("./arena");
const types_1 = require("./types");
const mapgen_1 = require("./mapgen");
/**
 * Địa hình KHÔNG THỂ ĐI QUA (núi, sông, hồ), sinh ngẫu nhiên mỗi lần bấm nút "Địa hình".
 * Lớp THUẦN (không import Sim): chỉ sinh bố cục + lưới dẫn đường; sim.ts lo va chạm (tái dùng cơ chế đá `Obstacle` cố định) và đặt quân.
 *
 * Quyết định thiết kế:
 * - Mọi vật cản là HÌNH TRÒN (`TerrainBlob`): sông = chuỗi hình tròn xếp theo đường cong có chừa "bến cạn" (ford); núi = cụm hình tròn. Nhờ vậy dùng lại nguyên
 *   `collideObstacles` / `knockback` / `solidObstaclePush` của đá, không thêm luật va chạm mới. Chỉ chặn DI CHUYỂN: tia/chiêu/đòn tầm xa bay qua được (sông = lợi thế cho tầm xa).
 * - Quân không có pathfinding (đi thẳng tới mục tiêu rồi trượt quanh đá tròn) nên vật cản dài sẽ kẹt cận chiến. Vì vậy có lưới dẫn đường thô (A*) và CHỈ dùng khi đường thẳng tới mục tiêu bị chặn (`navSteer`); không bị chặn thì hành vi cũ y nguyên.
 * - Công bằng: bố cục đối xứng gương hoặc đối xứng xoay 180° qua tâm sân. Mỗi bố cục phải qua `validate` (liên thông trái-phải, không chặn quá 40% sân, mọi ô trống nối nhau) nếu không sinh lại; hết lượt thì dùng sân phẳng.
 */
/** Công tắc biên dịch: false = không bao giờ sinh địa hình (nút random không làm gì). */
exports.ENABLE_TERRAIN = true;
/** true = dùng `mapgen.ts` (bố cục mới, bến cạn đo theo cung); false = bộ sinh cũ trong file này (giữ làm phương án lùi). */
exports.USE_MAPGEN = true;
/** Xác suất một lần random cho địa hình LỆCH (hai nửa sân lấy từ 2 bản đồ độc lập, không đối xứng). 0 = luôn đối xứng như cũ. */
exports.ASYM_CHANCE = 0.8;
/** Cạnh ô lưới dẫn đường (px thế giới). */
exports.NAV_CELL = 16;
/** Đệm an toàn quanh vật cản khi đánh dấu ô bị chặn (px): lớn hơn bán kính va chạm quân (0.4 * size <= 12) cộng sai số tâm ô. */
exports.NAV_CLEARANCE = 20;
/** Tỉ lệ sân (trong vùng đi được) tối đa bị chặn; vượt thì sinh lại. */
const MAX_BLOCKED_FRAC = 0.4;
/** Số lần thử sinh bố cục hợp lệ trước khi dùng sân phẳng. */
const MAX_ATTEMPTS = 12;
/** Tính lại đường đi mỗi bấy nhiêu tick (cộng lệch theo id để không cả đội tính cùng tick). */
const NAV_REPLAN_TICKS = 20;
/** Mục tiêu dịch xa hơn ngưỡng này (px) so với lúc tính đường thì tính lại ngay. */
const NAV_GOAL_DRIFT = 60;
/** Tới gần điểm dẫn đường trong bán kính này (px) thì chuyển điểm kế. */
const NAV_REACH = 14;
/** Giới hạn số lần chạy A* mỗi tick để tránh giật khung hình khi nhiều quân cùng tìm đường lúc đầu trận hoặc khi mục tiêu dời xa. */
const NAV_MAX_ASTAR_PER_TICK = 4;
exports.FLAT_LAYOUT = { id: 'flat', name: 'Đồng Bằng', blobs: [] };
const CX = types_1.WORLD.wallX;
const YC = (arena_1.ARENA_MIN_Y + arena_1.ARENA_MAX_Y) / 2;
/** Sông/dãy núi chạy từ ngoài mép trên tới ngoài mép dưới vùng đi được để không chừa khe lách ven mép. */
const Y0 = arena_1.ARENA_MIN_Y - 12;
const Y1 = arena_1.ARENA_MAX_Y + 12;
const between = (rng, a, b) => a + rng() * (b - a);
// ---------------------------------------------------------------------------------------------
// Sinh bố cục
// ---------------------------------------------------------------------------------------------
/** Xếp hình tròn bán kính r dọc đường gấp khúc (cách nhau 1.1r nên chồng nhau thành dải liền); bỏ các hình tròn cách tâm bến cạn < halfGap (bến rộng >= 2*halfGap). */
function chain(points, r, kind, fords, halfGap) {
    const step = r * 1.1;
    const out = [];
    let along = 0;
    let next = 0;
    for (let i = 0; i + 1 < points.length; i++) {
        const a = points[i];
        const b = points[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 1e-6)
            continue;
        while (next <= along + len) {
            const t = (next - along) / len;
            const x = a.x + (b.x - a.x) * t;
            const y = a.y + (b.y - a.y) * t;
            if (!fords.some((f) => Math.hypot(x - f.x, y - f.y) < halfGap))
                out.push({ x, y, r, kind });
            next += step;
        }
        along += len;
    }
    return out;
}
function verticalPath(xAt) {
    const pts = [];
    for (let y = Y0; y <= Y1; y += 12)
        pts.push({ x: xAt(y), y });
    return pts;
}
/** Nhân đôi nửa trái sang nửa phải: 'mirror' lật gương qua trục x = tâm; 'rotate' xoay 180° qua tâm sân. */
function symmetrize(half, mode) {
    const out = half.slice();
    for (const b of half)
        out.push({ ...b, x: 2 * CX - b.x, y: mode === 'rotate' ? 2 * YC - b.y : b.y });
    return out;
}
/** Rải núi (cụm 1-3 hình tròn) và ao (1 hình tròn) trong x∈[xMin,xMax], cách nhau và cách `avoid` >= 70px mép-mép để còn lối đi. */
function scatter(rng, count, avoid, xMin, xMax, pondChance) {
    const out = [];
    const spots = avoid.map((b) => ({ x: b.x, y: b.y, r: b.r }));
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 30; tries++) {
        const pond = rng() < pondChance;
        const r = pond ? between(rng, 20, 30) : between(rng, 24, 42);
        const x = between(rng, xMin + r, xMax - r);
        const y = between(rng, arena_1.ARENA_MIN_Y, arena_1.ARENA_MAX_Y);
        if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < s.r + r + 70))
            continue;
        out.push({ x, y, r, kind: pond ? 'water' : 'mountain' });
        spots.push({ x, y, r });
        placed++;
        if (!pond && rng() < 0.6) {
            const sats = 1 + Math.floor(rng() * 2);
            for (let j = 0; j < sats; j++) {
                const ang = rng() * Math.PI * 2;
                const rs = between(rng, 18, 30);
                const sx = x + Math.cos(ang) * r * 0.9;
                const sy = y + Math.sin(ang) * r * 0.9;
                out.push({ x: sx, y: sy, r: rs, kind: 'mountain' });
                spots.push({ x: sx, y: sy, r: rs });
            }
        }
    }
    return out;
}
/** Sông Giữa: một con sông uốn lượn dọc tâm sân (đối xứng xoay), 2-3 bến cạn, vài đồi hai bên. */
function buildRiverCenter(rng) {
    const r = between(rng, 14, 18);
    const amp = between(rng, 40, 110);
    const k = between(rng, 0.008, 0.016);
    const xAt = (y) => CX + amp * Math.sin(k * (y - YC)); // hàm lẻ quanh YC nên đối xứng xoay 180°
    const fy = between(rng, arena_1.ARENA_MIN_Y + 50, YC - 50);
    const fords = [
        { x: xAt(fy), y: fy },
        { x: xAt(2 * YC - fy), y: 2 * YC - fy },
    ];
    if (rng() < 0.4)
        fords.push({ x: xAt(YC), y: YC });
    const water = chain(verticalPath(xAt), r, 'water', fords, between(rng, 60, 80));
    const hills = scatter(rng, 2 + Math.floor(rng() * 3), water, 40, CX - 150, 0.1);
    return [...water, ...symmetrize(hills, 'rotate')];
}
/** Song Hà: hai con sông dọc, mỗi con nằm trong lãnh thổ một đội (đối xứng gương), 2 bến cạn mỗi sông. */
function buildTwinRivers(rng) {
    const r = between(rng, 14, 18);
    const x0 = CX - between(rng, 200, 330);
    const amp = between(rng, 20, 70);
    const k = between(rng, 0.008, 0.018);
    const ph = between(rng, 0, Math.PI * 2);
    const xAt = (y) => x0 + amp * Math.sin(k * (y - YC) + ph);
    const f1 = between(rng, arena_1.ARENA_MIN_Y + 50, YC - 30);
    const f2 = between(rng, YC + 30, arena_1.ARENA_MAX_Y - 50);
    const fords = [f1, f2].map((y) => ({ x: xAt(y), y }));
    const water = chain(verticalPath(xAt), r, 'water', fords, between(rng, 60, 80));
    const hills = scatter(rng, 2 + Math.floor(rng() * 3), water, 40, CX - 70, 0.15);
    return symmetrize([...water, ...hills], 'mirror');
}
/** Hẻm Núi: dãy núi chắn dọc tâm sân chỉ chừa MỘT cửa ải rộng 200-250px (nút thắt cổ chai), thêm đồi hai bên. */
function buildMountainPass(rng) {
    const r = between(rng, 32, 40);
    const yp = between(rng, YC - 90, YC + 90);
    const ridge = chain([{ x: CX, y: Y0 }, { x: CX, y: Y1 }], r, 'mountain', [{ x: CX, y: yp }], between(rng, 100, 125));
    const hills = scatter(rng, 3 + Math.floor(rng() * 3), ridge, 40, CX - 110, 0.15);
    return [...ridge, ...symmetrize(hills, 'mirror')];
}
/** Cao Nguyên: núi và ao rải rải khắp hai nửa sân. */
function buildHighland(rng) {
    const half = scatter(rng, 5 + Math.floor(rng() * 4), [], 40, CX - 60, 0.25);
    return symmetrize(half, rng() < 0.5 ? 'mirror' : 'rotate');
}
/** Sông Chéo: sông chạy chéo qua tâm sân (đối xứng xoay), 2-3 bến cạn. */
function buildDiagonalRiver(rng) {
    const r = between(rng, 14, 18);
    const len = between(rng, 170, 300);
    const down = rng() < 0.5;
    const a = { x: CX - len, y: down ? Y0 : Y1 };
    const b = { x: CX + len, y: down ? Y1 : Y0 };
    const at = (s) => ({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s });
    const s1 = between(rng, 0.18, 0.36);
    const fords = [at(s1), at(1 - s1)];
    if (rng() < 0.4)
        fords.push(at(0.5));
    const water = chain([a, b], r, 'water', fords, between(rng, 60, 80));
    const hills = scatter(rng, 2 + Math.floor(rng() * 3), water, 40, CX - 100, 0.15);
    return [...water, ...symmetrize(hills, 'rotate')];
}
/** Hồ Trung Tâm: hồ lớn chặn giữa sân, hai đội phải đi vòng trên/dưới (hợp với chiến thuật gọng kìm), kèm đồi. */
function buildLake(rng) {
    const R = between(rng, 55, 80);
    const sp = 28;
    const water = [];
    let row = 0;
    for (let gy = -R; gy <= R; gy += sp * 0.87, row++) {
        for (let gx = -R + (row % 2) * (sp / 2); gx <= R; gx += sp) {
            if (Math.hypot(gx, gy) <= R)
                water.push({ x: CX + gx, y: YC + gy, r: 21, kind: 'water' });
        }
    }
    const hills = scatter(rng, 3 + Math.floor(rng() * 3), water, 40, CX - 110, 0.1);
    return [...water, ...symmetrize(hills, 'rotate')];
}
const ARCHETYPES = [
    { id: 'river_center', name: 'Sông Giữa', weight: 1, build: buildRiverCenter },
    { id: 'river_twin', name: 'Song Hà', weight: 1, build: buildTwinRivers },
    { id: 'mountain_pass', name: 'Hẻm Núi', weight: 1, build: buildMountainPass },
    { id: 'highland', name: 'Cao Nguyên', weight: 1.3, build: buildHighland },
    { id: 'river_diagonal', name: 'Sông Chéo', weight: 1, build: buildDiagonalRiver },
    { id: 'lake', name: 'Hồ Trung Tâm', weight: 1, build: buildLake },
    { id: 'flat', name: 'Đồng Bằng', weight: 0.4, build: () => [] },
];
/**
 * Địa hình LỆCH: sinh 2 bản đồ độc lập rồi ghép (x < tâm lấy từ A, x > tâm lấy từ B; vật nằm đúng trục giữa như tường Hẻm Núi lấy từ cả hai nên không mất khung của bên nào).
 * Một nửa số lần B CÙNG loại bố cục với A nhưng khác seed (cùng loại, hai bên sắp xếp khác nhau), nửa còn lại B tự chọn loại (hai bên khác loại).
 * Không còn đối xứng đảm bảo công bằng nên chỉ dựa `validate` (liên thông trái-phải, <= 40% bị chặn); hết MAX_ATTEMPTS không đạt thì trả null để dùng bộ sinh đối xứng.
 */
function generateAsymmetric(rng) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const seedA = Math.floor(rng() * 4294967296) >>> 0;
        const seedB = Math.floor(rng() * 4294967296) >>> 0;
        const sameLayout = rng() < 0.5;
        try {
            const a = (0, mapgen_1.generateMap)(seedA);
            const b = (0, mapgen_1.generateMap)(seedB, sameLayout ? a.layout : undefined);
            const blobs = [];
            for (const c of a.terrain)
                if (c.x <= CX + 0.5)
                    blobs.push({ x: c.x, y: c.y, r: c.r, kind: c.kind });
            for (const c of b.terrain)
                if (c.x >= CX - 0.5)
                    blobs.push({ x: c.x, y: c.y, r: c.r, kind: c.kind });
            if (blobs.length > 0 && !validate(blobs))
                continue;
            const nameA = mapgen_1.LAYOUTS.find((l) => l.id === a.layout)?.name ?? a.layout;
            const nameB = mapgen_1.LAYOUTS.find((l) => l.id === b.layout)?.name ?? b.layout;
            return { id: a.layout, name: a.layout === b.layout ? `${nameA} (lệch)` : `${nameA} + ${nameB}`, blobs };
        }
        catch {
            // generateMap hết 40 lượt: thử seed khác
        }
    }
    return null;
}
/** Sinh một bố cục ngẫu nhiên hợp lệ từ `rng` (có seed nên tất định theo chuỗi gọi). */
function generateTerrain(rng) {
    if (!exports.ENABLE_TERRAIN)
        return exports.FLAT_LAYOUT;
    if (exports.USE_MAPGEN) {
        if (rng() < exports.ASYM_CHANCE) {
            const asym = generateAsymmetric(rng);
            if (asym)
                return asym;
        }
        // Mỗi lần thử tiêu đúng 1 giá trị rng (tất định theo chuỗi gọi); seed khác nhau cho ra bố cục khác nhau.
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            const seed = Math.floor(rng() * 4294967296) >>> 0;
            try {
                const m = (0, mapgen_1.generateMap)(seed);
                const blobs = m.terrain.map((c) => ({ x: c.x, y: c.y, r: c.r, kind: c.kind }));
                if (blobs.length === 0 || validate(blobs)) {
                    const name = mapgen_1.LAYOUTS.find((l) => l.id === m.layout)?.name ?? m.layout;
                    return { id: m.layout, name, blobs };
                }
            }
            catch {
                // generateMap hết 40 lượt: thử seed khác, cuối cùng rơi về bộ sinh cũ bên dưới
            }
        }
    }
    const total = ARCHETYPES.reduce((s, a) => s + a.weight, 0);
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        let pick = rng() * total;
        let arch = ARCHETYPES[ARCHETYPES.length - 1];
        for (const a of ARCHETYPES) {
            pick -= a.weight;
            if (pick < 0) {
                arch = a;
                break;
            }
        }
        const blobs = arch.build(rng);
        if (blobs.length === 0 || validate(blobs))
            return { id: arch.id, name: arch.name, blobs };
    }
    return exports.FLAT_LAYOUT;
}
function buildNav(blobs) {
    const cols = Math.ceil(types_1.WORLD.w / exports.NAV_CELL);
    const rows = Math.ceil(types_1.WORLD.h / exports.NAV_CELL);
    const blocked = new Uint8Array(cols * rows);
    for (const b of blobs) {
        const rr = b.r + exports.NAV_CLEARANCE;
        const x0 = Math.max(0, Math.floor((b.x - rr) / exports.NAV_CELL));
        const x1 = Math.min(cols - 1, Math.floor((b.x + rr) / exports.NAV_CELL));
        const y0 = Math.max(0, Math.floor((b.y - rr) / exports.NAV_CELL));
        const y1 = Math.min(rows - 1, Math.floor((b.y + rr) / exports.NAV_CELL));
        for (let cy = y0; cy <= y1; cy++) {
            for (let cx = x0; cx <= x1; cx++) {
                const px = (cx + 0.5) * exports.NAV_CELL;
                const py = (cy + 0.5) * exports.NAV_CELL;
                if (Math.hypot(px - b.x, py - b.y) < rr)
                    blocked[cy * cols + cx] = 1;
            }
        }
    }
    const n = cols * rows;
    return {
        cols,
        rows,
        blocked,
        routes: new Map(),
        g: new Float32Array(n),
        parent: new Int32Array(n),
        seen: new Int32Array(n),
        done: new Int32Array(n),
        stamp: 0,
        heapF: new Float32Array(n * 8),
        heapN: new Int32Array(n * 8),
        budgetTick: -1,
        budgetUsed: 0,
    };
}
function cellOf(nav, x, y) {
    const cx = Math.min(nav.cols - 1, Math.max(0, Math.floor(x / exports.NAV_CELL)));
    const cy = Math.min(nav.rows - 1, Math.max(0, Math.floor(y / exports.NAV_CELL)));
    return cy * nav.cols + cx;
}
/** Đoạn (x1,y1)->(x2,y2) có không vướng ô bị chặn không (bỏ qua ~24px ở mỗi đầu vì quân/mục tiêu có thể đang đứng sát vật cản). */
function segmentClear(nav, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1)
        return true;
    const n = Math.ceil(len / 8);
    for (let i = 1; i < n; i++) {
        const t = i / n;
        const along = t * len;
        if (along < 24 || len - along < 24)
            continue;
        if (nav.blocked[cellOf(nav, x1 + dx * t, y1 + dy * t)] === 1)
            return false;
    }
    return true;
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DY = [0, 0, 1, -1, 1, -1, 1, -1];
/** A* 8 hướng (không cắt góc) trên lưới; trả các điểm (tâm ô) từ sau ô xuất phát tới đích, hoặc null nếu không có đường. */
function findPath(nav, sx, sy, tx, ty) {
    const { cols, rows, blocked, g, parent, seen, done, heapF, heapN } = nav;
    const s = cellOf(nav, sx, sy);
    let goal = cellOf(nav, tx, ty);
    const targetFree = blocked[goal] === 0;
    if (!targetFree) {
        // Đích đang nằm trong vùng đệm của vật cản: lấy ô trống gần nhất quanh đó
        const gx0 = goal % cols;
        const gy0 = Math.floor(goal / cols);
        let found = -1;
        for (let rad = 1; rad <= 4 && found < 0; rad++) {
            let bd = Infinity;
            for (let dy = -rad; dy <= rad; dy++) {
                for (let dx = -rad; dx <= rad; dx++) {
                    const cx = gx0 + dx;
                    const cy = gy0 + dy;
                    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows)
                        continue;
                    const idx = cy * cols + cx;
                    if (blocked[idx] === 1)
                        continue;
                    const d = dx * dx + dy * dy;
                    if (d < bd) {
                        bd = d;
                        found = idx;
                    }
                }
            }
        }
        if (found < 0)
            return null;
        goal = found;
    }
    const goalX = goal % cols;
    const goalY = Math.floor(goal / cols);
    const h = (i) => {
        const dx = Math.abs((i % cols) - goalX);
        const dy = Math.abs(Math.floor(i / cols) - goalY);
        return dx + dy - 0.5858 * Math.min(dx, dy);
    };
    nav.stamp++;
    const st = nav.stamp;
    let hs = 0;
    const push = (f, node) => {
        let i = hs++;
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (heapF[p] <= f)
                break;
            heapF[i] = heapF[p];
            heapN[i] = heapN[p];
            i = p;
        }
        heapF[i] = f;
        heapN[i] = node;
    };
    const pop = () => {
        const top = heapN[0];
        hs--;
        const lf = heapF[hs];
        const ln = heapN[hs];
        let i = 0;
        for (;;) {
            let c = 2 * i + 1;
            if (c >= hs)
                break;
            if (c + 1 < hs && heapF[c + 1] < heapF[c])
                c++;
            if (heapF[c] >= lf)
                break;
            heapF[i] = heapF[c];
            heapN[i] = heapN[c];
            i = c;
        }
        heapF[i] = lf;
        heapN[i] = ln;
        return top;
    };
    seen[s] = st;
    g[s] = 0;
    parent[s] = -1;
    push(h(s), s);
    while (hs > 0) {
        const cur = pop();
        if (done[cur] === st)
            continue;
        done[cur] = st;
        if (cur === goal)
            break;
        const cx = cur % cols;
        const cy = Math.floor(cur / cols);
        for (let k = 0; k < 8; k++) {
            const nx = cx + DX[k];
            const ny = cy + DY[k];
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows)
                continue;
            const ni = ny * cols + nx;
            if (blocked[ni] === 1 || done[ni] === st)
                continue;
            if (k >= 4 && (blocked[cy * cols + nx] === 1 || blocked[ny * cols + cx] === 1))
                continue; // không cắt góc vật cản
            const ng = g[cur] + (k < 4 ? 1 : 1.4142);
            if (seen[ni] !== st || ng < g[ni]) {
                seen[ni] = st;
                g[ni] = ng;
                parent[ni] = cur;
                push(ng + h(ni), ni);
            }
        }
    }
    if (done[goal] !== st)
        return null;
    const rev = [];
    for (let c = goal; c !== s && c >= 0; c = parent[c]) {
        rev.push({ x: ((c % cols) + 0.5) * exports.NAV_CELL, y: (Math.floor(c / cols) + 0.5) * exports.NAV_CELL });
    }
    rev.reverse();
    if (targetFree && rev.length > 0)
        rev[rev.length - 1] = { x: tx, y: ty };
    return rev;
}
/**
 * Hướng đi (vector đơn vị) để quân `id` ở (ux,uy) vòng tới mục tiêu (tx,ty) qua lối đi, hoặc null nếu đường thẳng không bị chặn
 * (khi đó sim giữ nguyên luật đi cũ) hoặc không có đường. Đường đi lưu theo id quân, tính lại mỗi ~0.7s hoặc khi mục tiêu dời xa;
 * mỗi tick tự rút ngắn đường (nhảy tới điểm xa nhất đang nhìn thấy). Không dùng rng, không đổi trạng thái sim.
 */
function navSteer(nav, id, ux, uy, tx, ty, tick) {
    if (segmentClear(nav, ux, uy, tx, ty)) {
        nav.routes.delete(id);
        return null;
    }
    let r = nav.routes.get(id);
    if (!r || tick >= r.nextPlan || Math.hypot(r.gx - tx, r.gy - ty) > NAV_GOAL_DRIFT) {
        if (nav.budgetTick !== tick) {
            nav.budgetTick = tick;
            nav.budgetUsed = 0;
        }
        if (nav.budgetUsed < NAV_MAX_ASTAR_PER_TICK) {
            nav.budgetUsed++;
            const pts = findPath(nav, ux, uy, tx, ty);
            if (!pts || pts.length === 0) {
                nav.routes.delete(id);
                return null;
            }
            r = { pts, i: 0, gx: tx, gy: ty, nextPlan: tick + NAV_REPLAN_TICKS + (id % 10) };
            nav.routes.set(id, r);
        }
        else if (!r) {
            return null;
        }
    }
    let advanced = true;
    while (advanced && r.i < r.pts.length - 1) {
        advanced = false;
        const cur = r.pts[r.i];
        const nxt = r.pts[r.i + 1];
        if (Math.hypot(cur.x - ux, cur.y - uy) < NAV_REACH || segmentClear(nav, ux, uy, nxt.x, nxt.y)) {
            r.i++;
            advanced = true;
        }
    }
    const wp = r.pts[r.i];
    const dx = wp.x - ux;
    const dy = wp.y - uy;
    const d = Math.hypot(dx, dy);
    if (d < 1)
        return null;
    return { x: dx / d, y: dy / d };
}
/** Bố cục hợp lệ: không chặn quá MAX_BLOCKED_FRAC vùng đi được, và mọi ô trống nối liền từ mép trái sang mép phải (bến cạn/cửa ải đủ rộng cho quân lớn nhất). */
function validate(blobs) {
    const nav = buildNav(blobs);
    const { cols, blocked } = nav;
    const rowMin = Math.floor(arena_1.ARENA_MIN_Y / exports.NAV_CELL);
    const rowMax = Math.floor(arena_1.ARENA_MAX_Y / exports.NAV_CELL);
    let free = 0;
    let blk = 0;
    for (let cy = rowMin; cy <= rowMax; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            if (blocked[cy * cols + cx] === 1)
                blk++;
            else
                free++;
        }
    }
    if (free === 0 || blk > (free + blk) * MAX_BLOCKED_FRAC)
        return false;
    const visited = new Uint8Array(nav.cols * nav.rows);
    const stack = [];
    for (let cy = rowMin; cy <= rowMax && stack.length === 0; cy++) {
        const idx = cy * cols + 2;
        if (blocked[idx] === 0) {
            visited[idx] = 1;
            stack.push(idx);
        }
    }
    if (stack.length === 0)
        return false;
    let reached = 0;
    let reachedRight = false;
    while (stack.length > 0) {
        const cur = stack.pop();
        reached++;
        const cx = cur % cols;
        const cy = Math.floor(cur / cols);
        if (cx >= cols - 3)
            reachedRight = true;
        for (let k = 0; k < 4; k++) {
            const nx = cx + DX[k];
            const ny = cy + DY[k];
            if (nx < 0 || nx >= cols || ny < rowMin || ny > rowMax)
                continue;
            const ni = ny * cols + nx;
            if (blocked[ni] === 1 || visited[ni] === 1)
                continue;
            visited[ni] = 1;
            stack.push(ni);
        }
    }
    return reachedRight && reached >= free * 0.97;
}
