"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ANTI_FOCUS_CAP = exports.ANTI_FOCUS_STEP = exports.ENABLE_ANTI_FOCUS = exports.SPREAD_STEP_FRAC = exports.RETREAT_CHASE_MAX_SEC = exports.RETREAT_REST_SEC = exports.RETREAT_LOCKOUT_SEC = exports.RETREAT_MAX_SEC = exports.PEEL_HOLD_SEC = exports.BACKLINE_RETREAT_SLACK = exports.NO_PLAN = exports.CHAIN_CC_TARGET_MULT = exports.AMBUSH_BAIT_MARGIN = exports.AMBUSH_TRIGGER_PAD = exports.AMBUSH_LOCKOUT_SEC = exports.AMBUSH_MAX_SEC = exports.AMBUSH_SEEK_RANGE = exports.AMBUSH_MIN_HIDE_FRAC = exports.AMBUSH_EARLY_SEC = exports.AMBUSH_HP_RATIO_MAX = exports.PINCER_WING_HOLD_OFFSET = exports.ENABLE_PINCER_CENTER = exports.PINCER_MIN_UNITS = exports.PINCER_BALANCE_MAX_RATIO = exports.PINCER_FLANK_SPREAD = exports.PINCER_FLANK_MAX_MULT = exports.BLITZKRIEG_SCORE_MULT = exports.BLITZKRIEG_SWITCH_MARGIN = exports.BLITZKRIEG_WEAK_RATIO = exports.BLITZKRIEG_Y_BANDS = exports.PLAN_LOCK_DURATION = exports.PLAN_EVAL_INTERVAL = exports.DEFEND_MIN_UNITS = exports.DEFEND_EXIT_RATIO = exports.DEFEND_ENTER_RATIO = exports.DEFEND_OVERRIDES_PINCER = exports.ENABLE_DEFEND = exports.ENABLE_CHAIN_CC = exports.ENABLE_AMBUSH = exports.ENABLE_PINCER = exports.ENABLE_BLITZKRIEG = exports.ENABLE_PLAN_SELECTOR = exports.DIVE_SCAN_RANGE = void 0;
exports.isPillarCaster = isPillarCaster;
exports.isFighterAssassin = isFighterAssassin;
exports.fighterAssassinPlan = fighterAssassinPlan;
exports.fighterAssassinTargetFactor = fighterAssassinTargetFactor;
exports.diveActive = diveActive;
exports.diveTargetFactor = diveTargetFactor;
exports.blitzkriegBandOf = blitzkriegBandOf;
exports.selectTeamPlan = selectTeamPlan;
exports.isBlitzSpearhead = isBlitzSpearhead;
exports.blitzkriegReleasesHold = blitzkriegReleasesHold;
exports.blitzkriegTargetFactor = blitzkriegTargetFactor;
exports.isAmbushBait = isAmbushBait;
exports.assignAmbushBushes = assignAmbushBushes;
exports.clearAmbushPins = clearAmbushPins;
exports.shouldSpringAmbush = shouldSpringAmbush;
exports.pincerWings = pincerWings;
exports.isPincerCenter = isPincerCenter;
exports.pincerWingHoldDistance = pincerWingHoldDistance;
exports.pincerFlankSide = pincerFlankSide;
exports.chainCcFactor = chainCcFactor;
exports.isAssassinMage = isAssassinMage;
exports.assassinMageDiveBlocked = assassinMageDiveBlocked;
exports.diveTarget = diveTarget;
exports.isFrontline = isFrontline;
exports.backlineHoldDistance = backlineHoldDistance;
exports.backlineRetreatDistance = backlineRetreatDistance;
exports.assassinStrikeSignal = assassinStrikeSignal;
exports.assassinHoldDistance = assassinHoldDistance;
exports.assassinRetreatDistance = assassinRetreatDistance;
exports.peelTarget = peelTarget;
exports.buildPeelCache = buildPeelCache;
exports.peelTargetCached = peelTargetCached;
exports.peelRetreatDir = peelRetreatDir;
exports.entersMeteorZone = entersMeteorZone;
exports.entersDangerZone = entersDangerZone;
exports.dangerAvoidDir = dangerAvoidDir;
exports.retreatChased = retreatChased;
exports.retreatShouldStart = retreatShouldStart;
exports.retreatShouldContinue = retreatShouldContinue;
exports.retreatDir = retreatDir;
exports.retreatSettled = retreatSettled;
exports.backlineRetreatSteer = backlineRetreatSteer;
exports.meteorSpreadFactor = meteorSpreadFactor;
exports.dangerSpreadFactor = dangerSpreadFactor;
exports.allySpreadPush = allySpreadPush;
exports.targetClassFactor = targetClassFactor;
exports.antiFocusFactor = antiFocusFactor;
const arena_1 = require("./arena");
const assassin_1 = require("./assassin");
const types_1 = require("./types");
/**
 * Chiến thuật chọn mục tiêu theo CLASS (nhân vào điểm trong `Sim.pickTarget`; điểm càng thấp càng được nhắm).
 * Thuần hàm: chỉ ĐỌC trạng thái quân, không dùng rng, không lưu trạng thái -> replay vẫn tất định.
 * Hệ số < 1 = ưu tiên, > 1 = né. Quân không có class thì hệ số 1. Chỉnh cân bằng = sửa các hằng số bên dưới.
 * Thứ tự áp theo class của NGƯỜI ĐÁNH: có 'assassin' -> luật sát thủ; không thì class CHÍNH 'mage'/'marksman' -> luật gom cụm; không thì 'tank'/'fighter' -> luật che chắn.
 */
/** Class "mỏng": giòn, sát thương cao, là mồi ngon của sát thủ và là người cần được tanker bảo vệ. */
const SOFT_CLASSES = ['mage', 'marksman', 'support'];
/** Sát thủ: nhắm class mỏng (class chính / class phụ) và né tanker. */
const ASSASSIN_SOFT_PRIMARY = 0.7;
const ASSASSIN_SOFT_SECONDARY = 0.85;
const ASSASSIN_AVOID_TANK = 1.2;
/** Pháp sư/Xạ thủ: mỗi đồng đội của mục tiêu đứng cạnh (tối đa MAX_ALLIES) giảm điểm CLUSTER_STEP -> ưu tiên cụm đông để chiêu/đòn lan trúng nhiều. */
const CLUSTER_STEP = 0.08;
const CLUSTER_MAX_ALLIES = 3;
/** Tanker/Đấu sĩ: ưu tiên kẻ địch đang nhắm đồng đội class mỏng hoặc đồng đội máu dưới PEEL_LOW_HP_FRAC. */
const PEEL_FACTOR = 0.75;
const PEEL_LOW_HP_FRAC = 0.4;
/**
 * Tanker + Đấu sĩ "ép hàng sau" (dive): khi TUYẾN ĐẦU địch đã yếu (không còn tiền tuyến sống, hoặc MỌI tiền tuyến sống có máu < DIVE_FRONT_WEAK_FRAC)
 * thì quân combo này (class chính 'tank' + class phụ 'fighter', hiện Regigigas) bỏ qua đám tiền tuyến sắp gục và tiến sâu vào đánh hậu tuyến địch.
 * Cơ chế: KHÔNG thêm luật đi riêng; chỉ đổi điểm chọn mục tiêu (hậu tuyến x DIVE_SOFT_FACTOR, tiền tuyến x DIVE_FRONT_FACTOR) và nới vùng quét tới DIVE_SCAN_RANGE,
 * còn đường đi vẫn là luật cận chiến sẵn có (đi thẳng vào mục tiêu). Thuần hàm, không rng. Chỉnh cân bằng = sửa 4 hằng số này.
 */
const DIVE_FRONT_WEAK_FRAC = 0.4;
const DIVE_SOFT_FACTOR = 0.5;
const DIVE_FRONT_FACTOR = 1.5;
exports.DIVE_SCAN_RANGE = 420;
/** Combo Tanker + Đấu sĩ: class chính 'tank' và class phụ 'fighter'. */
function isTankFighter(u) {
    return u.classes?.[0] === 'tank' && u.classes?.[1] === 'fighter';
}
/**
 * Combo Pháp sư + Tanker "đứng trụ tung chiêu" (class chính 'mage' + class phụ 'tank', hiện Lugia): tầm xa nhưng đủ trâu để làm hàng đầu.
 * Khác pháp sư thường ở 3 điểm (không thêm luật đi riêng, chỉ TẮT luật hậu tuyến):
 * (1) KHÔNG phải hậu tuyến (`isBackline` false): không bị giữ chờ sau tiền tuyến, không lùi về tập hợp, không rút về tanker (peel);
 * (2) trong tầm đánh thì ĐỨNG YÊN mặc định, kite/orbit chỉ khi bị ép sát hoặc máu thấp (`pillarShouldKite` trong rangedOrbit.ts; sim.ts nhánh tầm xa) - pha tiến quân vẫn dừng đúng reach*RANGED_HOLD_FRAC nên hợp đồng hai pha không đổi;
 * (3) không rút lui hồi phục (`Sim.updateRetreat`), cùng quyết định với tanker chính: quay lưng chỉ ăn đòn mà không đánh trả.
 * Nó KHÔNG làm mỏ neo cho hậu tuyến khác (`isFrontline` vẫn chỉ nhìn class chính tank/fighter). Thuần hàm, không rng.
 */
function isPillarCaster(u) {
    return u.classes?.[0] === 'mage' && u.classes?.[1] === 'tank';
}
/**
 * Combo Đấu sĩ + Sát thủ (class chính 'fighter' + class phụ 'assassin', hiện Charizard): vẫn xông xáo như sát thủ nhưng đứng gần HÀNG ĐẦU và nhắm HÀNG GIỮA thay vì rình hậu tuyến.
 * KHÔNG thêm luật đi riêng: chỉ ĐỔI tham số của luật sát thủ có sẵn + điểm chọn mục tiêu. Thuần hàm, không rng, không trạng thái. Khác sát thủ thuần ở 3 điểm:
 * (1) chờ/tập hợp (`assassinHoldDistance`/`assassinRetreatDistance`) NGANG tiền tuyến đồng đội (được lố trước tối đa FIGHTER_ASSASSIN_FRONT_LEAD) thay vì nấp SAU nó (+BACKLINE_OFFSET);
 * (2) điểm mục tiêu theo HÀNG của địch (`fighterAssassinPlan` + `fighterAssassinTargetFactor`): hàng giữa x0.8, hàng sau cùng x1.5; không dùng `isolationFactor` và hệ số class của sát thủ;
 * (3) không với tới được hàng giữa (không địch nào ở hàng giữa trong vùng quét) thì ưu tiên địch class 'fighter' (x0.8).
 * Hàng = vị trí chiếu lên trục hướng về phía địch (x với đội 0, -x với đội 1), chuẩn hóa 0..1 từ địch gần nhất tới xa nhất; đội hình quá phẳng (< FA_MIN_DEPTH_SPREAD) thì không phân hàng. Chỉnh cân bằng = sửa các hằng số FA_*.
 */
const FIGHTER_ASSASSIN_FRONT_LEAD = 24;
const FA_MID_START = 0.25;
const FA_REAR_START = 0.75;
const FA_MID_FACTOR = 0.8;
const FA_REAR_FACTOR = 1.5;
const FA_FIGHTER_FACTOR = 0.8;
const FA_MIN_DEPTH_SPREAD = 60;
function isFighterAssassin(u) {
    return u.classes?.[0] === 'fighter' && u.classes?.[1] === 'assassin';
}
/**
 * Dựng bảng hàng cho combo Đấu sĩ + Sát thủ (O(số quân), gọi 1 lần mỗi lần chọn lại mục tiêu). Null = không áp (không phải combo, hoặc đội hình địch quá phẳng/không còn địch).
 * `limit` = vùng quét mục tiêu của `Sim.pickTarget`; `skip(e)` = địch miễn 100% sát thương (không tính là "với tới được").
 */
