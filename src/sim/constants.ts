/** Hằng số dùng chung giữa sim.ts và các chiêu trong skills/. */

/** Ngưỡng attackRange để coi là tướng "đánh xa" (kiting bằng Dash). Lugia 100, Ho-oh 112.5 >= ngưỡng; Charizard 65 suýt soát (vẫn lao tới như cận chiến). */
export const RANGED_MIN_RANGE = 80;

/** Protect theo số đòn: khiên có 3 điểm; đòn đánh thường trừ 1 (chặn 3 phát), đòn từ chiêu trừ 3 (chặn 1 phát). Hết điểm hoặc quá thời hạn an toàn thì vỡ. */
export const PROTECT_CHARGES = 3;
export const PROTECT_BASIC_COST = 1;
export const PROTECT_SKILL_COST = 3;
export const PROTECT_MAX_DURATION = 6.0;

/** Số chướng ngại vật tối đa cùng lúc (cả đá tự sinh lẫn đá do Rock Slide). */
export const OBSTACLE_MAX = 10;

/** Hệ số nhân bán kính MỌI tảng đá (đá tự sinh, đá do thiên thạch, đá do Rock Slide); +30%. Sprite đá tự scale theo o.r nên không cần sửa render. */
export const OBSTACLE_SIZE_MULT = 1.3;

/**
 * Thiên thạch ngẫu nhiên rơi từ trên trời:
 * Bán kính vùng rơi bé hơn Time Stop của Dio 2 ô (tile = 20px).
 * Bán kính Time Stop của Dio = 104px (30 * 4.8 - 40).
 * Bản đầu: 104 - 2 * 20 = 64px; +1.5 tile (30px) rồi -0.3 tile (6px) => +1.2 tile = 88px.
 */
export const METEOR_RADIUS = 64 + 1.2 * 20;
export const METEOR_WARN_DURATION = 1.3; // Thời gian cảnh báo thiên thạch lao xuống (giây); trước là 1.8, nay nhanh hơn 0.5s
export const METEOR_EXPLODE_DURATION = 1.2; // Thời gian hiệu ứng vụ nổ và khói lửa sau khi va chạm (giây)
export const METEOR_INTERVAL_MIN = 6.0; // Khoảng thời gian tối thiểu giữa các lần thiên thạch rơi (giây)
export const METEOR_INTERVAL_VAR = 6.0; // Biến động ngẫu nhiên chu kỳ rơi (giây) -> chu kỳ thực 6..12s lúc mới vào trận
export const METEOR_RAMP_SECONDS = 60; // Sau bấy nhiêu giây kể từ lúc bắt đầu trận thì chu kỳ rơi đạt mức ngắn nhất (giảm tuyến tính)
export const METEOR_INTERVAL_MIN_SCALE = 0.4; // Hệ số nhân chu kỳ ngắn nhất (0.4 -> 2.4..4.8s), sàn để thiên thạch không dày đặc quá (mỗi viên tồn tại ~2.5s: cảnh báo 1.3 + nổ 1.2)
export const METEOR_DAMAGE = 200; // TRẦN sát thương mỗi quân (xem METEOR_DAMAGE_FRAC); trước đây là sát thương cố định (190 -> 200)
export const METEOR_DAMAGE_FRAC = 0.2; // Sát thương = 20% maxHp của quân trúng LÚC ĐẦU TRẬN (tăng dần tới METEOR_DAMAGE_FRAC_MAX sau METEOR_RAMP_SECONDS), tối đa METEOR_DAMAGE (trần CỐ ĐỊNH, không tăng theo thời gian)
export const METEOR_DAMAGE_FRAC_MAX = 0.45; // Mức TỐI ĐA (% maxHp) sau METEOR_RAMP_SECONDS; quân máu cao hơn METEOR_DAMAGE / 0.45 (~444) bị trần 200 chặn nên mất ít hơn 45%

export const METEOR_MIN_HP = 50; // Ngưỡng máu: quân máu >= 50 trúng thiên thạch thì máu không tụt dưới 50 (không chết); quân máu < 50 nhận đủ sát thương (đã qua giảm sát thương) và chết nếu hết máu (Protect/Mega vẫn miễn)
export const METEOR_LEAD_BIAS = 0.35; // Khi chọn quân làm tâm rơi: quân của đội đang dẫn (tổng máu cao hơn) có trọng số 1.35 so với 1.0 (lệch nhẹ thôi)
export const METEOR_STUN_DURATION = 0.6; // Thời gian choáng khi trúng đòn va chạm (giây)
export const METEOR_DOUBLE_AFTER_SEC = 120; // Từ mốc này (giây kể từ lúc bắt đầu trận, 2 phút) mỗi lần thiên thạch rơi là 2 viên CÙNG LÚC (chu kỳ rơi giữ nguyên)

