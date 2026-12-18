"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PILLAR_KITE_HP_FRAC = exports.PILLAR_KITE_DIST_FRAC = exports.CROWD_RADIUS = exports.OUTER_GUARD_FRAC = exports.RANGED_HOLD_FRAC = void 0;
exports.pillarShouldKite = pillarShouldKite;
exports.rangedMove = rangedMove;
const arena_1 = require("./arena");
const types_1 = require("./types");
/**
 * Di chuyển ORBIT + KITING của tướng đánh tầm xa khi mục tiêu đã nằm trong tầm.
 * Mục tiêu: đòn đánh luôn rơi vào sát mép tầm (đứng quanh RANGED_HOLD_FRAC * reach) nhưng không bao giờ trượt ra ngoài tầm,
 * và tự lùi giữ khoảng cách khi địch ép sát (hoặc khi có địch khác đứng gần).
 * Thuần hàm: chỉ tính hướng + tỉ lệ tốc độ từ số liệu truyền vào, không rng, không lưu trạng thái -> replay vẫn tất định.
 */
/** Tỉ lệ tầm (tâm-tâm, tức `reach`) mà tướng tầm xa muốn đứng. Cũng là điểm dừng của pha tiến quân (sim.ts) để hai pha khớp nhau. */
exports.RANGED_HOLD_FRAC = 0.95;
/** Độ rộng vùng chuyển tiếp quanh điểm giữ (tỉ lệ reach): lệch >= mức này thì đi hoàn toàn theo hướng xa/gần, lệch ít thì chủ yếu orbit. */
const HOLD_BAND_FRAC = 0.08;
/** Khi đã sát mép tầm (>= tỉ lệ này) thì cấm mọi thành phần chuyển động hướng ra xa mục tiêu để không văng khỏi tầm đánh. */
exports.OUTER_GUARD_FRAC = 0.985;
/** Tỉ lệ tốc chạy (nhân moveSpeed): đi vòng bình thường / lùi gấp khi bị ép sát / nhích vào khi hơi xa. */
const ORBIT_SPEED_FRAC = 0.45;
const KITE_SPEED_FRAC = 0.9;
const APPROACH_SPEED_FRAC = 0.6;
/** Lực đẩy vào giữa sân theo trục Y khi sát mép trên/dưới (giữ như luật orbit cũ). */
const EDGE_Y_WEIGHT = 0.5;
/** Bán kính (px) quanh quân tầm xa mà địch KHÁC mục tiêu bị coi là mối đe dọa để tránh (sim.ts dùng khi gom lực đẩy). */
exports.CROWD_RADIUS = 56;
/** Pháp sư + Tanker "đứng trụ" (Lugia): mặc định đứng yên đánh; chỉ chạy `rangedMove` (kite/orbit) khi mục tiêu tới gần hơn tỉ lệ này của reach... */
exports.PILLAR_KITE_DIST_FRAC = 0.6;
/** ... hoặc khi máu dưới tỉ lệ này (lúc đó giữ ~RANGED_HOLD_FRAC * reach như pháp sư thường). Chỉnh cảm giác = sửa 2 hằng số này; đặt DIST_FRAC = 0 và HP_FRAC = 0 để quay về đứng trụ thuần. */
exports.PILLAR_KITE_HP_FRAC = 0.4;
/**
 * Quân đứng trụ có nên kite tick này không. Thuần hàm, không rng, không trạng thái. Không hysteresis có chủ ý: kite luôn đi RA XA mục tiêu
 * và tự dừng khi dist >= DIST_FRAC * reach (nên không đổi hướng/dao động), vẫn trong tầm đánh nên hợp đồng RANGED_HOLD_FRAC không bị phá.
 */
function pillarShouldKite(dist, reach, hpFrac) {
    return dist < reach * exports.PILLAR_KITE_DIST_FRAC || hpFrac < exports.PILLAR_KITE_HP_FRAC;
}
const lerp = (a, b, t) => a + (b - a) * t;
/**
 * Tính hướng + tốc độ cho 1 tick. Cách hoạt động:
 * 1) `gapError` = (điểm giữ - khoảng cách hiện tại) / bề rộng vùng chuyển tiếp, kẹp [-1, 1]: dương = quá gần (cần lùi), âm = quá xa (cần nhích vào).
 * 2) Hướng = trộn lượng giác: tiếp tuyến * sqrt(1 - gapError^2) + hướng xa/gần * gapError -> luôn là vector đơn vị, lệch càng ít càng đi vòng, lệch càng nhiều càng lùi/tiến thẳng.
 * 3) Cộng lực đẩy khỏi địch khác và lực vào giữa theo Y; trượt dọc tường trái/phải (bỏ thành phần đâm vào tường) để không kẹt khi lùi sát mép sân.
 * 4) Chốt chặn tầm: đã ở sát mép tầm thì bỏ thành phần hướng ra xa, đảm bảo đòn kế tiếp vẫn trong tầm.
 * 5) Tốc độ tăng theo mức lệch / mức bị địch khác đe dọa (orbit 0.45 -> lùi gấp 0.9).
 */
function rangedMove(input) {
    const holdDistance = input.reach * exports.RANGED_HOLD_FRAC;
    const gapError = (0, arena_1.clamp)((holdDistance - input.dist) / (input.reach * HOLD_BAND_FRAC), -1, 1);
    const tangentWeight = Math.sqrt(1 - gapError * gapError) * input.orbitDir;
    const unitToTargetX = input.toTargetX / input.dist;
    const unitToTargetY = input.toTargetY / input.dist;
    let moveX = input.tangentX * tangentWeight - unitToTargetX * gapError + input.crowdPushX;
    let moveY = input.tangentY * tangentWeight - unitToTargetY * gapError + input.crowdPushY + input.edgeY * EDGE_Y_WEIGHT;
    // Trượt dọc tường trái/phải: sát tường mà vẫn muốn đâm vào tường thì bỏ thành phần đó (phần còn lại thường là đi vòng theo trục dọc)
    const halfSize = input.size / 2;
    if (input.x - halfSize < arena_1.EDGE_ZONE && moveX < 0)
        moveX = 0;
    else if (input.x + halfSize > types_1.WORLD.w - arena_1.EDGE_ZONE && moveX > 0)
        moveX = 0;
    // Chốt chặn tầm: thành phần hướng ra xa mục tiêu bị triệt tiêu khi đã sát mép tầm
    const outwardComponent = -(moveX * unitToTargetX + moveY * unitToTargetY);
    if (input.dist >= input.reach * exports.OUTER_GUARD_FRAC && outwardComponent > 0) {
        moveX += unitToTargetX * outwardComponent;
        moveY += unitToTargetY * outwardComponent;
    }
    let length = Math.hypot(moveX, moveY);
    if (length < 1e-6) {
        // Các lực triệt tiêu nhau (kẹt góc...): quay về đi vòng thuần túy
        moveX = input.tangentX * input.orbitDir;
        moveY = input.tangentY * input.orbitDir;
        length = Math.hypot(moveX, moveY) || 1;
    }
    const gapSpeedFrac = gapError >= 0 ? lerp(ORBIT_SPEED_FRAC, KITE_SPEED_FRAC, gapError) : lerp(ORBIT_SPEED_FRAC, APPROACH_SPEED_FRAC, -gapError);
    const crowdThreat = Math.min(1, Math.hypot(input.crowdPushX, input.crowdPushY));
    const speedFrac = Math.max(gapSpeedFrac, lerp(ORBIT_SPEED_FRAC, KITE_SPEED_FRAC, crowdThreat));
    return { dirX: moveX / length, dirY: moveY / length, speedFrac };
}