function fighterAssassinPlan(u, units, limit, skip) {
    if (!isFighterAssassin(u))
        return null;
    const sign = u.team === 0 ? 1 : -1;
    let min = Infinity;
    let max = -Infinity;
    for (const e of units) {
        if (!e.alive || e.team === u.team)
            continue;
        const p = e.x * sign;
        if (p < min)
            min = p;
        if (p > max)
            max = p;
    }
    const span = max - min;
    if (!(span >= FA_MIN_DEPTH_SPREAD))
        return null;
    let midReachable = false;
    for (const e of units) {
        if (!e.alive || e.team === u.team || skip(e))
            continue;
        const t = (e.x * sign - min) / span;
        if (t < FA_MID_START || t >= FA_REAR_START)
            continue;
        if (Math.hypot(e.x - u.x, e.y - u.y) <= limit) {
            midReachable = true;
            break;
        }
    }
    return { sign, min, span, midReachable };
}
/** Hệ số điểm mục tiêu của combo Đấu sĩ + Sát thủ theo hàng của `enemy` (nhân vào điểm trong `Sim.pickTarget`; điểm càng thấp càng được nhắm). */
function fighterAssassinTargetFactor(plan, enemy) {
    const t = (enemy.x * plan.sign - plan.min) / plan.span;
    if (t >= FA_REAR_START)
        return FA_REAR_FACTOR;
    if (t >= FA_MID_START)
        return FA_MID_FACTOR;
    return !plan.midReachable && hasClass(enemy, 'fighter') ? FA_FIGHTER_FACTOR : 1;
}
/**
 * Có đang ở chế độ "ép hàng sau" không: `u` là combo Tanker + Đấu sĩ VÀ tuyến đầu địch yếu (không còn tiền tuyến sống, hoặc mọi tiền tuyến sống máu < DIVE_FRONT_WEAK_FRAC).
 * Chạy O(số quân) nhưng sim.ts chỉ gọi 1 lần mỗi lần chọn lại mục tiêu (2.5s/quân); quân không thuộc combo thoát ngay ở dòng đầu.
 */
function diveActive(u, units) {
    if (!isTankFighter(u))
        return false;
    for (const e of units) {
        if (!e.alive || e.team === u.team || !isFrontline(e))
            continue;
        if (hpFrac(e) >= DIVE_FRONT_WEAK_FRAC)
            return false;
    }
    return true;
}
/** Hệ số điểm khi đang "ép hàng sau" (chỉ nhân khi `diveActive` true): hậu tuyến địch được ưu tiên, tiền tuyến địch (đang yếu) bị hoãn lại, còn lại giữ nguyên. */
function diveTargetFactor(enemy) {
    if (isBackline(enemy))
        return DIVE_SOFT_FACTOR;
    if (isFrontline(enemy))
        return DIVE_FRONT_FACTOR;
    return 1;
}
/**
 * KẾ HOẠCH ĐỘI (team plan) - bộ chọn: mỗi đội tại một thời điểm chỉ chạy MỘT kế hoạch tấn công (BLITZKRIEG hoặc PINCER, không bao giờ cả hai), để hai phương pháp không kéo xé đội hình.
 * Mọi phần KHÔNG thêm luật di chuyển mới, là hàm thuần (không rng), hệ số có trần/ngưỡng rõ ràng, mỗi cơ chế có công tắc ENABLE_* riêng. Chiều điểm theo `Sim.pickTarget`: điểm THẤP = ưu tiên, nên hệ số < 1 = ưu tiên.
 * Nhịp: `selectTeamPlan` chỉ đánh giá lại mỗi PLAN_EVAL_INTERVAL (2.5s), kế hoạch đã chọn được KHÓA PLAN_LOCK_DURATION (7s, B19; phá khóa sớm khi `planBroken`) trước khi đổi (chạy trong cùng vòng lặp theo đội với tín hiệu assassinStrike ở `Sim.step`).
 * (1) BLITZKRIEG (đột phá điểm yếu): chia sân địch thành BLITZKRIEG_Y_BANDS dải theo trục Y, tính tổng máu mỗi dải có địch; dải yếu nhất <= BLITZKRIEG_WEAK_RATIO x trung bình -> chốt dải đó làm "lối phá"; chỉ MŨI NHỌN (B18: tiền tuyến + mọi quân có class sát thủ/đấu sĩ, `isBlitzSpearhead`) chấm địch trong dải đó x BLITZKRIEG_SCORE_MULT (`blitzkriegTargetFactor`); trong lúc kế hoạch này chạy, giữ hàng của hậu tuyến + sát thủ được THẢ (`blitzkriegReleasesHold`, sim.ts) để cả đội xông cùng lúc.
 *     Trễ chống nhảy ở ngưỡng: đang BLITZKRIEG thì chỉ bỏ khi tỉ lệ vượt WEAK_RATIO + BLITZKRIEG_SWITCH_MARGIN; đang PINCER thì chỉ chuyển sang BLITZKRIEG khi tỉ lệ <= WEAK_RATIO - BLITZKRIEG_SWITCH_MARGIN.
 * (2) PINCER (gọng kìm): không có dải yếu nổi bật và đội hình địch dàn đều (dải mạnh nhất <= PINCER_BALANCE_MAX_RATIO x dải yếu nhất) -> mỗi quân đang tiến chọn bọc sườn về cánh (trên/dưới tâm đội hình địch) đang có ÍT đồng đội hơn (`pincerWings`, `pincerFlankSide`), thay luật chẵn/lẻ id cũ; trọng số bọc sườn <= PINCER_FLANK_MAX_MULT (dùng lại đúng số hạng bọc sườn có sẵn trong nhánh tiến quân của sim.ts, không thêm luật đi mới).
 * (3) CHAIN CC (`chainCcFactor`): chạy SONG SONG kế hoạch đội, không đi qua bộ chọn; chiêu có choáng/làm chậm chọn mục tiêu đơn ưu tiên kẻ đang bị mục tiêu hiện tại của pickTarget / đồng đội nhắm tới.
 * Cần >= 2 dải có địch mới có cái để so sánh (BLITZKRIEG/PINCER); địch dồn một dải -> 'none'. Trạng thái (TeamPlan) do sim.ts giữ theo ĐỘI. Chỉnh cân bằng = sửa hằng số đầu khối; tắt = đặt ENABLE_* = false.
 */
/** Công tắc bật/tắt độc lập. ENABLE_PLAN_SELECTOR tắt = không ép kế hoạch đội (luôn 'none': cũng tắt luôn BLITZKRIEG và PINCER); ENABLE_CHAIN_CC không phụ thuộc bộ chọn. */
exports.ENABLE_PLAN_SELECTOR = true;
exports.ENABLE_BLITZKRIEG = true;
exports.ENABLE_PINCER = true;
exports.ENABLE_AMBUSH = true;
exports.ENABLE_CHAIN_CC = true;
/**
 * DEFEND (B23 [2a], chọn kế hoạch; lùi-giữ [2b] và phản công cục bộ [2c] nằm ở defendHold.ts): đội YẾU thế (sức mạnh = tổng máu x tổng dps xấp xỉ, mình / địch <= DEFEND_ENTER_RATIO) và có điểm thủ (cổ chai, defense.ts)
 * và đã qua pha tập hợp thì vào 'defend'; ở lại tới khi tỉ lệ >= DEFEND_EXIT_RATIO (trễ chống rung; `planBroken` cho phép thoát sớm khi đạt ngưỡng này). Ưu tiên: BLITZKRIEG > AMBUSH > DEFEND > PINCER.
 * Chỉ bên yếu mới thủ (hòa thì không ai thủ). dps xấp xỉ mỗi quân = (công vật lý + công phép) x tốc đánh (chưa tính chiêu/crit). Chỉnh cân bằng = sửa hằng số DEFEND_*; tắt = ENABLE_DEFEND = false.
 * DEFEND_OVERRIDES_PINCER = true (Phiên 294): 'defend' đã có hành vi riêng (lùi-giữ [2b] + phản công cục bộ [2c] trong defendHold.ts) nên được chặn PINCER, đúng ưu tiên B23 (BLITZKRIEG > AMBUSH > DEFEND > PINCER). Hoàn tác: đặt false để 'defend' chỉ lấp chỗ 'none' sau khi PINCER không đủ điều kiện.
 */
exports.ENABLE_DEFEND = true;
exports.DEFEND_OVERRIDES_PINCER = true;
exports.DEFEND_ENTER_RATIO = 0.75;
exports.DEFEND_EXIT_RATIO = 0.95;
exports.DEFEND_MIN_UNITS = 3;
/**
 * Nhịp đánh giá lại kế hoạch (giây) và thời gian khóa tối thiểu một kế hoạch đã chọn (giây).
 * B19: khóa 7s (trước 2.5s) để mắt người theo kịp ý đồ; trong lúc khóa chỉ đổi khi kế hoạch VỠ (`planBroken`: Pincer mất một cánh hoặc trung tâm, Blitzkrieg dải lối phá hết địch).
 */
exports.PLAN_EVAL_INTERVAL = 2.5;
exports.PLAN_LOCK_DURATION = 4;
/** BLITZKRIEG: số dải Y; dải yếu nhất <= WEAK_RATIO x trung bình thì đột phá; MARGIN = trễ chống đổi sát ngưỡng; SCORE_MULT = hệ số điểm (< 1 = ưu tiên) cho địch trong dải lối phá. */
exports.BLITZKRIEG_Y_BANDS = 3;
exports.BLITZKRIEG_WEAK_RATIO = 0.55;
exports.BLITZKRIEG_SWITCH_MARGIN = 0.10;
exports.BLITZKRIEG_SCORE_MULT = 0.9; // Giữ nhẹ: ưu tiên dải yếu nhưng không bỏ qua địch sát mặt để chạy ngang sân
/** PINCER: trần trọng số bọc sườn của quân CÁNH; dàn đều khi dải mạnh nhất <= BALANCE_MAX_RATIO x dải yếu nhất và đủ quân tối thiểu. */
exports.PINCER_FLANK_MAX_MULT = 0.45;
exports.PINCER_FLANK_SPREAD = 90; // Biên độ giãn cánh vừa phải để hai cánh không tách quá xa trung tâm
exports.PINCER_BALANCE_MAX_RATIO = 1.20;
exports.PINCER_MIN_UNITS = 4;
/**
 * PINCER có TRUNG TÂM giữ chân (B17). Công tắc riêng: tắt = quay về luật cũ (mọi quân tiến đều chọn cánh). Quyết định KHÔNG thêm luật đi riêng, chỉ đổi vai:
 * TRUNG TÂM = tiền tuyến (`isFrontline`: tank/đấu sĩ không phải sát thủ) KHÔNG bọc sườn, đi thẳng vào mục tiêu giữ trục giữa; CÁNH = mọi quân còn lại, bọc sườn về cánh ít quân cánh hơn (`pincerWings` chỉ đếm quân cánh)
 * và, TRƯỚC tín hiệu `assassinStrike` của đội (tiền tuyến đã giao chiến/địch tung chiêu/hết 8s/hết tiền tuyến), bị cắt bước tiến khi chạm tiền tuyến đồng đội gần mục tiêu + PINCER_WING_HOLD_OFFSET (`pincerWingHoldDistance`): tập kết ở sườn rồi mới khép.
 * Hậu tuyến/sát thủ vẫn dùng luật giữ hàng riêng (offset 40) vì được chọn trước trong `??`. Đội không có quân cánh nào (toàn tiền tuyến) thì sim.ts giữ luật cũ (mọi quân bọc sườn).
 */
exports.ENABLE_PINCER_CENTER = true;
exports.PINCER_WING_HOLD_OFFSET = 30;
/** AMBUSH (B21): mai phục trong bụi khi đội yếu thế/ngang đầu trận (tổng máu mình/địch <= 0.95), >= 40% đội ẩn được và có bụi trong tầm với. */
exports.AMBUSH_HP_RATIO_MAX = 0.95;
exports.AMBUSH_EARLY_SEC = 4.0;
exports.AMBUSH_MIN_HIDE_FRAC = 0.4;
exports.AMBUSH_SEEK_RANGE = 260;
exports.AMBUSH_MAX_SEC = 10;
exports.AMBUSH_LOCKOUT_SEC = 20;
exports.AMBUSH_TRIGGER_PAD = 42;
exports.AMBUSH_BAIT_MARGIN = 14;
/**
 * CHAIN CC: chiêu choáng/làm chậm nhân điểm CHAIN_CC_TARGET_MULT (< 1 = ưu tiên) cho mục tiêu đang bị nhắm; mỗi người nhắm thêm giảm CHAIN_CC_ALLY_STEP nhưng KHÔNG thấp hơn CHAIN_CC_MIN_MULT (trần).
 * Không áp (hệ số 1) khi mục tiêu đã hết giá trị: máu < CHAIN_CC_MIN_HP_FRAC hoặc đang choáng còn > CHAIN_CC_MAX_STUN_LEFT giây.
 */
