"use strict";
/** Hằng số dùng chung giữa sim.ts và các chiêu trong skills/. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.METEOR_GAP_RECHECK_SEC = exports.METEOR_GAP_INTERVAL_FLOOR = exports.METEOR_GAP_INTERVAL_MIN_SCALE = exports.METEOR_GAP_EXTRA_MAX = exports.METEOR_GAP_RATIO_MIN_DIFF = exports.METEOR_GAP_RATIO_MIN = exports.METEOR_GAP_BIG_MAX = exports.METEOR_GAP_BIG_MIN = exports.METEOR_GAP_SMALL_MAX = exports.METEOR_SCALE_MIN_GAP = exports.METEOR_GAP_FULL = exports.METEOR_GAP_MIN = exports.METEOR_CROWD_DAMAGE_BONUS = exports.METEOR_CROWD_SIDE_MAX_PROB = exports.METEOR_CROWD_SIDE_BONUS = exports.METEOR_START_SEC = exports.METEOR_DOUBLE_AFTER_SEC = exports.METEOR_STUN_DURATION = exports.METEOR_LEAD_BIAS = exports.METEOR_DAMAGE_FRAC_MAX = exports.METEOR_DAMAGE_FRAC = exports.METEOR_DAMAGE = exports.METEOR_INTERVAL_MIN_SCALE = exports.METEOR_RAMP_SECONDS = exports.METEOR_INTERVAL_VAR = exports.METEOR_INTERVAL_MIN = exports.METEOR_EXPLODE_DURATION = exports.METEOR_WARN_DURATION = exports.METEOR_RADIUS = exports.OBSTACLE_SIZE_MULT = exports.OBSTACLE_MAX = exports.PROTECT_MAX_DURATION = exports.PROTECT_SKILL_COST = exports.PROTECT_BASIC_COST = exports.PROTECT_CHARGES = exports.RANGED_MIN_RANGE = void 0;
/** Ngưỡng attackRange để coi là tướng "đánh xa" (kiting bằng Dash). Lugia 100, Ho-oh 112.5 >= ngưỡng; Charizard 65 suýt soát (vẫn lao tới như cận chiến). */
exports.RANGED_MIN_RANGE = 80;
/** Protect theo số đòn: khiên có 3 điểm; đòn đánh thường trừ 1 (chặn 3 phát), đòn từ chiêu trừ 3 (chặn 1 phát). Hết điểm hoặc quá thời hạn an toàn thì vỡ. */
exports.PROTECT_CHARGES = 3;
exports.PROTECT_BASIC_COST = 1;
exports.PROTECT_SKILL_COST = 3;
exports.PROTECT_MAX_DURATION = 6.0;
/** Số chướng ngại vật tối đa cùng lúc (cả đá tự sinh lẫn đá do Rock Slide). */
exports.OBSTACLE_MAX = 10;
/** Hệ số nhân bán kính MỌI tảng đá (đá tự sinh, đá do thiên thạch, đá do Rock Slide); +30%. Sprite đá tự scale theo o.r nên không cần sửa render. */
exports.OBSTACLE_SIZE_MULT = 1.3;
/**
 * Thiên thạch ngẫu nhiên rơi từ trên trời:
 * Bán kính vùng rơi bé hơn Time Stop của Dio 2 ô (tile = 20px).
 * Bán kính Time Stop của Dio = 104px (30 * 4.8 - 40).
 * Bản đầu: 104 - 2 * 20 = 64px; +1.5 tile (30px) rồi -0.3 tile (6px) => +1.2 tile = 88px.
 */
