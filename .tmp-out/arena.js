"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clampY = exports.clampX = exports.EDGE_ZONE = exports.ARENA_MAX_Y = exports.ARENA_MIN_Y = exports.clamp = void 0;
exports.edgeInward = edgeInward;
exports.distToSegment = distToSegment;
const types_1 = require("./types");
/** Kẹp v vào đoạn [lo, hi]. */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
exports.clamp = clamp;
/** Giới hạn biên an toàn trên trục Y để nhân vật, thanh máu (HP bar) không bị khuất bởi hàng cây trên/dưới và các thanh UI (Minimap, Status Pill, Nút điều khiển) */
exports.ARENA_MIN_Y = 46;
exports.ARENA_MAX_Y = types_1.WORLD.h - 32;
/** Vùng đệm sát mép trên/dưới (px): chỉ kích hoạt khi thực sự tiệm cận biên (18px) để chống chạm tường, không hút quân giữa sân */
exports.EDGE_ZONE = 18;
/** Trả về lực hướng vào giữa theo trục Y: chỉ phát sinh khi sát mép biên (dưới 18px). */
function edgeInward(y) {
    if (y < exports.ARENA_MIN_Y + exports.EDGE_ZONE)
        return Math.min(1, (exports.ARENA_MIN_Y + exports.EDGE_ZONE - y) / exports.EDGE_ZONE);
    if (y > exports.ARENA_MAX_Y - exports.EDGE_ZONE)
        return -Math.min(1, (y - (exports.ARENA_MAX_Y - exports.EDGE_ZONE)) / exports.EDGE_ZONE);
    return 0;
}
/** Kẹp tọa độ X của quân kích thước `size` vào trong sân (không tràn mép trái/phải). */
const clampX = (x, size = 26) => (0, exports.clamp)(x, size / 2, types_1.WORLD.w - size / 2);
exports.clampX = clampX;
/** Kẹp tọa độ Y của quân kích thước `size` vào vùng an toàn [ARENA_MIN_Y, ARENA_MAX_Y]. */
const clampY = (y, size = 26) => (0, exports.clamp)(y, Math.max(size / 2, exports.ARENA_MIN_Y), Math.min(types_1.WORLD.h - size / 2, exports.ARENA_MAX_Y));
exports.clampY = clampY;
/** Khoảng cách từ điểm P đến đoạn thẳng AB (chiếu P lên AB, kẹp tham số t vào [0,1]) */
function distToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
    if (l2 === 0)
        return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
}