exports.CHAIN_CC_TARGET_MULT = 0.85;
const CHAIN_CC_ALLY_STEP = 0.05;
const CHAIN_CC_MIN_MULT = 0.7;
const CHAIN_CC_MIN_HP_FRAC = 0.15;
const CHAIN_CC_MAX_STUN_LEFT = 0.5;
/** Kế hoạch rỗng ban đầu (chưa chọn). evalAt = lockUntil = 0 nên tick đầu tiên sẽ tính ngay. */
exports.NO_PLAN = { kind: 'none', band: -1, lockUntil: 0, evalAt: 0 };
/** Dải Y (0..BLITZKRIEG_Y_BANDS-1) chứa tọa độ y: chia đều đoạn ARENA_MIN_Y..ARENA_MAX_Y. */
function blitzkriegBandOf(y) {
    const t = (y - arena_1.ARENA_MIN_Y) / (arena_1.ARENA_MAX_Y - arena_1.ARENA_MIN_Y);
    return Math.min(exports.BLITZKRIEG_Y_BANDS - 1, Math.max(0, Math.floor(t * exports.BLITZKRIEG_Y_BANDS)));
}
const NO_CHOICE = { kind: 'none', band: -1 };
const DEFEND_CHOICE = { kind: 'defend', band: -1 };
/** dps xấp xỉ của một quân = (công vật lý + công phép) x tốc đánh; chưa tính chiêu/crit/xuyên giáp. Thuần hàm. */
function approxDps(u) {
    return (u.stats.physicalAttack + u.stats.magicAttack) * u.stats.attackSpeed;
}
/** Sức mạnh đội = tổng máu x tổng dps xấp xỉ (cùng dạng định luật Lanchester); trả sức mạnh `team` / sức mạnh địch (Infinity khi địch hết hoặc địch không có dps). Thuần hàm, không rng. */
function teamPowerRatio(team, units) {
    let myHp = 0;
    let myDps = 0;
    let foeHp = 0;
    let foeDps = 0;
    for (const u of units) {
        if (!u.alive)
            continue;
        const hp = Math.max(0, u.hp);
        if (u.team === team) {
            myHp += hp;
            myDps += approxDps(u);
        }
        else {
            foeHp += hp;
            foeDps += approxDps(u);
        }
    }
    const foe = foeHp * foeDps;
    return foe > 0 ? (myHp * myDps) / foe : Infinity;
}
/** B23 [2a]: đội có nên ở 'defend' không (có điểm thủ, đủ quân, yếu thế với trễ: vào khi <= ENTER, ở đến khi >= EXIT). Thuần hàm, không rng. */
function wantsDefend(team, units, current, available) {
    if (!exports.ENABLE_DEFEND || !available)
        return false;
    let allies = 0;
    for (const u of units)
        if (u.alive && u.team === team)
            allies++;
    if (allies < exports.DEFEND_MIN_UNITS)
        return false;
    const ratio = teamPowerRatio(team, units);
    return current.kind === 'defend' ? ratio < exports.DEFEND_EXIT_RATIO : ratio <= exports.DEFEND_ENTER_RATIO;
}
/**
 * Ứng viên kế hoạch từ tổng máu địch theo dải Y (xem khối chú thích trên), không xét khóa/nhịp. Thuần hàm, không rng; hòa thì dải có chỉ số nhỏ hơn thắng (tất định).
 * Cần >= 2 dải có địch; BLITZKRIEG xét trước (ngưỡng có trễ theo `current.kind`), rồi PINCER khi dàn đều; còn lại 'none'.
 */
function evaluatePlan(team, units, current, bushes, nowSec, ambushLockoutUntil, defendAvailable) {
    if (current.kind === 'ambush')
        return { kind: 'ambush', band: -1 };
    const strength = new Array(exports.BLITZKRIEG_Y_BANDS).fill(0);
    const count = new Array(exports.BLITZKRIEG_Y_BANDS).fill(0);
    for (const e of units) {
        if (!e.alive || e.team === team)
            continue;
        const b = blitzkriegBandOf(e.y);
        strength[b] += Math.max(0, e.hp);
        count[b]++;
    }
    let populated = 0;
    let total = 0;
    let totalCount = 0;
    let weakest = -1;
    let strongest = -1;
    for (let b = 0; b < exports.BLITZKRIEG_Y_BANDS; b++) {
        if (count[b] === 0)
            continue;
        populated++;
        total += strength[b];
        totalCount += count[b];
        if (weakest < 0 || strength[b] < strength[weakest])
            weakest = b;
        if (strongest < 0 || strength[b] > strength[strongest])
            strongest = b;
    }
    if (populated < 2) {
        if (canAmbush(team, units, bushes, nowSec, ambushLockoutUntil))
            return { kind: 'ambush', band: -1 };
        return wantsDefend(team, units, current, defendAvailable) ? DEFEND_CHOICE : NO_CHOICE;
    }
    const avg = total / populated;
    const ratio = avg > 0 ? strength[weakest] / avg : 1;
    if (canAmbush(team, units, bushes, nowSec, ambushLockoutUntil))
        return { kind: 'ambush', band: -1 };
    if (exports.DEFEND_OVERRIDES_PINCER && wantsDefend(team, units, current, defendAvailable))
        return DEFEND_CHOICE; // B23: đội yếu có cổ chai ưu tiên giữ thế thủ, không bị Blitzkrieg kéo lao ra khỏi cổ chai
    if (exports.ENABLE_BLITZKRIEG) {
        // Trễ: đang đột phá thì khó bỏ (ngưỡng nới), đang gọng kìm thì khó chuyển sang đột phá (ngưỡng siết); chưa có kế hoạch thì dùng đúng ngưỡng
        const limit = current.kind === 'blitzkrieg'
            ? exports.BLITZKRIEG_WEAK_RATIO + exports.BLITZKRIEG_SWITCH_MARGIN
            : current.kind === 'pincer'
                ? exports.BLITZKRIEG_WEAK_RATIO - exports.BLITZKRIEG_SWITCH_MARGIN
                : exports.BLITZKRIEG_WEAK_RATIO;
        if (ratio <= limit) {
            // Giữ dải lối phá cũ nếu nó chỉ yếu hơn dải yếu nhất trong biên SWITCH_MARGIN (không đổi lối phá vì chênh lệch nhỏ)
            const keep = current.kind === 'blitzkrieg' && current.band >= 0 && count[current.band] > 0 && strength[current.band] <= strength[weakest] * (1 + exports.BLITZKRIEG_SWITCH_MARGIN);
            return { kind: 'blitzkrieg', band: keep ? current.band : weakest };
        }
    }
    if (exports.ENABLE_PINCER && totalCount >= exports.PINCER_MIN_UNITS && strength[weakest] > 0 && strength[strongest] <= exports.PINCER_BALANCE_MAX_RATIO * strength[weakest]) {
        let allyCount = 0;
        for (const a of units)
            if (a.alive && a.team === team)
                allyCount++;
        if (allyCount >= exports.PINCER_MIN_UNITS)
            return { kind: 'pincer', band: -1 };
    }
    if (!exports.DEFEND_OVERRIDES_PINCER && wantsDefend(team, units, current, defendAvailable))
        return DEFEND_CHOICE; // chỉ khi PINCER không đủ điều kiện
    return NO_CHOICE;
}
/**
 * Kế hoạch của đội `team` (xem khối chú thích trên). ENABLE_PLAN_SELECTOR tắt -> luôn NO_PLAN (không ép kế hoạch). Chưa tới nhịp đánh giá (PLAN_EVAL_INTERVAL) thì trả lại đúng `current`.
 * Tới nhịp thì tính ứng viên (`evaluatePlan`): giống `current` thì giữ; khác (loại hoặc dải) mà `current` còn khóa và CHƯA VỠ (`planBroken`) thì vẫn giữ `current`; hết khóa hoặc vỡ mới đổi và khóa lại PLAN_LOCK_DURATION.
 */
function selectTeamPlan(team, units, current, nowSec, bushes = [], ambushLockoutUntil = 0, defendAvailable = false) {
    if (!exports.ENABLE_PLAN_SELECTOR)
        return exports.NO_PLAN;
    if (nowSec < current.evalAt)
        return current;
    const evalAt = nowSec + exports.PLAN_EVAL_INTERVAL;
    const next = evaluatePlan(team, units, current, bushes, nowSec, ambushLockoutUntil, defendAvailable);
    const snap = planSnapshot(team, units, current);
    if ((next.kind === current.kind && next.band === current.band) || (nowSec < current.lockUntil && !planBroken(team, units, current, snap))) {
        return { kind: current.kind, band: current.band, lockUntil: current.lockUntil, evalAt, ...snap };
    }
    // B19: chỉ khóa kế hoạch THẬT; 'none' không khóa; 'ambush' khóa theo AMBUSH_MAX_SEC
    const lockDur = next.kind === 'none' ? 0 : next.kind === 'ambush' ? exports.AMBUSH_MAX_SEC : exports.PLAN_LOCK_DURATION;
    const fresh = { kind: next.kind, band: next.band, lockUntil: nowSec + lockDur, evalAt };
    return { ...fresh, ...planSnapshot(team, units, fresh) };
}
/** B19: trạng thái hiện tại của đội cho `planBroken` (cộng dồn cờ "đã từng có" trong cùng lần khóa). Chỉ Pincer có số liệu; kế hoạch khác trả rỗng. Thuần hàm, không rng. */
function planSnapshot(team, units, plan) {
    if (plan.kind !== 'pincer')
        return {};
    let center = false;
    for (const a of units) {
        if (a.alive && a.team === team && isPincerCenter(a)) {
            center = true;
            break;
        }
    }
    const w = pincerWings(team, units);
    const both = !!w && w.upper > 0 && w.lower > 0;
    return { hadCenter: !!plan.hadCenter || center, hadBothWings: !!plan.hadBothWings || both };
}
/**
 * B19 - KẾ HOẠCH VỠ (được phá khóa sớm): Pincer: trung tâm từng có nay không còn ai sống, hoặc hai cánh từng có quân nay một cánh trống;
 * Blitzkrieg: dải lối phá không còn địch sống. `snap` = kết quả `planSnapshot` cùng tick (cờ "đã từng có" đã cộng dồn). Thuần hàm, không rng.
 */
function planBroken(team, units, plan, snap) {
    if (plan.kind === 'blitzkrieg') {
        for (const e of units) {
            if (e.alive && e.team !== team && blitzkriegBandOf(e.y) === plan.band)
                return false;
        }
        return true;
    }
    if (plan.kind === 'defend')
        return teamPowerRatio(team, units) >= exports.DEFEND_EXIT_RATIO; // B23 [2a]: hồi sức đủ thì được thoát sớm
    if (plan.kind !== 'pincer')
        return false;
    let center = false;
    for (const a of units) {
        if (a.alive && a.team === team && isPincerCenter(a)) {
            center = true;
            break;
        }
    }
    if (snap.hadCenter && !center)
        return true;
    const w = pincerWings(team, units);
    return !!snap.hadBothWings && (!w || w.upper === 0 || w.lower === 0);
}
/**
 * BLITZKRIEG (B18) - MŨI NHỌN: quân nhanh dồn vào dải yếu. = tiền tuyến (`isFrontline`, giữ hành vi cũ) HOẶC mọi quân có class sát thủ/đấu sĩ ở bất kì ô class nào (Dio, Rayquaza, Charizard, Black Kyurem, Ho-oh, Regigigas).
 * Pháp sư/xạ thủ/hỗ trợ thuần không phải mũi nhọn (chỉ hưởng lợi từ việc được thả giữ hàng). Thuần hàm, không rng.
 */
