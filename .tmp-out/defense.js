"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFENSE_MAX_DIST_FROM_CENTER = exports.DEFENSE_HALF_MARGIN = exports.DEFENSE_MIN_VERTICALITY = exports.DEFENSE_MIN_WALL = exports.DEFENSE_MAX_GAP = exports.DEFENSE_MIN_GAP = void 0;
exports.findChokes = findChokes;
exports.pickDefensePoint = pickDefensePoint;
exports.defensePoint = defensePoint;
const terrain_1 = require("./terrain");
const types_1 = require("./types");
/**
 * ĐIỂM THỦ (B23, bước 1): tìm CỔ CHAI / bến cạn trong địa hình để sau này kế hoạch đội 'defend' đặt tiền tuyến chặn ở đó.
 * Lớp THUẦN: chỉ đọc danh sách `TerrainBlob` (cùng nguồn với `sim.terrain.blobs`), không rng, không trạng thái, KHÔNG nối vào sim.
 * Hiện CHỈ dùng để vẽ chấm điểm thủ ở `planOverlay.ts` (kiểm tra có tìm đúng cổ chai không) -> không đổi kết quả trận.
 *
 * Cổ chai = khe giữa 2 CỤM vật cản khác nhau (cụm = các blob chạm nhau, như một đoạn sông/dãy núi) thỏa:
 * (1) khe mép-mép trong [DEFENSE_MIN_GAP, DEFENSE_MAX_GAP]: đủ rộng cho quân lọt (2x NAV_CLEARANCE) nhưng đủ hẹp để dồn địch vào một cửa;
 * (2) cả hai cụm dài >= DEFENSE_MIN_WALL (loại ao/đá lẻ giữa đồng trống, vì đi vòng được nên không phải cổ chai);
 * (3) trục khe gần phương dọc (|dy|/d >= DEFENSE_MIN_VERTICALITY) vì địch tiến theo trục ngang: khe nằm dọc tường chắn mới là cửa;
 * (4) tâm khe không bị blob thứ ba chặn.
 * Sông trong terrain.ts/mapgen.ts là chuỗi blob chồng nhau chừa bến cạn, nên bến cạn chính là khe giữa hai đoạn chuỗi.
 */
/** Khe mép-mép nhỏ nhất (px) quân còn lọt: khớp đệm lưới dẫn đường (hai bên mỗi bên NAV_CLEARANCE) cộng dư 4. */
exports.DEFENSE_MIN_GAP = 2 * terrain_1.NAV_CLEARANCE + 4;
/** Khe rộng hơn mức này (px) thì không còn là cổ chai. */
exports.DEFENSE_MAX_GAP = 130;
/** Mỗi cụm vật cản hai bên khe phải dài ít nhất bấy nhiêu px (cạnh lớn của hộp bao). */
exports.DEFENSE_MIN_WALL = 90;
/** Khe phải nằm gần phương dọc: |dy|/d của đoạn nối 2 tâm blob >= giá trị này. */
exports.DEFENSE_MIN_VERTICALITY = 0.5;
/** Điểm thủ được nằm lố qua tâm sân về phía địch tối đa bấy nhiêu px (cổ chai ngay giữa sân vẫn dùng được). */
exports.DEFENSE_HALF_MARGIN = 80;
/** Hai blob coi là cùng cụm khi khoảng cách mép-mép nhỏ hơn mức này (px). */
const TOUCH = 3;
/** Điểm xếp hạng = khe + hệ số này x khoảng cách tới tâm sân: ưu tiên khe HẸP và GẦN tuyến giao tranh. */
const CENTER_WEIGHT = 0.3;
/** Mọi cổ chai của bố cục địa hình (cả hai nửa sân). O(N^2) nên gọi 1 lần mỗi khi địa hình đổi rồi cache. */
function findChokes(blobs) {
    const n = blobs.length;
    if (n < 2)
        return [];
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (a) => {
        while (parent[a] !== a) {
            parent[a] = parent[parent[a]];
            a = parent[a];
        }
        return a;
    };
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const a = blobs[i];
            const b = blobs[j];
            if (Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r < TOUCH)
                parent[find(i)] = find(j);
        }
    }
    // hộp bao mỗi cụm -> cụm "dài" = cạnh lớn >= DEFENSE_MIN_WALL
    const box = new Map();
    for (let i = 0; i < n; i++) {
        const b = blobs[i];
        const root = find(i);
        const c = box.get(root);
        if (!c)
            box.set(root, { x0: b.x - b.r, y0: b.y - b.r, x1: b.x + b.r, y1: b.y + b.r });
        else {
            c.x0 = Math.min(c.x0, b.x - b.r);
            c.y0 = Math.min(c.y0, b.y - b.r);
            c.x1 = Math.max(c.x1, b.x + b.r);
            c.y1 = Math.max(c.y1, b.y + b.r);
        }
    }
    const isLong = (root) => {
        const c = box.get(root);
        return !!c && Math.max(c.x1 - c.x0, c.y1 - c.y0) >= exports.DEFENSE_MIN_WALL;
    };
    const out = [];
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const ci = find(i);
            const cj = find(j);
            if (ci === cj || !isLong(ci) || !isLong(cj))
                continue;
            const a = blobs[i];
            const b = blobs[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d < 1e-6)
                continue;
            const gap = d - a.r - b.r;
            if (gap < exports.DEFENSE_MIN_GAP || gap > exports.DEFENSE_MAX_GAP)
                continue;
            if (Math.abs(dy) / d < exports.DEFENSE_MIN_VERTICALITY)
                continue;
            const t = (a.r + gap / 2) / d;
            const mx = a.x + dx * t;
            const my = a.y + dy * t;
            let blocked = false;
            for (let k = 0; k < n && !blocked; k++) {
                if (k === i || k === j)
                    continue;
                const c = blobs[k];
                if (Math.hypot(mx - c.x, my - c.y) < c.r + terrain_1.NAV_CLEARANCE)
                    blocked = true;
            }
            if (!blocked)
                out.push({ x: mx, y: my, gap });
        }
    }
    return out;
}
/** Khoảng cách tối đa từ tâm sân (px) để coi là cổ chai tiền tuyến (tránh điểm thủ sát mép sân/góc nhà). */
exports.DEFENSE_MAX_DIST_FROM_CENTER = 450;
/** Cổ chai tốt nhất cho đội `team` trong nửa sân của nó (lố qua tâm tối đa DEFENSE_MARGIN); null = không có. */
function pickDefensePoint(chokes, team) {
    let best = null;
    let bestScore = Infinity;
    for (const c of chokes) {
        if (Math.abs(c.x - types_1.WORLD.wallX) > exports.DEFENSE_MAX_DIST_FROM_CENTER)
            continue;
        const ownHalf = team === 0 ? c.x <= types_1.WORLD.wallX + exports.DEFENSE_HALF_MARGIN : c.x >= types_1.WORLD.wallX - exports.DEFENSE_HALF_MARGIN;
        if (!ownHalf)
            continue;
        const score = c.gap + CENTER_WEIGHT * Math.abs(c.x - types_1.WORLD.wallX);
        if (score < bestScore) {
            bestScore = score;
            best = c;
        }
    }
    return best;
}
/** Tiện ích: điểm thủ của một đội thẳng từ danh sách blob (không cache; trong vòng lặp hãy gọi `findChokes` 1 lần rồi `pickDefensePoint`). */
function defensePoint(blobs, team) {
    return pickDefensePoint(findChokes(blobs), team);
}