exports.METEOR_RADIUS = 64 + 1.2 * 20;
exports.METEOR_WARN_DURATION = 1.2; // Thời gian cảnh báo thiên thạch lao xuống (giây); trước là 1.8, rồi 1.3, Phiên 278: 1.2 (rơi nhanh thêm 0.1s)
exports.METEOR_EXPLODE_DURATION = 1.2; // Thời gian hiệu ứng vụ nổ và khói lửa sau khi va chạm (giây)
exports.METEOR_INTERVAL_MIN = 6.0; // Khoảng thời gian tối thiểu giữa các lần thiên thạch rơi (giây)
exports.METEOR_INTERVAL_VAR = 6.0; // Biến động ngẫu nhiên chu kỳ rơi (giây) -> chu kỳ thực 6..12s lúc mới vào trận
exports.METEOR_RAMP_SECONDS = 60; // Sau bấy nhiêu giây kể từ lúc bắt đầu trận thì chu kỳ rơi đạt mức ngắn nhất (giảm tuyến tính)
exports.METEOR_INTERVAL_MIN_SCALE = 0.4; // Hệ số nhân chu kỳ ngắn nhất (0.4 -> 2.4..4.8s), sàn để thiên thạch không dày đặc quá (mỗi viên tồn tại ~2.5s: cảnh báo 1.3 + nổ 1.2)
exports.METEOR_DAMAGE = 200; // TRẦN sát thương mỗi quân (xem METEOR_DAMAGE_FRAC); trước đây là sát thương cố định (190 -> 200)
exports.METEOR_DAMAGE_FRAC = 0.2; // Sàn sát thương = 20% maxHp của quân trúng ở VIÊN ĐẦU TIÊN (tính từ METEOR_START_SEC, tăng dần tới METEOR_DAMAGE_FRAC_MAX sau METEOR_RAMP_SECONDS), tối đa METEOR_DAMAGE (trần CỐ ĐỊNH, không tăng theo thời gian)
exports.METEOR_DAMAGE_FRAC_MAX = 0.4; // Mức TỐI ĐA (% maxHp) sau METEOR_RAMP_SECONDS; quân máu cao hơn METEOR_DAMAGE / 0.4 (500) bị trần 200 chặn nên mất ít hơn 40%
exports.METEOR_LEAD_BIAS = 0.35; // Khi chọn quân làm tâm rơi: quân của đội đang dẫn (tổng máu cao hơn) có trọng số 1.35 so với 1.0 (lệch nhẹ thôi)
exports.METEOR_STUN_DURATION = 0.6; // Thời gian choáng khi trúng đòn va chạm (giây)
exports.METEOR_DOUBLE_AFTER_SEC = 120; // Từ mốc này (giây kể từ lúc bắt đầu trận, 2 phút) mỗi lần thiên thạch rơi là 2 viên CÙNG LÚC (chu kỳ rơi giữ nguyên)
exports.METEOR_START_SEC = 27; // Thiên thạch chỉ BẮT ĐẦU rơi từ giây này (viên đầu tiên sinh đúng mốc này); cũng là gốc thời gian tăng sát thương (meteorDamageFrac)
exports.METEOR_CROWD_SIDE_BONUS = 1.4; // Bonus xác suất TỐI ĐA cho BÊN ĐÔNG HƠN (nhiều quân sống hơn); bonus thực = 1.4 x |n0-n1|/(n0+n1): 10v9 ~ +7 điểm %, 2:1 ~ +47, 10v1 ~ +115 (bị trần METEOR_CROWD_SIDE_MAX_PROB chặn; chỉ áp nhánh nhắm theo quân 90%). Phiên 255: 0.4 -> 0.8 (trước đó 0.07 cố định); Phiên 279: 0.8 -> 1.2; Phiên 283: 1.2 -> 1.4
exports.METEOR_CROWD_SIDE_MAX_PROB = 1; // Trần xác suất bên đông sau khi cộng thêm; Phiên 255: 0.95 -> 1 (bên đông có thể chắc chắn bị chọn ở nhánh nhắm theo quân 80%)
exports.METEOR_CROWD_DAMAGE_BONUS = 0.25; // Dame thiên thạch cộng thêm cho BÊN ĐÔNG HƠN, KHÔNG tính vào trần METEOR_DAMAGE: thêm = maxHp x 0.25 x |n0-n1|/(n0+n1) (10v9 ~ +1.3% maxHp, 2:1 ~ +8.3%, 10v1 ~ +20%, tối đa +25%; Phiên 277: 0.2 -> 0.25); cộng vào sau trần rồi mới qua mitigate. Bên ít quân không bị cộng. Phiên 255
// ---- Phiên 256: thiên thạch chỉ rơi khi hai bên chênh quân đủ lớn; chênh càng nhiều càng dày và càng nhanh ----
exports.METEOR_GAP_MIN = 4; // Chênh quân sống |n0-n1| nhỏ hơn mốc này thì thiên thạch KHÔNG rơi (trừ ngoại lệ 1-3 vs 7-9 bên dưới); từ mốc này trở lên bắt đầu rơi
exports.METEOR_GAP_FULL = 24; // Chênh quân đạt mức này (hoặc hơn) thì thiên thạch dày + nhanh TỐI ĐA (tuyến tính từ METEOR_SCALE_MIN_GAP tới đây)
exports.METEOR_SCALE_MIN_GAP = 5; // Phiên 258: cơ chế SCALE (dame cộng thêm METEOR_CROWD_DAMAGE_BONUS, số viên/đợt METEOR_GAP_EXTRA_MAX, chu kỳ METEOR_GAP_INTERVAL_MIN_SCALE) CHỈ áp khi chênh quân sống |n0-n1| > mốc này (tức >= 6); chênh <= 5 thì thiên thạch rơi ở mức gốc (vẫn qua cổng METEOR_GAP_MIN)
exports.METEOR_GAP_SMALL_MAX = 3; // Ngoại lệ "123 với 789": bên ít quân có 1..3 quân VÀ bên đông có METEOR_GAP_BIG_MIN..METEOR_GAP_BIG_MAX quân thì vẫn cho rơi dù chênh < METEOR_GAP_MIN
exports.METEOR_GAP_BIG_MIN = 7;
exports.METEOR_GAP_BIG_MAX = 9;
exports.METEOR_GAP_RATIO_MIN = 2; // Phiên 282: ngoại lệ "tỉ lệ": bên ít quân >= 1 VÀ bên đông >= bấy nhiêu lần bên ít thì vẫn cho rơi dù chênh < METEOR_GAP_MIN (3v1, 4v2, 5v2, 6v3); thiên thạch nhắm bên đông (METEOR_CROWD_SIDE_BONUS) để bên yếu có cửa lật kèo
exports.METEOR_GAP_RATIO_MIN_DIFF = 2; // Ngoại lệ tỉ lệ cần thêm chênh tuyệt đối >= bấy nhiêu (loại 2v1: chênh 1 quá nhỏ, thiên thạch lại làm bên yếu chịu thiệt)
exports.METEOR_GAP_EXTRA_MAX = 2; // Chênh tối đa: mỗi đợt rơi thêm tối đa bấy nhiêu viên (giảm từ 3 -> 2 để đồng bộ với Di sản Lv1-3)
exports.METEOR_GAP_INTERVAL_MIN_SCALE = 0.3; // Phiên 277: 0.35 -> 0.3. Chênh tối đa: chu kỳ giữa hai đợt nhân hệ số này (nhân tiếp với meteorIntervalScale theo thời gian trận)
exports.METEOR_GAP_INTERVAL_FLOOR = 2.2; // Sàn chu kỳ (giây) sau mọi hệ số (nâng từ 1.2 -> 2.2 khi kết hợp Di sản Lv1-3)
exports.METEOR_GAP_RECHECK_SEC = 2; // Lúc bị cổng chặn: lịch đợt kế luôn dời cách >= bấy nhiêu giây (> 1.5s để `meteorSpreadFactor` không giãn đội vô ích); cổng mở lại thì đợt đầu rơi trong <= bấy nhiêu giây