function isBlitzSpearhead(u) {
    return isFrontline(u) || hasClass(u, 'assassin', 'fighter');
}
/**
 * BLITZKRIEG (B18) - THẢ GIỮ HÀNG: true khi đội đang ở kế hoạch 'blitzkrieg' (và công tắc bật) và `u` là mũi nhọn (`isBlitzSpearhead`, hoặc không truyền `u`).
 * Hậu tuyến thuần (pháp sư/xạ thủ/hỗ trợ) vẫn giữ hàng sau tiền tuyến để không lao vào tầm cận chiến địch. Thuần hàm, không rng.
 */
function blitzkriegReleasesHold(plan, u) {
    return exports.ENABLE_BLITZKRIEG && plan.kind === 'blitzkrieg' && (!u || isBlitzSpearhead(u));
}
/** Hệ số điểm mục tiêu của BLITZKRIEG (nhân vào điểm trong `Sim.pickTarget`; < 1 = ưu tiên): chỉ MŨI NHỌN (`isBlitzSpearhead`) của đội đang ở 'blitzkrieg' mới bị ảnh hưởng, địch trong dải lối phá x BLITZKRIEG_SCORE_MULT. */
function blitzkriegTargetFactor(u, enemy, plan) {
    if (!exports.ENABLE_BLITZKRIEG || plan.kind !== 'blitzkrieg' || !isBlitzSpearhead(u))
        return 1;
    return blitzkriegBandOf(enemy.y) === plan.band ? exports.BLITZKRIEG_SCORE_MULT : 1;
}
/** AMBUSH (B21): mồi = tiền tuyến (tank/đấu sĩ không phải sát thủ) đứng rìa bụi dụ địch; phần còn lại là quân ẩn vào bụi. */
function isAmbushBait(u) {
    return isFrontline(u);
}
/** Kiểm tra đội `team` có đủ điều kiện mở kế hoạch 'ambush' không: đầu trận, không trong lockout, yếu thế/ngang, >= 40% đội ẩn được và có bụi trong tầm với. */
function canAmbush(team, units, bushes, nowSec, lockoutUntil) {
    if (!exports.ENABLE_AMBUSH || bushes.length === 0 || nowSec > exports.AMBUSH_EARLY_SEC || nowSec < lockoutUntil)
        return false;
    let myHp = 0;
    let foeHp = 0;
    let totalAllies = 0;
    let hiders = 0;
    let hasBushInRange = false;
    const seek2 = exports.AMBUSH_SEEK_RANGE * exports.AMBUSH_SEEK_RANGE;
    for (const u of units) {
        if (!u.alive)
            continue;
        const hp = Math.max(0, u.hp);
        if (u.team !== team) {
            foeHp += hp;
            continue;
        }
        myHp += hp;
        totalAllies++;
        if (!isAmbushBait(u)) {
            hiders++;
            if (!hasBushInRange) {
                for (let i = 0; i < bushes.length; i++) {
                    const dx = bushes[i].x - u.x;
                    const dy = bushes[i].y - u.y;
                    if (dx * dx + dy * dy <= seek2) {
                        hasBushInRange = true;
                        break;
                    }
                }
            }
        }
    }
    return totalAllies > 0 && foeHp > 0 && myHp / foeHp <= exports.AMBUSH_HP_RATIO_MAX && hiders / totalAllies >= exports.AMBUSH_MIN_HIDE_FRAC && hasBushInRange;
}
/** Ghim `u.ambushBushId` cho mọi quân đội `team` chưa ghim: quân ẩn chọn bụi ít đồng đội nhất (cùng số thì gần nhất); mồi chọn bụi có nhiều quân ẩn nhất (gần rìa dụ địch). */
function assignAmbushBushes(team, units, bushes) {
    if (bushes.length === 0)
        return;
    const counts = new Map();
    for (const u of units) {
        if (u.alive && u.team === team && u.ambushBushId !== undefined) {
            counts.set(u.ambushBushId, (counts.get(u.ambushBushId) ?? 0) + 1);
        }
    }
    for (const passBait of [false, true]) {
        for (const u of units) {
            if (!u.alive || u.team !== team || u.ambushBushId !== undefined || isAmbushBait(u) !== passBait)
                continue;
            let best = null;
            let bestScore = Infinity;
            for (let i = 0; i < bushes.length; i++) {
                const b = bushes[i];
                const c = counts.get(b.id) ?? 0;
                const d2 = (b.x - u.x) * (b.x - u.x) + (b.y - u.y) * (b.y - u.y);
                // Quân ẩn: ít đồng đội nhất; Mồi: nhiều đồng đội đang ẩn nhất (dùng -c)
                const score = (passBait ? -c : c) * 1e9 + d2;
                if (score < bestScore) {
                    bestScore = score;
                    best = b;
                }
            }
            if (best) {
                u.ambushBushId = best.id;
                counts.set(best.id, (counts.get(best.id) ?? 0) + 1);
            }
        }
    }
}
/** Xóa toàn bộ ghim bụi mai phục của đội `team`. */
function clearAmbushPins(team, units) {
    for (const u of units) {
        if (u.team === team)
            u.ambushBushId = undefined;
    }
}
/**
 * Sập bẫy mai phục (kiểm tra MỖI tick đầu `Sim.step`): true khi quá AMBUSH_MAX_SEC, mồi đã giao chiến/địch tung chiêu (`strike`),
 * quân ẩn đã lộ, hoặc có địch bước vào vùng kích hoạt quanh bụi đang mai phục (`b.r + AMBUSH_TRIGGER_PAD`, trước khi địch vào hẳn trong bụi).
 */
function shouldSpringAmbush(team, units, bushById, strike, nowSec, plan) {
    if (plan.kind !== 'ambush')
        return false;
    if (strike || nowSec >= plan.lockUntil)
        return true;
    const activeBushes = [];
    const seenIds = new Set();
    for (const u of units) {
        if (!u.alive || u.team !== team)
            continue;
        if (!isAmbushBait(u) && u.revealUntil !== undefined && nowSec < u.revealUntil)
            return true;
        const bid = u.bushId ?? u.ambushBushId;
        if (bid !== undefined && !seenIds.has(bid)) {
            const b = bushById.get(bid);
            if (b) {
                seenIds.add(bid);
                activeBushes.push(b);
            }
        }
    }
    if (activeBushes.length === 0)
        return false;
    for (const e of units) {
        if (!e.alive || e.team === team)
            continue;
        for (let i = 0; i < activeBushes.length; i++) {
            const b = activeBushes[i];
            const rad = b.r + exports.AMBUSH_TRIGGER_PAD;
            const dx = e.x - b.x;
            const dy = e.y - b.y;
            if (dx * dx + dy * dy <= rad * rad)
                return true;
        }
    }
    return false;
}
/**
 * PINCER, phần 1 - đếm đồng đội mỗi cánh: cánh TRÊN = y < tâm Y của địch sống, cánh DƯỚI = còn lại. sim.ts gọi 1 lần/tick/đội, chỉ khi kế hoạch là 'pincer' (O(số quân)). Null = không còn địch. Thuần hàm, không rng.
 */
function pincerWings(team, units) {
    let sumY = 0;
    let n = 0;
    for (const e of units) {
        if (!e.alive || e.team === team)
            continue;
        sumY += e.y;
        n++;
    }
    if (n === 0)
        return null;
    const pivotY = sumY / n;
    let upper = 0;
    let lower = 0;
    for (const a of units) {
        if (!a.alive || a.team !== team || isPincerCenter(a))
            continue; // B17: trung tâm không tính vào cánh (nếu không tiền tuyến lệch một phía làm lệch số đếm hai cánh)
        if (a.y < pivotY)
            upper++;
        else
            lower++;
    }
    return { pivotY, upper, lower };
}
/** PINCER (B17): `u` có thuộc nhóm TRUNG TÂM giữ chân không (= tiền tuyến, khi ENABLE_PINCER_CENTER bật). Chỉ có nghĩa khi đội đang ở kế hoạch 'pincer' và có quân cánh (upper+lower > 0). */
function isPincerCenter(u) {
    return exports.ENABLE_PINCER_CENTER && isFrontline(u);
}
/**
 * PINCER (B17) - TẬP KẾT CỦA CÁNH: trả khoảng cách tối thiểu tới `target` mà quân CÁNH `u` được tiến tới trước khi trung tâm giao chiến = khoảng cách của tiền tuyến đồng đội gần `target` nhất + PINCER_WING_HOLD_OFFSET.
 * Null = không giữ: công tắc tắt, đội không ở kế hoạch 'pincer' (`pincerActive` false), `u` là trung tâm, đã có tín hiệu `strike` (khép gọng), không có tiền tuyến sống, hoặc có địch trong ASSASSIN_SELF_DEFENSE_DIST (bị áp sát thì tự vệ).
 * Chỉ cắt bước tiến (dừng tại chỗ, không lùi) nên không đổi hướng mỗi tick. Thuần hàm, không rng.
 */
function pincerWingHoldDistance(u, target, units, strike, pincerActive) {
    if (!exports.ENABLE_PINCER_CENTER || strike || !pincerActive || isPincerCenter(u))
        return null;
    for (const e of units) {
        if (e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= ASSASSIN_SELF_DEFENSE_DIST)
            return null;
    }
    return holdBehindAnchor(u, target, units, false, exports.PINCER_WING_HOLD_OFFSET);
}
/**
 * PINCER, phần 2 - cánh bọc sườn của `u`: trả -1 (cánh trên, y nhỏ) hoặc +1 (cánh dưới) = cánh đang có ÍT đồng đội hơn (không tính chính `u`). Hòa thì ở lại cánh hiện tại (không đổi qua đổi lại).
 * Sau khi `u` sang cánh kia thì số đếm cân bằng và nó ở lại, nên không dao động. Thay luật cũ chỉ dựa chẵn/lẻ id. Thuần hàm, không rng.
 */
function pincerFlankSide(u, wings) {
    const inUpper = u.y < wings.pivotY;
    const upperOthers = wings.upper - (inUpper ? 1 : 0);
    const lowerOthers = wings.lower - (inUpper ? 0 : 1);
    if (upperOthers < lowerOthers)
        return -1;
    if (lowerOthers < upperOthers)
        return 1;
    return inUpper ? -1 : 1;
}
/**
 * CHAIN CC - hệ số điểm mục tiêu cho chiêu CÓ choáng/làm chậm chọn mục tiêu đơn (nhân vào điểm; < 1 = ưu tiên, giống `pickTarget`). `focus` = số quân nhắm `enemy`: chính `caster` (qua `targetId` = mục tiêu pickTarget)
 * cộng đồng đội (`targetId`). Có người nhắm thì hệ số = CHAIN_CC_TARGET_MULT trừ CHAIN_CC_ALLY_STEP cho mỗi người nhắm thêm, không thấp hơn CHAIN_CC_MIN_MULT (trần). Không ai nhắm, ENABLE_CHAIN_CC tắt,
 * hoặc mục tiêu đã hết giá trị (máu < CHAIN_CC_MIN_HP_FRAC, hoặc đang choáng còn > CHAIN_CC_MAX_STUN_LEFT giây) -> 1. `targetId` là của tick trước (pickTarget chạy sau castReadySkills). Thuần hàm, không rng.
 */
function chainCcFactor(caster, enemy, units) {
    if (!exports.ENABLE_CHAIN_CC)
        return 1;
    if (enemy.maxHp > 0 && enemy.hp / enemy.maxHp < CHAIN_CC_MIN_HP_FRAC)
        return 1;
    if (enemy.effects?.some((ef) => ef.type === 'stun' && ef.duration > CHAIN_CC_MAX_STUN_LEFT))
        return 1;
    let focus = caster.targetId === enemy.id ? 1 : 0;
    for (const a of units) {
        if (a.alive && a.team === caster.team && a.id !== caster.id && a.targetId === enemy.id)
            focus++;
    }
    if (focus === 0)
        return 1;
    return Math.max(CHAIN_CC_MIN_MULT, exports.CHAIN_CC_TARGET_MULT - CHAIN_CC_ALLY_STEP * (focus - 1));
}
/**
 * Sát thủ + Pháp sư "không lao vào giữa tuyến đầu địch" (class chính 'assassin' + class phụ 'mage', hiện Rayquaza): cú LAO TỨC THÌ (Dragon Ascent, Dash engage) bị chặn khi đích đáp
 * nằm giữa cụm đông. KHÔNG thêm luật đi riêng: chỉ là một điều kiện (veto) mà `skills/dragonAscent.ts` và `skills/dash.ts` gọi trước khi tung. Thuần hàm, không rng, không trạng thái.
 * "Giữa tuyến đầu" = mục tiêu có > AM_DIVE_MAX_NEIGHBORS địch khác đứng cạnh (cùng định nghĩa `neighborCount` như Teleport của Dio). "Lao" = đích cách xa hơn tầm đánh + AM_DIVE_MIN_GAP;
 * đã giáp mặt (gap nhỏ) thì không chặn, nếu không Rayquaza đang đánh giữa trận sẽ mất chiêu chính. Bị chặn thì đi bộ theo luật sát thủ có sẵn (đi vòng rìa, chờ tín hiệu `assassinStrike`) và tung lại khi giáp mặt hoặc khi mục tiêu thưa người.
 * Chỉnh cân bằng = sửa 2 hằng số AM_DIVE_*.
 */
