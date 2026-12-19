"use strict";
/**
 * Vùng làm chậm (hố thiên thạch, B27 phần 2). Thuần dữ liệu + hàm của (zones, x, y, nowSec): không rng,
 * không import RN/Skia, nên replay vẫn tất định. Sim giữ danh sách `slowZones`, `step()` nhân `slowZoneMult`
 * vào `speedMult` của từng quân, BattleCanvas vẽ vòng tối dưới lớp đá.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SLOW_ZONE_MAX = exports.SLOW_ZONE_SLOW = exports.SLOW_ZONE_RADIUS_FRAC = exports.SLOW_ZONE_LIFE = exports.ENABLE_SLOW_ZONE = void 0;
exports.slowZoneMult = slowZoneMult;
/** Bật/tắt cơ chế: false = thiên thạch không tạo vùng chậm. */
exports.ENABLE_SLOW_ZONE = true;
/** Tuổi thọ vùng (giây): 12.5 = giữa 10-15s theo yêu cầu; cố định, KHÔNG gọi rng nên chuỗi seed không đổi. */
exports.SLOW_ZONE_LIFE = 12.5;
/** Bán kính vùng = bán kính vụ nổ x hệ số này (hố nhỏ hơn vùng sát thương). */
exports.SLOW_ZONE_RADIUS_FRAC = 0.8;
/** Tốc độ di chuyển bị giảm (0.65 = còn 35%; Phiên 281 nâng từ 0.50, trước đó 0.35 = còn 65%). Nhiều vùng chồng nhau KHÔNG cộng dồn (lấy mức mạnh nhất). */
exports.SLOW_ZONE_SLOW = 0.65;
/** Tối đa số vùng cùng tồn tại; quá thì bỏ vùng cũ nhất (giữ chi phí duyệt mỗi quân/tick nhỏ). */
exports.SLOW_ZONE_MAX = 8;
/** Hệ số nhân tốc chạy tại (x,y): 1 = không bị chậm. Chỉ xét tâm quân nằm trong vùng còn hiệu lực. */
function slowZoneMult(zones, x, y, nowSec) {
    let m = 1;
    for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (nowSec >= z.expireAt)
            continue;
        const dx = x - z.x;
        const dy = y - z.y;
        if (dx * dx + dy * dy <= z.r * z.r)
            m = Math.min(m, 1 - exports.SLOW_ZONE_SLOW);
    }
    return m;
}
