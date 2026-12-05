"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ASSASSIN_BUSH_SEEK_DIST = exports.BUSH_MAX_ATTEMPTS = exports.BUSH_ROAD_MARGIN = exports.BUSH_EDGE_MARGIN = exports.BUSH_MIN_GAP = exports.BUSH_RADIUS_MAX = exports.BUSH_RADIUS_MIN = exports.BUSH_MAX_COUNT = exports.BUSH_MIN_COUNT = exports.BUSH_REVEAL_SEC = exports.ENABLE_BUSH = void 0;
exports.generateRandomBushes = generateRandomBushes;
exports.buildBushGrid = buildBushGrid;
exports.findBushAt = findBushAt;
exports.isStealthed = isStealthed;
exports.canSee = canSee;
exports.nearestBush = nearestBush;
exports.assassinWaitBush = assassinWaitBush;
const types_1 = require("./types");
/** Công tắc biên dịch cho cơ chế bụi cỏ (B20). Tắt = không sinh bụi và bỏ qua mọi logic bụi. */
exports.ENABLE_BUSH = true;
/** Thời gian bị lộ (giây sim) khi đánh thường hoặc tung chiêu từ trong bụi. */
exports.BUSH_REVEAL_SEC = 0.6;
/** Kích thước ô lưới tra cứu bụi O(1) mỗi tick. */
const BUSH_GRID_CELL = 64;
const BUSH_GRID_COLS = Math.ceil(types_1.WORLD.w / BUSH_GRID_CELL);
const BUSH_GRID_ROWS = Math.ceil(types_1.WORLD.h / BUSH_GRID_CELL);
/** Số cụm bụi tối thiểu và tối đa trên MỖI bên sân (random độc lập hai bên). */
exports.BUSH_MIN_COUNT = 4;
exports.BUSH_MAX_COUNT = 6;
/** Nhân số cụm theo diện tích sân so với khung nhìn gốc (360): sân cao hơn thì nhiều bụi hơn để mật độ không loãng. Không đổi số lần gọi rng. */
const BUSH_AREA_SCALE = types_1.WORLD.h / types_1.WORLD.viewH;
/** Bán kính một cụm bụi (px thế giới). */
exports.BUSH_RADIUS_MIN = 40;
exports.BUSH_RADIUS_MAX = 56;
/** Khoảng hở tối thiểu giữa mép 2 cụm bụi để tách vùng tầm nhìn riêng biệt. */
exports.BUSH_MIN_GAP = 14;
/** Lề an toàn khỏi mép sân và dải đường đất giữa (không đè đường). */
exports.BUSH_EDGE_MARGIN = 18;
exports.BUSH_ROAD_MARGIN = 12;
/** Số lần thử tối đa khi gieo cụm bụi để không lặp vô hạn. */
exports.BUSH_MAX_ATTEMPTS = 100;
const ROAD_L = types_1.WORLD.wallX - types_1.WORLD.wallW / 2;
const ROAD_R = types_1.WORLD.wallX + types_1.WORLD.wallW / 2;
/**
 * Sinh ngẫu nhiên `BUSH_MIN_COUNT`–`BUSH_MAX_COUNT` (4–6) cụm bụi cho MỖI bên sân (không đối xứng), tránh đè đường giữa và các bụi khác.
 * Hàm thuần: nhận RNG riêng từ Sim để không làm lệch chuỗi RNG chính của trận đấu.
 */