const AM_DIVE_MIN_GAP = 40;
const AM_DIVE_MAX_NEIGHBORS = 2;
function isAssassinMage(u) {
    return u.classes?.[0] === 'assassin' && u.classes?.[1] === 'mage';
}
/** true = `u` (Sát thủ + Pháp sư) KHÔNG được lao tức thì xuống `target` vì đích đáp nằm giữa cụm địch đông. Quân khác class luôn trả false. */
function assassinMageDiveBlocked(u, target, units) {
    if (!isAssassinMage(u))
        return false;
    const gap = Math.hypot(target.x - u.x, target.y - u.y) - (u.stats.attackRange + (u.size + target.size) / 2);
    if (gap <= AM_DIVE_MIN_GAP)
        return false;
    return (0, assassin_1.neighborCount)(units, target, AM_DIVE_MAX_NEIGHBORS + 1) > AM_DIVE_MAX_NEIGHBORS;
}
/** Mục tiêu cú lao tức thì của Sát thủ + Pháp sư: mục tiêu `pickTarget` đang giữ (`u.targetId`, đã tính máu thấp, độ lẻ, class mỏng) nếu còn sống và là địch; ngược lại (chưa có/đã chết, hoặc quân khác class) dùng `nearest` như cũ. */
function diveTarget(u, units, nearest) {
    if (!isAssassinMage(u) || u.targetId === undefined)
        return nearest;
    for (const e of units) {
        if (e.id === u.targetId)
            return e.alive && e.team !== u.team ? e : nearest;
    }
    return nearest;
}
function hasClass(u, ...classes) {
    return !!u.classes && classes.some((c) => u.classes.includes(c));
}
/** "Mồi mỏng" (cho luật che chắn): có class mỏng (chính/phụ) VÀ class chính KHÔNG phải tank/fighter. Đấu sĩ/tanker mang class phụ mỏng (Black Kyurem) thân vẫn trâu nên không tính. */
function isSoftBody(u) {
    const primary = u.classes?.[0];
    return hasClass(u, ...SOFT_CLASSES) && primary !== 'tank' && primary !== 'fighter';
}
/** Hậu tuyến: class CHÍNH là mage/marksman/support và không phải sát thủ. */
function isBackline(u) {
    if (hasClass(u, 'assassin') || isPillarCaster(u))
        return false;
    const primary = u.classes?.[0];
    return !!primary && SOFT_CLASSES.includes(primary);
}
/** Tiền tuyến làm "mỏ neo": class CHÍNH là tank/fighter và không phải sát thủ (Charizard có assassin nên không làm mỏ neo). */
function isFrontline(u) {
    if (hasClass(u, 'assassin'))
        return false;
    const primary = u.classes?.[0];
    return primary === 'tank' || primary === 'fighter';
}
/** Khe đệm (px, tâm-tâm): hậu tuyến đứng sau tanker gần mục tiêu nhất ít nhất chừng này. */
const BACKLINE_OFFSET = 40;
/** B28: Đội trưởng tiền tuyến (`squadRole === 'captain'`) được coi như đứng gần mục tiêu hơn chừng này (px) khi chọn mỏ neo của `holdBehindAnchor`; chỉnh cân bằng = sửa hằng số. */
const CAPTAIN_ANCHOR_BIAS = 24;
/**
 * Hậu tuyến giữ sau tiền tuyến: trả khoảng cách tối thiểu (tâm-tâm) tới `target` mà `u` được phép tiến tới
 * = khoảng cách từ tiền tuyến đồng đội gần `target` nhất + BACKLINE_OFFSET. `u` không phải hậu tuyến, hoặc đội không còn tiền tuyến
 * sống -> null (đi bình thường). Chỉ giới hạn pha TIẾN QUÂN (dist > reach), không đụng orbit/kiting trong tầm đánh.
 * Chỉ hạn chế bước tiến (dừng tại chỗ khi chạm ngưỡng, không lùi) nên không đổi hướng mỗi tick; tiền tuyến tiến lên thì ngưỡng tự nới ra.
 * `strike` = tín hiệu lao vào của đội (Sim.assassinStrike, chốt true một lần/trận: tiền tuyến đã giao chiến, địch tung chiêu, hết ASSASSIN_MAX_WAIT_SEC, hoặc hết tiền tuyến). Khi true thì THẢ giữ hàng (null): nếu không, tiền tuyến chậm/choáng/đánh địch khác xa mục tiêu của hậu tuyến khiến ngưỡng nằm ngoài tầm đánh và hậu tuyến đứng chờ vô hạn.
 */
function backlineHoldDistance(u, target, units, strike = false) {
    return !strike && isBackline(u) ? holdBehindAnchor(u, target, units, true) : null;
}
/** Hậu tuyến đứng lố phía trước đường giữ (hold) ít hơn ngần này (px) thì vẫn đứng yên; lố hơn mới lùi (tránh dịch trước-sau liên tục khi tiền tuyến nhích). */
exports.BACKLINE_RETREAT_SLACK = 20;
/**
 * Hậu tuyến lố phía trước tiền tuyến (ví dụ đặt trước Regigigas lúc bắt đầu): trả quãng (px) cần LÙI VỀ SAU để về đúng đường giữ
 * (hold - BACKLINE_RETREAT_SLACK - dist, <= 0 thì trả 0). Không phải hậu tuyến / không có tiền tuyến sống -> 0. Chỉ dùng ở pha TIẾN QUÂN (dist > reach).
 * Lùi từng bước (sim.ts giới hạn bước theo tốc chạy) và dừng đúng ranh giới nên không vượt quá rồi quay lại; tiền tuyến tiến lên thì hold co lại -> hậu tuyến tự tiến theo. Thuần hàm, không rng.
 */
function backlineRetreatDistance(u, target, units, dist, strike = false) {
    if (strike || !isBackline(u))
        return 0;
    const hold = holdBehindAnchor(u, target, units, true);
    if (hold === null)
        return 0;
    return Math.max(0, hold - exports.BACKLINE_RETREAT_SLACK - dist);
}
/** Khoảng cách trống (tanker/đấu sĩ hoặc bất kì địch nào) sát thủ coi là "bị áp sát" -> thôi chờ, tự vệ. */
const ASSASSIN_SELF_DEFENSE_DIST = 90;
/** Tiền tuyến đồng đội có địch trong bán kính này (px, tâm-tâm) = "đã giao chiến" -> sát thủ cả đội lao vào. */
const ASSASSIN_ENGAGE_DIST = 60;
/** Chờ tối đa (giây từ lúc bắt đầu trận); hết giờ thì lao vào dù chưa có tín hiệu (không để sát thủ đứng mãi). */
const ASSASSIN_MAX_WAIT_SEC = 8;
/** Một chiêu của địch còn được tính là "vừa xài" trong chừng này giây (phải <= thời gian sống của castEvents ~0.95s). */
const ASSASSIN_BIG_CAST_WINDOW = 0.9;
/**
 * Sát thủ chờ đúng lúc, phần 1 - TÍN HIỆU LAO VÀO của đội `team` (sim.ts gọi 1 lần/tick/đội, chốt thành true một lần rồi không đổi lại). True khi:
 * (a) đội không còn tiền tuyến sống (không có ai để nép sau), (b) một tiền tuyến đã có địch trong ASSASSIN_ENGAGE_DIST (đã giao chiến),
 * (c) địch vừa tung chiêu (castEvents có caster là quân đội kia, trong ASSASSIN_BIG_CAST_WINDOW), hoặc (d) hết ASSASSIN_MAX_WAIT_SEC. Thuần hàm, không rng.
 */
const ASSASSIN_SELF_DEFENSE_DIST_SQ = ASSASSIN_SELF_DEFENSE_DIST * ASSASSIN_SELF_DEFENSE_DIST;
const ASSASSIN_ENGAGE_DIST_SQ = ASSASSIN_ENGAGE_DIST * ASSASSIN_ENGAGE_DIST;
function assassinStrikeSignal(team, units, castEvents, nowSec, getUnit) {
    if (nowSec >= ASSASSIN_MAX_WAIT_SEC)
        return true;
    for (let i = 0; i < castEvents.length; i++) {
        const ev = castEvents[i];
        if (ev.casterId < 0 || nowSec - ev.time > ASSASSIN_BIG_CAST_WINDOW)
            continue;
        const c = getUnit(ev.casterId);
        if (c && c.team !== team)
            return true;
    }
    let hasFront = false;
    for (let i = 0; i < units.length; i++) {
        const f = units[i];
        if (!f.alive || f.team !== team || !isFrontline(f))
            continue;
        hasFront = true;
        for (let j = 0; j < units.length; j++) {
            const e = units[j];
            if (!e.alive || e.team === team)
                continue;
            const dx = e.x - f.x;
            const dy = e.y - f.y;
            if (dx * dx + dy * dy <= ASSASSIN_ENGAGE_DIST_SQ)
                return true;
        }
    }
    return !hasFront;
}
/**
 * Sát thủ chờ đúng lúc, phần 2 - GIỮ SAU TIỀN TUYẾN: cùng luật với `backlineHoldDistance` (không tiến gần mục tiêu hơn tiền tuyến + BACKLINE_OFFSET)
 * nhưng cho SÁT THỦ, và chỉ khi `strike` (tín hiệu lao vào của đội) còn false. Null = đi bình thường: đã có tín hiệu, không phải sát thủ, không có tiền tuyến,
 * hoặc có địch trong ASSASSIN_SELF_DEFENSE_DIST quanh sát thủ (bị áp sát thì không đứng chờ chết). Chỉ cắt bước tiến, không đổi hướng (đường vòng assassinApproachDir giữ nguyên).
 */
function assassinHoldDistance(u, target, units, strike) {
    if (strike || !hasClass(u, 'assassin'))
        return null;
    for (let i = 0; i < units.length; i++) {
        const e = units[i];
        if (!e.alive || e.team === u.team)
            continue;
        const dx = e.x - u.x;
        const dy = e.y - u.y;
        if (dx * dx + dy * dy <= ASSASSIN_SELF_DEFENSE_DIST_SQ)
            return null;
    }
    // Đấu sĩ + Sát thủ (Charizard): đứng NGANG tiền tuyến (được lố trước FIGHTER_ASSASSIN_FRONT_LEAD) thay vì nấp sau nó
    const offset = isFighterAssassin(u) ? -FIGHTER_ASSASSIN_FRONT_LEAD : BACKLINE_OFFSET;
    return holdBehindAnchor(u, target, units, false, offset);
}
/**
 * Sát thủ tập hợp: sát thủ đang đứng lố phía trước đường giữ (xếp đầu hàng) thì LÙI về sau tiền tuyến thay vì lao vào ngay hoặc đứng im.
 * Trả quãng (px) cần lùi = hold - BACKLINE_RETREAT_SLACK - dist (<= 0 thì 0), cùng khe 20px chống dịch trước-sau như hậu tuyến. 0 khi: đã có tín hiệu lao vào (`strike`), không phải sát thủ,
 * không có tiền tuyến, hoặc có địch trong ASSASSIN_SELF_DEFENSE_DIST (bị áp sát thì tự vệ đánh trả, không chạy). Chỉ dùng ở pha TIẼN QUÂN. Thuần hàm, không rng.
 */
