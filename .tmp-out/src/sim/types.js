"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WORLD = exports.CLASS_INFO = void 0;
exports.getUnitMouthPos = getUnitMouthPos;
exports.CLASS_INFO = {
    fighter: { vi: 'Đấu sĩ', en: 'Fighter' },
    assassin: { vi: 'Sát thủ', en: 'Assassin' },
    tank: { vi: 'Tanker', en: 'Tank' },
    mage: { vi: 'Pháp sư', en: 'Mage' },
    marksman: { vi: 'Xạ thủ', en: 'Marksman' },
    support: { vi: 'Hỗ trợ', en: 'Support' },
};
// Sân nằm ngang: team 0 (xanh) bên trái, team 1 (đỏ) bên phải, dải đường giữa là vùng cấm đặt quân.
// `h` = chiều cao THẾ GIỚI (sim); `viewH` = chiều cao khung nhìn (đơn vị thế giới) luôn vừa khít chiều cao màn hình -> scale = cao màn hình / viewH (cỡ sprite giữ như cũ). h > viewH thì App cuộn dọc bằng camera camY.
exports.WORLD = {
    w: 1600,
    h: 720, // chữ nhật 1600x720 (~2.2:1 như màn điện thoại landscape) để zoom ra tối đa fit khít màn hình (Phiên 242, trước là 1600 vuông); mapgen.ts có hằng H RIÊNG phải đổi cùng
    viewH: 360,
    wallX: 800, // tâm dải giữa
    wallW: 56, // bề rộng dải giữa
};
/**
 * Tính toạ độ điểm xuất phát đòn đánh / kỹ năng (miệng Lugia hoặc tâm vũ khí)
 */
function getUnitMouthPos(u, targetX, targetY) {
    if (u.defId !== 'lugia' && u.defId !== 'hooh' && u.defId !== 'charizard' && u.defId !== 'rayquaza' && u.defId !== 'regigigas' && u.defId !== 'dio' && u.defId !== 'keldeo') {
        return { x: u.x, y: u.y - u.size / 2 };
    }
    // Góc hướng mặt theo mục tiêu (nếu có) hoặc mặc định theo đội
    let dir = u.team === 0 ? 2 : 6;
    if (targetX !== undefined && targetY !== undefined) {
        const tdx = targetX - u.x;
        const tdy = targetY - u.y;
        if (Math.hypot(tdx, tdy) >= 0.01) {
            const angle = Math.atan2(tdy, tdx);
            const octant = Math.round((angle / Math.PI) * 4);
            const octMap = {
                0: 2, 1: 1, 2: 0, 3: 7, 4: 6, '-4': 6, '-3': 5, '-2': 4, '-1': 3,
            };
            dir = octMap[octant] ?? (u.team === 0 ? 2 : 6);
        }
    }
    let hOffset = 18;
    let vOffset = -14;
    switch (dir) {
        case 2: // East
            hOffset = 18;
            vOffset = -14;
            break;
        case 6: // West
            hOffset = -18;
            vOffset = -14;
            break;
        case 3: // North-East
            hOffset = 14;
            vOffset = -18;
            break;
        case 5: // North-West
            hOffset = -14;
            vOffset = -18;
            break;
        case 1: // South-East
            hOffset = 14;
            vOffset = -9;
            break;
        case 7: // South-West
            hOffset = -14;
            vOffset = -9;
            break;
        case 4: // North
            hOffset = 0;
            vOffset = -20;
            break;
        case 0: // South
            hOffset = 0;
            vOffset = -8;
            break;
    }
    return {
        x: u.x + hOffset,
        y: u.y + vOffset,
    };
}