function generateRandomBushes(rng) {
    if (!exports.ENABLE_BUSH)
        return [];
    const result = [];
    let nextId = 1;
    const minYBase = exports.BUSH_EDGE_MARGIN;
    const maxYBase = types_1.WORLD.h - exports.BUSH_EDGE_MARGIN;
    for (const [boundL, boundR] of [
        [exports.BUSH_EDGE_MARGIN, ROAD_L - exports.BUSH_ROAD_MARGIN],
        [ROAD_R + exports.BUSH_ROAD_MARGIN, types_1.WORLD.w - exports.BUSH_EDGE_MARGIN],
    ]) {
        const targetCount = Math.round((exports.BUSH_MIN_COUNT + Math.floor(rng() * (exports.BUSH_MAX_COUNT - exports.BUSH_MIN_COUNT + 1))) * BUSH_AREA_SCALE);
        let placed = 0;
        for (let attempt = 0; attempt < exports.BUSH_MAX_ATTEMPTS && placed < targetCount; attempt++) {
            const r = Math.round(exports.BUSH_RADIUS_MIN + rng() * (exports.BUSH_RADIUS_MAX - exports.BUSH_RADIUS_MIN));
            const minX = boundL + r;
            const maxX = boundR - r;
            const minY = minYBase + r;
            const maxY = maxYBase - r;
            if (maxX <= minX || maxY <= minY)
                continue;
            const x = Math.round(minX + rng() * (maxX - minX));
            const y = Math.round(minY + rng() * (maxY - minY));
            let overlaps = false;
            for (const b of result) {
                if (Math.hypot(x - b.x, y - b.y) < r + b.r + exports.BUSH_MIN_GAP) {
                    overlaps = true;
                    break;
                }
            }
            if (overlaps)
                continue;
            result.push({ id: nextId++, x, y, r });
            placed++;
        }
    }
    return result;
}
/** Dựng lưới tĩnh tra bụi O(1) mỗi khi danh sách bụi thay đổi. */
function buildBushGrid(bushes) {
    const cells = new Array(BUSH_GRID_COLS * BUSH_GRID_ROWS);
    for (const b of bushes) {
        const x0 = Math.max(0, Math.floor((b.x - b.r) / BUSH_GRID_CELL));
        const x1 = Math.min(BUSH_GRID_COLS - 1, Math.floor((b.x + b.r) / BUSH_GRID_CELL));
        const y0 = Math.max(0, Math.floor((b.y - b.r) / BUSH_GRID_CELL));
        const y1 = Math.min(BUSH_GRID_ROWS - 1, Math.floor((b.y + b.r) / BUSH_GRID_CELL));
        for (let cy = y0; cy <= y1; cy++) {
            for (let cx = x0; cx <= x1; cx++) {
                const idx = cy * BUSH_GRID_COLS + cx;
                (cells[idx] ?? (cells[idx] = [])).push(b);
            }
        }
    }
    return { cells };
}
/** Tra cụm bụi chứa `(x, y)` trong O(1) qua lưới; trả `undefined` nếu không nằm trong bụi nào. */
function findBushAt(grid, x, y) {
    const cx = Math.max(0, Math.min(BUSH_GRID_COLS - 1, Math.floor(x / BUSH_GRID_CELL)));
    const cy = Math.max(0, Math.min(BUSH_GRID_ROWS - 1, Math.floor(y / BUSH_GRID_CELL)));
    const list = grid.cells[cy * BUSH_GRID_COLS + cx];
    if (!list)
        return undefined;
    for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const dx = x - b.x;
        const dy = y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r)
            return b.id;
    }
    return undefined;
}
/** Quân đang ẩn trong bụi (ở trong bụi và không trong thời gian bị lộ). */
function isStealthed(u, nowSec) {
    return u.bushId !== undefined && !(u.revealUntil !== undefined && nowSec < u.revealUntil);
}
/** `viewer` có nhìn thấy `target` không: đồng đội luôn thấy; trong bụi ẩn chỉ thấy khi cùng bụi hoặc đang lộ. */
function canSee(viewer, target, nowSec) {
    if (viewer.team === target.team)
        return true;
    if (!isStealthed(target, nowSec))
        return true;
    return viewer.bushId === target.bushId;
}
/** Tìm cụm bụi gần `(x, y)` nhất (dùng khi fallback không thấy địch nào). */
function nearestBush(bushes, x, y) {
    let best = null;
    let bd2 = Infinity;
    for (let i = 0; i < bushes.length; i++) {
        const b = bushes[i];
        const dx = b.x - x;
        const dy = b.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bd2) {
            bd2 = d2;
            best = b;
        }
    }
    return best;
}
/** Khoảng cách tối đa (px) sát thủ chịu đi tìm bụi gần nhất khi chờ `assassinStrike`. */
exports.ASSASSIN_BUSH_SEEK_DIST = 240;
/**
 * Tìm bụi gần nhất để sát thủ nép vào khi chờ `assassinStrike` (B20.4).
 * Chỉ chọn bụi nằm trong `ASSASSIN_BUSH_SEEK_DIST` và không vượt quá đường giữ `holdDist - slack` về phía mục tiêu.
 */
function assassinWaitBush(u, target, holdDist, bushes, slack) {
    const b = nearestBush(bushes, u.x, u.y);
    if (!b)
        return null;
    if (Math.hypot(b.x - u.x, b.y - u.y) > exports.ASSASSIN_BUSH_SEEK_DIST)
        return null;
    if (Math.hypot(b.x - target.x, b.y - target.y) < holdDist - slack)
        return null;
    return b;
}