function assassinRetreatDistance(u, target, units, dist, strike) {
    const hold = assassinHoldDistance(u, target, units, strike);
    if (hold === null)
        return 0;
    return Math.max(0, hold - exports.BACKLINE_RETREAT_SLACK - dist);
}
/**
 * Đường giữ chung cho hậu tuyến + sát thủ: khoảng cách tối thiểu tới `target` = khoảng cách của tiền tuyến đồng đội gần `target` nhất + BACKLINE_OFFSET.
 * Null = không giữ/không lùi: không có tiền tuyến sống, HOẶC (`freeIfAhead` = true, dùng cho HẬU TUYẾN) `u` đã đứng ngang/trước tiền tuyến đó (khoảng cách của u tới target <= anchorDist):
 * xạ thủ đặt giữa sân tự là hàng đầu nên cứ đánh, không lùi. SÁT THỦ truyền `freeIfAhead` = false: xếp đầu hàng vẫn bị giữ và phải LÙI về sau tiền tuyến tập hợp (`assassinRetreatDistance`) để cả đội lao vào cùng lúc.
 */
function holdBehindAnchor(u, target, units, freeIfAhead, offset = BACKLINE_OFFSET) {
    let anchorDist = Infinity;
    for (let i = 0; i < units.length; i++) {
        const a = units[i];
        if (!a.alive || a.team !== u.team || a.id === u.id || !isFrontline(a))
            continue;
        // B28: Đội trưởng tiền tuyến được ưu tiên làm mỏ neo (khoảng cách tính như đứng gần mục tiêu hơn CAPTAIN_ANCHOR_BIAS px)
        const dx = a.x - target.x;
        const dy = a.y - target.y;
        const d = Math.sqrt(dx * dx + dy * dy) - (a.squadRole === 'captain' ? CAPTAIN_ANCHOR_BIAS : 0);
        if (d < anchorDist)
            anchorDist = d;
    }
    if (anchorDist === Infinity)
        return null;
    if (freeIfAhead) {
        const ux = u.x - target.x;
        const uy = u.y - target.y;
        if (ux * ux + uy * uy <= anchorDist * anchorDist)
            return null;
    }
    return anchorDist + offset;
}
/** Che chắn (peel): hậu tuyến bị coi là "bị áp sát" khi có địch trong bán kính này (px, tâm-tâm). */
const PEEL_THREAT_RADIUS = 70;
/** Tanker chỉ đi cứu hậu tuyến nằm trong bán kính này quanh nó (xa hơn thì không kịp, giữ nhiệm vụ cũ). */
const PEEL_MAX_DIST = 280;
/** Sau khi bị kéo sang địch đang áp sát, tanker giữ mục tiêu mới ít nhất chừng này giây (chống đổi qua đổi lại); sim.ts đặt `retargetAt`. */
exports.PEEL_HOLD_SEC = 1.0;
/** Hậu tuyến bắt đầu rút khi có địch trong bán kính này; dừng rút khi tanker đã ở trong PEEL_RETREAT_STOP_DIST hoặc tanker xa hơn PEEL_RETREAT_MAX_DIST. */
const PEEL_RETREAT_TRIGGER = 55;
const PEEL_RETREAT_STOP_DIST = 36;
const PEEL_RETREAT_MAX_DIST = 320;
/** `u` có phải tiền tuyến gần `s` nhất trong các tiền tuyến sống cùng đội không (hoà thì id nhỏ hơn thắng). */
function isClosestFrontline(u, s, units) {
    const du = Math.hypot(u.x - s.x, u.y - s.y);
    for (const f of units) {
        if (!f.alive || f.team !== u.team || f.id === u.id || !isFrontline(f))
            continue;
        const df = Math.hypot(f.x - s.x, f.y - s.y);
        if (df < du || (df === du && f.id < u.id))
            return false;
    }
    return true;
}
/**
 * Che chắn (peel), phần 1 - TANKER ĐỔI MỤC TIÊU: nếu `u` là tiền tuyến và là tiền tuyến gần nhất của một hậu tuyến đồng đội (trong PEEL_MAX_DIST)
 * đang bị địch áp sát (<= PEEL_THREAT_RADIUS), trả địch đang áp sát hậu tuyến đó (gần hậu tuyến nhất) để `u` lao vào đánh. Không có -> null.
 * `cur` = mục tiêu đang giữ: nếu nó cũng đang áp sát hậu tuyến đó thì giữ nguyên (chống rung). `skip(e)` = địch cần bỏ qua (miễn 100% sát thương).
 * Thuần hàm, không rng.
 */
function peelTarget(u, units, cur, skip) {
    if (!isFrontline(u))
        return null;
    let allyD = Infinity;
    let ally = null;
    let threat = null;
    for (const s of units) {
        if (!s.alive || s.team !== u.team || !isBackline(s))
            continue;
        const du = Math.hypot(u.x - s.x, u.y - s.y);
        if (du > PEEL_MAX_DIST || du >= allyD)
            continue;
        let tD = PEEL_THREAT_RADIUS;
        let tE = null;
        for (const e of units) {
            if (!e.alive || e.team === u.team || skip(e))
                continue;
            const d = Math.hypot(e.x - s.x, e.y - s.y);
            if (d < tD) {
                tD = d;
                tE = e;
            }
        }
        if (!tE || !isClosestFrontline(u, s, units))
            continue;
        allyD = du;
        ally = s;
        threat = tE;
    }
    if (!ally || !threat)
        return null;
    if (cur && cur.alive && cur.team !== u.team && !skip(cur) && Math.hypot(cur.x - ally.x, cur.y - ally.y) < PEEL_THREAT_RADIUS)
        return cur;
    return threat;
}
/**
 * Peel, bản CACHE (thay O(N^2)/tick): `peelTarget` gốc chạy cho MỖI tiền tuyến mỗi tick và với mỗi hậu tuyến lại quét toàn bộ quân (tìm địch áp sát + tìm tiền tuyến gần nhất).
 * Hai kết quả đó chỉ phụ thuộc hậu tuyến (không phụ thuộc `u`), nên tính 1 lần cho mỗi hậu tuyến/tick: O(số hậu tuyến x số quân), rồi mỗi tiền tuyến chỉ duyệt danh sách ngắn các hậu tuyến đang bị áp sát.
 * Cùng luật chọn (hậu tuyến gần `u` nhất, hòa theo thứ tự `units`), thuần hàm, không rng. Khác bản gốc duy nhất: dùng vị trí/miễn thương lúc dựng bảng (đầu tick) nên lệch tối đa 1 tick di chuyển; quân chết giữa tick bị bỏ qua ở `peelTargetCached`.
 */
const PEEL_THREAT_RADIUS_SQ = PEEL_THREAT_RADIUS * PEEL_THREAT_RADIUS;
const PEEL_MAX_DIST_SQ = PEEL_MAX_DIST * PEEL_MAX_DIST;
const PEEL_RETREAT_TRIGGER_SQ = PEEL_RETREAT_TRIGGER * PEEL_RETREAT_TRIGGER;
function buildPeelCache(units, skip) {
    const cache = [[], []];
    for (let i = 0; i < units.length; i++) {
        const s = units[i];
        if (!s.alive || !isBackline(s))
            continue;
        let tD2 = PEEL_THREAT_RADIUS_SQ;
        let tE = null;
        for (let j = 0; j < units.length; j++) {
            const e = units[j];
            if (!e.alive || e.team === s.team || skip(e))
                continue;
            const dx = e.x - s.x;
            const dy = e.y - s.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < tD2) {
                tD2 = d2;
                tE = e;
            }
        }
        if (!tE)
            continue;
        let bestD2 = Infinity;
        let closestId = -1;
        for (let j = 0; j < units.length; j++) {
            const f = units[j];
            if (!f.alive || f.team !== s.team || !isFrontline(f))
                continue;
            const dx = f.x - s.x;
            const dy = f.y - s.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2 || (d2 === bestD2 && f.id < closestId)) {
                bestD2 = d2;
                closestId = f.id;
            }
        }
        if (closestId < 0)
            continue;
        cache[s.team === 0 ? 0 : 1].push({ ally: s, threat: tE, closestId });
    }
    return cache;
}
/** Bản dùng cache của `peelTarget` (cùng ý nghĩa tham số `cur`/`skip`); `cache` từ `buildPeelCache` của tick hiện tại. */
function peelTargetCached(u, cache, cur, skip) {
    if (!isFrontline(u))
        return null;
    let allyD2 = Infinity;
    let ally = null;
    let threat = null;
    const list = cache[u.team === 0 ? 0 : 1];
    for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.closestId !== u.id || !p.ally.alive || !p.threat.alive)
            continue;
        const dx = u.x - p.ally.x;
        const dy = u.y - p.ally.y;
        const du2 = dx * dx + dy * dy;
        if (du2 > PEEL_MAX_DIST_SQ || du2 >= allyD2)
            continue;
        allyD2 = du2;
        ally = p.ally;
        threat = p.threat;
    }
    if (!ally || !threat)
        return null;
    if (cur && cur.alive && cur.team !== u.team && !skip(cur)) {
        const dx = cur.x - ally.x;
        const dy = cur.y - ally.y;
        if (dx * dx + dy * dy < PEEL_THREAT_RADIUS_SQ)
            return cur;
    }
    return threat;
}
/**
 * Che chắn (peel), phần 2 - HẬU TUYẾN RÚT VỀ TANKER: `u` là hậu tuyến có địch trong PEEL_RETREAT_TRIGGER -> trả vector đơn vị hướng về tiền tuyến
 * đồng đội gần nhất (trong PEEL_RETREAT_MAX_DIST, và chưa ở sát nó trong PEEL_RETREAT_STOP_DIST). Ngược lại null.
 * Chỉ trả HƯỚNG; sim.ts quyết định có đi không (không cho văng ra khỏi tầm đánh). Thuần hàm, không rng.
 */
function peelRetreatDir(u, units) {
    if (!isBackline(u))
        return null;
    let chased = false;
    for (let i = 0; i < units.length; i++) {
        const e = units[i];
        if (!e.alive || e.team === u.team)
            continue;
        const dx = e.x - u.x;
        const dy = e.y - u.y;
        if (dx * dx + dy * dy <= PEEL_RETREAT_TRIGGER_SQ) {
            chased = true;
            break;
        }
    }
    if (!chased)
        return null;
    let bestD2 = Infinity;
    let anchor = null;
    for (let i = 0; i < units.length; i++) {
        const f = units[i];
        if (!f.alive || f.team !== u.team || f.id === u.id || !isFrontline(f))
            continue;
        const dx = f.x - u.x;
        const dy = f.y - u.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) {
            bestD2 = d2;
            anchor = f;
        }
    }
    if (!anchor)
        return null;
    const bestD = Math.sqrt(bestD2);
    if (bestD <= PEEL_RETREAT_STOP_DIST || bestD > PEEL_RETREAT_MAX_DIST)
        return null;
    return { x: (anchor.x - u.x) / bestD, y: (anchor.y - u.y) / bestD };
}
/** Đệm (px) quanh vùng thiên thạch đang cảnh báo: bằng đệm của `getMeteorAvoidanceVector` (meteorEvasion.ts) để peel không bước vào chỗ mà luật né thiên thạch sẽ lập tức đẩy ra. */
const PEEL_METEOR_MARGIN = 18;
/**
 * Che chắn (peel), phần 3 - CHẶN BƯỚC RÚT VÀO VÙNG THIÊN THẠCH: true nếu vị trí (x,y) của quân kích thước `size` nằm trong vùng thiên thạch còn đang cảnh báo
 * (chưa chạm đất). sim.ts bỏ bước rút (peel) nếu trả true, để hậu tuyến không chạy từ chỗ bị áp sát vào chỗ sắp bị thiên thạch rơi. Thuần hàm, không rng.
 */
function entersMeteorZone(x, y, size, meteors, nowSec) {
    for (const m of meteors) {
        if (m.landed || nowSec >= m.landAt)
            continue;
        if (Math.hypot(x - m.x, y - m.y) < m.r + size / 2 + PEEL_METEOR_MARGIN)
            return true;
    }
    return false;
}
/**
 * Chặn bước vào VÙNG RỦI RO CỦA CHIÊU (`SkillCastEvent.danger`, chiêu AoE có cảnh báo): true nếu `u` đang bước từ (u.x,u.y) đến (nx,ny) mà điểm đến nằm trong vùng của đội KHÁC,
 * còn hiệu lực (fromSec <= nowSec < untilSec) VÀ bước đó làm `u` GẦN TÂM hơn (quân đang ở trong vùng vẫn được bước ra, không bị kẹt). Đệm = PEEL_METEOR_MARGIN như thiên thạch.
 * Thuần hàm, không rng. Hiện chỉ Dragon Ascent điền `danger`; chiêu khác chưa nên chưa được né.
 */
function entersDangerZone(u, nx, ny, castEvents, nowSec) {
    for (const ev of castEvents) {
        const z = ev.danger;
        if (!z || z.team === u.team || nowSec < z.fromSec || nowSec >= z.untilSec)
            continue;
        const reach = z.r + u.size / 2 + PEEL_METEOR_MARGIN;
        const dNew = Math.hypot(nx - z.x, ny - z.y);
        if (dNew < reach && dNew < Math.hypot(u.x - z.x, u.y - z.y))
            return true;
    }
    return false;
}
/**
 * Né CHỦ ĐỘNG vùng rủi ro của chiêu (B1): nếu `u` đang đứng trong vùng `danger` còn hiệu lực của đội KHÁC (cùng bán kính + đệm với `entersDangerZone`),
 * trả vector đơn vị đẩy ra xa tâm vùng (cộng `edgeInward` để không bị ép vào mép trên/dưới); nhiều vùng chồng nhau thì cộng vector rồi chuẩn hóa. Ở đúng tâm (d~0) thì chạy ngang ra phía sân nhà
 * (team 0 sang trái, team 1 sang phải) để không dùng rng. Không trong vùng nào -> null. Chỉ trả HƯỚNG; sim.ts quyết định có chạy không (bỏ qua quân miễn 100% sát thương, quân đang tụ lực). Thuần hàm, không rng.
 */
function dangerAvoidDir(u, castEvents, nowSec) {
    let vx = 0;
    let vy = 0;
    let inside = false;
    for (const ev of castEvents) {
        const z = ev.danger;
        if (!z || z.team === u.team || nowSec < z.fromSec || nowSec >= z.untilSec)
            continue;
        const dx = u.x - z.x;
        const dy = u.y - z.y;
        const d = Math.hypot(dx, dy);
        if (d >= z.r + u.size / 2 + PEEL_METEOR_MARGIN)
            continue;
        inside = true;
        if (d < 0.001) {
            vx += u.team === 0 ? -1 : 1;
        }
        else {
            vx += dx / d;
            vy += dy / d;
        }
    }
    if (!inside)
        return null;
    vy += (0, arena_1.edgeInward)(u.y);
    const len = Math.hypot(vx, vy);
    return len < 0.05 ? null : { x: vx / len, y: vy / len };
}
/** Rút lui hồi phục: vào rút khi máu < ENTER, ra khi máu >= EXIT (hysteresis, khoảng 30%-50%) hoặc hết RETREAT_MAX_SEC; sau đó khóa RETREAT_LOCKOUT_SEC mới được rút lại. */
const RETREAT_ENTER_FRAC = 0.3;
const RETREAT_EXIT_FRAC = 0.5;
exports.RETREAT_MAX_SEC = 4;
exports.RETREAT_LOCKOUT_SEC = 6;
/** Đã nép xong mà máu vẫn < RETREAT_EXIT_FRAC thì đứng nghỉ tối đa chiến này (giây) trước khi được ra đánh lại; địch áp sát trong RETREAT_ENEMY_RADIUS vẫn khiến rút tiếp trong lúc nghỉ. */
exports.RETREAT_REST_SEC = 8;
/** Đã ở trong bán kính này quanh đồng đội đích đến thì không tiến thêm về phía nó nữa (chỉ còn lực né địch). */
const RETREAT_ANCHOR_STOP = 50;
/** Địch trong bán kính này đẩy người rút ra xa (mỗi địch 0..1 theo độ gần) với trọng số RETREAT_AWAY_WEIGHT so với lực kéo về đồng đội (=1). */
const RETREAT_ENEMY_RADIUS = 120;
const RETREAT_AWAY_WEIGHT = 0.8;
/** Bị địch đuổi liên tục: khi hết RETREAT_MAX_SEC mà vẫn còn địch trong RETREAT_ENEMY_RADIUS và máu < EXIT thì được rút tiếp, nhưng tổng thời gian một lần rút không quá chiến này (giây, tính từ lúc bắt đầu) để không chạy vòng vô tận. */
exports.RETREAT_CHASE_MAX_SEC = 10;
/** Có địch nào đang trong RETREAT_ENEMY_RADIUS quanh `u` (= đang bị đuổi/áp sát). Thuần hàm, không rng. */
function retreatChased(u, units) {
    for (const e of units) {
        if (e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) < RETREAT_ENEMY_RADIUS)
            return true;
    }
    return false;
}
function hpFrac(u) {
    return u.maxHp > 0 ? u.hp / u.maxHp : 1;
}
/** Đồng đội sống để nép về: ưu tiên tiền tuyến gần nhất, không có thì đồng đội bất kì gần nhất; không còn ai -> null. */
function retreatAnchor(u, units) {
    let front = null;
    let frontD = Infinity;
    let any = null;
    let anyD = Infinity;
    for (const a of units) {
        if (!a.alive || a.team !== u.team || a.id === u.id)
            continue;
        const d = Math.hypot(a.x - u.x, a.y - u.y);
        if (d < anyD) {
            anyD = d;
            any = a;
        }
        if (d < frontD && isFrontline(a)) {
            frontD = d;
            front = a;
        }
    }
    return front ?? any;
}
/** Có nên BẮT ĐẦU rút lui: máu < RETREAT_ENTER_FRAC, đã hết khóa (`retreatReadyAt`) và còn đồng đội để nép. Thuần hàm. */
function retreatShouldStart(u, nowSec, units) {
    if (hpFrac(u) >= RETREAT_ENTER_FRAC)
        return false;
    if (u.retreatReadyAt !== undefined && nowSec < u.retreatReadyAt)
        return false;
    // Không còn đồng đội để nép: vẫn rút (chỉ chạy ra xa địch đang áp sát, xem retreatDir) nếu có địch trong RETREAT_ENEMY_RADIUS; không có địch gần thì retreatDir null nên sim vẫn đánh bình thường
    return retreatAnchor(u, units) !== null || retreatChased(u, units);
}
/** Đang rút thì có TIẾP TỤC không (chỉ xem máu; hết giờ tối đa do sim.ts kiểm tra bằng `retreatUntil`). Đặt ngưỡng ra (0.5) cao hơn ngưỡng vào (0.3) để không dao động. */
function retreatShouldContinue(u) {
    return hpFrac(u) < RETREAT_EXIT_FRAC;
}
/**
 * Hướng rút (vector đơn vị) = kéo về đồng đội nép (trừ khi đã trong RETREAT_ANCHOR_STOP) + đẩy ra khỏi các địch trong RETREAT_ENEMY_RADIUS.
 * Null = không cần/không thể rút (không còn đồng đội, hoặc đã nép xong và không có địch gần) -> sim.ts cho quay lại đánh. Thuần hàm, không rng.
 * `obstacles` + `nowSec` (tùy chọn): có thì hướng rút được lái né đá CỨNG nằm phía trước (`solidObstaclePush`, cùng hàm với `backlineRetreatSteer`). Đá chỉ BẺ hướng sẵn có, không tự tạo hướng rút
 * (nên `retreatSettled` gọi không truyền đá vẫn cho cùng kết quả null/khác null). Bị đá triệt tiêu hẳn hướng rút (tổng quá ngắn) thì giữ hướng gốc, `collideObstacles` lo trượt tiếp.
 */
function retreatDir(u, units, obstacles, nowSec = 0) {
    const anchor = retreatAnchor(u, units);
    let vx = 0;
    let vy = 0;
    // Không có đồng đội (anchor null): bỏ lực kéo, chỉ còn lực đẩy khỏi địch bên dưới
    if (anchor) {
        const ad = Math.hypot(anchor.x - u.x, anchor.y - u.y);
        if (ad > RETREAT_ANCHOR_STOP) {
            vx += (anchor.x - u.x) / ad;
            vy += (anchor.y - u.y) / ad;
        }
    }
    for (const e of units) {
        if (!e.alive || e.team === u.team)
            continue;
        const ex = u.x - e.x;
        const ey = u.y - e.y;
        const d = Math.hypot(ex, ey);
        if (d < 0.001 || d >= RETREAT_ENEMY_RADIUS)
            continue;
        const w = (1 - d / RETREAT_ENEMY_RADIUS) * RETREAT_AWAY_WEIGHT;
        vx += (ex / d) * w;
        vy += (ey / d) * w;
    }
    // Không có đồng đội: chạy khỏi địch dễ bị ép vào mép sân rồi kẹt -> thêm lực đẩy vào giữa (chỉ khi đang thực sự có lực đẩy khỏi địch, không tự đi một mình)
    if (!anchor && Math.hypot(vx, vy) >= 0.05) {
        vy += (0, arena_1.edgeInward)(u.y);
        const half = u.size / 2;
        if (u.x < half + RETREAT_EDGE_X_ZONE)
            vx += Math.min(1, (half + RETREAT_EDGE_X_ZONE - u.x) / RETREAT_EDGE_X_ZONE);
        else if (u.x > types_1.WORLD.w - half - RETREAT_EDGE_X_ZONE)
            vx -= Math.min(1, (u.x - (types_1.WORLD.w - half - RETREAT_EDGE_X_ZONE)) / RETREAT_EDGE_X_ZONE);
    }
    const len = Math.hypot(vx, vy);
    if (len < 0.05)
        return null;
    const dirX = vx / len;
    const dirY = vy / len;
    if (!obstacles || obstacles.length === 0)
        return { x: dirX, y: dirY };
    // Né đá cứng phía trước hướng rút: cộng lực đẩy lệch ra, chuẩn hóa lại; đá triệt tiêu hẳn (kẹt) thì giữ hướng gốc
    const push = solidObstaclePush(u, dirX, dirY, obstacles, nowSec);
    const sx = dirX + push.x;
    const sy = dirY + push.y;
    const slen = Math.hypot(sx, sy);
    return slen < RETREAT_STEER_MIN_LEN ? { x: dirX, y: dirY } : { x: sx / slen, y: sy / slen };
}
/**
 * Rút lui, phần NGHỈ: `u` đã NÉP XONG = còn đồng đội để nép, đang trong RETREAT_ANCHOR_STOP quanh nó, và không còn địch trong RETREAT_ENEMY_RADIUS (tức `retreatDir` null
 * vì không còn lực kéo/đẩy, khác với null do hết đồng đội). sim.ts khi thấy true thì cho đứng nghỉ (tối đa RETREAT_REST_SEC) thay vì thả ra đánh lại ngay. Thuần hàm, không rng.
 */
function retreatSettled(u, units) {
    const anchor = retreatAnchor(u, units);
    if (!anchor || Math.hypot(anchor.x - u.x, anchor.y - u.y) > RETREAT_ANCHOR_STOP)
        return false;
    return retreatDir(u, units) === null;
}
/** Khoảng cách (px) từ mép trái/phải sân mà hậu tuyến đang lùi bắt đầu bị đẩy vào giữa (trục Y dùng `edgeInward` có sẵn). */
const RETREAT_EDGE_X_ZONE = 30;
/** Đá đứng phía sau trong bán kính (o.r + size*0.4 + này) thì đẩy hướng lùi lệch ra. */
const RETREAT_OBSTACLE_MARGIN = 24;
/** Vector lái ngắn hơn ngưỡng này (lực kéo ngược triệt tiêu hướng lùi = kẹt góc/đá) thì trượt theo tiếp tuyến thay vì đứng yên. */
const RETREAT_STEER_MIN_LEN = 0.35;
/** Đồng đội đứng phía sau trong bán kính (tâm-tâm) (size_u+size_a)/2 + chừng này (px) thì đẩy hướng lùi lệch ra, để không lùi xuyên/đè lên đồng đội (rồi bị `separate()` đẩy ngược lại). */
const RETREAT_ALLY_MARGIN = 14;
/**
 * Lực đẩy khỏi đá CỨNG (đã qua `solidAt`) nằm PHÍA TRƯỚC hướng di chuyển (dirX,dirY là vector đơn vị): đá trong bán kính (o.r + size*0.4 + RETREAT_OBSTACLE_MARGIN) và có tích vô hướng
 * dương với hướng đi thì đẩy ngược chiều tâm đá, lực tuyến tính theo độ gần, hệ số 1.5. Dùng chung cho `retreatDir` (rút hồi phục) và `backlineRetreatSteer` (hậu tuyến lùi). Thuần hàm, không rng.
 */
function solidObstaclePush(u, dirX, dirY, obstacles, nowSec) {
    let px = 0;
    let py = 0;
    for (const o of obstacles) {
        if (nowSec < o.solidAt)
            continue;
        const range = o.r + u.size * 0.4 + RETREAT_OBSTACLE_MARGIN;
        const ox = o.x - u.x;
        const oy = o.y - u.y;
        const d = Math.hypot(ox, oy);
        if (d < 0.001 || d >= range || ox * dirX + oy * dirY <= 0)
            continue;
        const w = 1 - d / range;
        px -= (ox / d) * w * 1.5;
        py -= (oy / d) * w * 1.5;
    }
    return { x: px, y: py };
}
/**
 * Hậu tuyến lùi (`backlineRetreatDistance`), phần LÁI HƯỚNG: nhận hướng lùi thẳng ra xa mục tiêu (`awayX`,`awayY` là vector đơn vị), cộng lực đẩy khỏi mép trên/dưới (`edgeInward`),
 * mép trái/phải, và đá đã cứng ở phía sau (lực tuyến tính theo độ gần). Kẹt góc/đá chặn hẳn (tổng vector quá ngắn) thì trượt theo tiếp tuyến (đầu tiên về phía giữa sân theo trục Y,
 * hòa thì theo chẵn lẻ id) để không đứng ép vào mép. Trả vector đơn vị. Thuần hàm, không rng.
 */
function backlineRetreatSteer(u, awayX, awayY, obstacles, nowSec, units) {
    let vx = awayX;
    let vy = awayY + (0, arena_1.edgeInward)(u.y);
    const half = u.size / 2;
    if (u.x < half + RETREAT_EDGE_X_ZONE)
        vx += Math.min(1, (half + RETREAT_EDGE_X_ZONE - u.x) / RETREAT_EDGE_X_ZONE);
    else if (u.x > types_1.WORLD.w - half - RETREAT_EDGE_X_ZONE)
        vx -= Math.min(1, (u.x - (types_1.WORLD.w - half - RETREAT_EDGE_X_ZONE)) / RETREAT_EDGE_X_ZONE);
    // Đá cứng PHÍA SAU (chắn đường lùi): dùng chung `solidObstaclePush` với `retreatDir`
    const rockPush = solidObstaclePush(u, awayX, awayY, obstacles, nowSec);
    vx += rockPush.x;
    vy += rockPush.y;
    // Đồng đội đứng PHÍA SAU (chắn đường lùi): đẩy lệch ra, lực tuyến tính theo độ gần (cùng kiểu với đá)
    for (const a of units) {
        if (!a.alive || a.team !== u.team || a.id === u.id)
            continue;
        const range = (u.size + a.size) / 2 + RETREAT_ALLY_MARGIN;
        const ax = a.x - u.x;
        const ay = a.y - u.y;
        const d = Math.hypot(ax, ay);
        if (d < 0.001 || d >= range || ax * awayX + ay * awayY <= 0)
            continue;
        const w = 1 - d / range;
        vx -= (ax / d) * w * 1.2;
        vy -= (ay / d) * w * 1.2;
    }
    const len = Math.hypot(vx, vy);
    if (len < RETREAT_STEER_MIN_LEN) {
        // Kẹt: trượt vuông góc hướng lùi, ưu tiên phía giữa sân theo Y
        let tx = -awayY;
        let ty = awayX;
        const toMid = types_1.WORLD.h / 2 - u.y;
        if (Math.abs(toMid) > 1 ? ty * toMid < 0 : u.id % 2 === 0) {
            tx = -tx;
            ty = -ty;
        }
        return { x: tx, y: ty };
    }
    return { x: vx / len, y: vy / len };
}
/** Giãn đội hình: hệ số nhân khoảng cách cá nhân giữa đồng đội, từ 1 (bình thường, co cụm) lên SPREAD_MAX khi thiên thạch đang cảnh báo (hoặc sắp sinh trong SPREAD_LEAD_SEC giây). */
const SPREAD_MAX = 1.6;
const SPREAD_LEAD_SEC = 1.5;
/** Sau khi thiên thạch chạm đất, hệ số giãn co dần về 1 trong chừng này (giây); phải <= METEOR_EXPLODE_DURATION (1.2s) vì thiên thạch bị dọn khỏi `meteors` sau đó. */
const SPREAD_RAMP_OUT_SEC = 1.0;
/** Bước giãn khi đang trong tầm đánh (tầm xa) = SPREAD_STEP_FRAC * tốc chạy, cộng vào bước orbit/kiting. */
exports.SPREAD_STEP_FRAC = 0.5;
/**
 * Giãn đội hình, phần 1 - HỆ SỐ GIÃN dùng chung cho cả hai đội (sim.ts tính 1 lần/tick): SPREAD_MAX khi có thiên thạch đang cảnh báo (chưa chạm đất),
 * tăng tuyến tính từ 1 khi còn < SPREAD_LEAD_SEC giây tới lần sinh kế (`nextMeteorAt`), còn lại = 1. Thuần hàm, không rng.
 */
function meteorSpreadFactor(meteors, nextMeteorAt, nowSec) {
    for (const m of meteors) {
        if (!m.landed && nowSec < m.landAt)
            return SPREAD_MAX;
    }
    const lead = nextMeteorAt - nowSec;
    let f = 1;
    if (lead > 0 && lead < SPREAD_LEAD_SEC)
        f = 1 + (SPREAD_MAX - 1) * (1 - lead / SPREAD_LEAD_SEC);
    // Ramp-out: thiên thạch vừa chạm đất (còn trong `meteors` đến expireAt = landAt + METEOR_EXPLODE_DURATION 1.2s) -> hệ số co dần tuyến tính về 1 trong SPREAD_RAMP_OUT_SEC thay vì tắt đột ngột (tránh quân bị kéo co cụm giật cục).
    for (const m of meteors) {
        if (!m.landed)
            continue;
        const since = nowSec - m.landAt;
        if (since >= 0 && since < SPREAD_RAMP_OUT_SEC)
            f = Math.max(f, 1 + (SPREAD_MAX - 1) * (1 - since / SPREAD_RAMP_OUT_SEC));
    }
    return f;
}
/**
 * Giãn đội hình khi AoE chiêu, theo ĐỘI: SPREAD_MAX nếu có chiêu của đội KHÁC đang có vùng `danger` còn hiệu lực (fromSec <= nowSec < untilSec), ngược lại 1.
 * Không ramp (thời gian cảnh báo của chiêu chỉ ~0.85s). sim.ts lấy max với `meteorSpreadFactor`. Thuần hàm, không rng. Hiện chỉ Dragon Ascent điền `danger`.
 */
function dangerSpreadFactor(team, castEvents, nowSec) {
    for (const ev of castEvents) {
        const z = ev.danger;
        if (z && z.team !== team && nowSec >= z.fromSec && nowSec < z.untilSec)
            return SPREAD_MAX;
    }
    return 1;
}
/**
 * Giãn đội hình, phần 2 - LỰC GIÃN cho quân tầm xa đang trong tầm đánh (nhánh tiến quân đã có luật giãn riêng, sim.ts chỉ nhân `spread` vào khoảng cách cá nhân):
 * đẩy `u` ra khỏi đồng đội trong (size_u+size_a)*1.5*spread, mỗi đồng đội đóng góp 0..1 theo độ gần; kẹp độ dài <= 1. Null khi spread <= 1 hoặc không ai chật.
 * Chỉ trả HƯỚNG/độ mạnh; sim.ts quyết định có cộng không (không để văng khỏi tầm đánh). Thuần hàm, không rng.
 */
function allySpreadPush(u, units, spread) {
    if (spread <= 1)
        return null;
    let px = 0;
    let py = 0;
    for (let i = 0; i < units.length; i++) {
        const a = units[i];
        if (!a.alive || a.team !== u.team || a.id === u.id)
            continue;
        const dx = u.x - a.x;
        let dy = u.y - a.y;
        if (Math.abs(dy) < 8)
            dy = u.id > a.id ? 10 : -10; // thẳng hàng ngang: thêm lệch dọc để không chật một làn (giống luật giãn khi tiến quân)
        const space = (u.size + a.size) * 1.5 * spread;
        if (dx >= space || dx <= -space || dy >= space || dy <= -space)
            continue;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.000001 || d2 >= space * space)
            continue;
        const d = Math.sqrt(d2);
        const w = (space - d) / space;
        px += (dx / d) * w;
        py += (dy / d) * w;
    }
    const len2 = px * px + py * py;
    if (len2 < 0.0025)
        return null;
    const len = Math.sqrt(len2);
    const k = len > 1 ? 1 / len : 1;
    return { x: px * k, y: py * k };
}
/**
 * Hệ số điểm mục tiêu: `attacker` đang cân nhắc đánh `enemy`.
 * `units` = mọi quân (để đếm cụm), `getUnit` = tra quân theo id (để biết `enemy` đang nhắm ai).
 */
function targetClassFactor(attacker, enemy, units, getUnit) {
    if (isFighterAssassin(attacker))
        return 1; // chấm theo HÀNG địch trong Sim.pickTarget (fighterAssassinTargetFactor), không theo luật class của sát thủ
    if (hasClass(attacker, 'assassin')) {
        const primary = enemy.classes?.[0];
        const secondary = enemy.classes?.[1];
        if (primary && SOFT_CLASSES.includes(primary))
            return ASSASSIN_SOFT_PRIMARY;
        if (primary === 'tank')
            return ASSASSIN_AVOID_TANK;
        // Class chính đấu sĩ: thân trâu, class phụ mỏng (Black Kyurem) không biến nó thành mồi
        if (primary === 'fighter')
            return 1;
        if (secondary && SOFT_CLASSES.includes(secondary))
            return ASSASSIN_SOFT_SECONDARY;
        return 1;
    }
    const attackerPrimary = attacker.classes?.[0];
    if (attackerPrimary === 'mage' || attackerPrimary === 'marksman') {
        const n = (0, assassin_1.neighborCount)(units, enemy, CLUSTER_MAX_ALLIES);
        return 1 - CLUSTER_STEP * Math.min(n, CLUSTER_MAX_ALLIES);
    }
    if (hasClass(attacker, 'tank', 'fighter')) {
        const victim = enemy.targetId !== undefined ? getUnit(enemy.targetId) : undefined;
        if (victim && victim.alive && victim.team === attacker.team && victim.id !== attacker.id) {
            const soft = isSoftBody(victim);
            const lowHp = victim.maxHp > 0 && victim.hp / victim.maxHp < PEEL_LOW_HP_FRAC;
            if (soft || lowHp)
                return PEEL_FACTOR;
        }
    }
    return 1;
}
// ---- Chống dồn mục tiêu (anti-focus, Phiên 254) ----
/** Chia giao tranh thành nhiều cặp đối đầu thay vì cả đội dồn vào vài địch gần nhất: điểm chọn mục tiêu của `pickTarget` nhân thêm (1 + ANTI_FOCUS_STEP * số đồng đội ĐÃ nhắm địch đó, tối đa ANTI_FOCUS_CAP). Điểm càng THẤP càng được nhắm nên địch bị nhiều người nhắm sẽ kém ưu tiên. Thuần hàm, không rng. ENABLE_ANTI_FOCUS = false: tắt (để so A/B). */
exports.ENABLE_ANTI_FOCUS = true;
exports.ANTI_FOCUS_STEP = 0.25;
exports.ANTI_FOCUS_CAP = 4;
function antiFocusFactor(allyTargeting) {
    if (!exports.ENABLE_ANTI_FOCUS || allyTargeting <= 0)
        return 1;
    return 1 + exports.ANTI_FOCUS_STEP * Math.min(allyTargeting, exports.ANTI_FOCUS_CAP);
}
