/**
 * Nhịp trận 3 hồi (B28 Bước 3, chống snowball/hòa kéo dài). THUẦN HÀM của `nowSec` (giây sim): không rng, không trạng thái,
 * nên replay vẫn tất định và đổi chuỗi seed = KHÔNG. Chỉ Sim.step đọc; không import class Sim.
 *  - Hồi 1 (< PACE_PHASE2_START): bình thường.
 *  - Hồi 2 (PACE_PHASE2_START..PACE_PHASE3_START): +20% tốc đánh và tốc chạy; +25% tốc hồi mana và hồi chiêu (toàn sân, cả hai đội).
 *  - Hồi 3 (>= PACE_PHASE3_START): bỏ buff hồi 2; sát thương gây ra +2%/giây kể từ mốc hồi 3, trần +80% (áp qua `boostOutgoing`, xem `Unit.paceDmg`).
 * Muốn giữ buff hồi 2 sang hồi 3: đặt PACE_PHASE2_END_SEC = Infinity. Chỉnh cân bằng = sửa hằng số bên dưới. ENABLE_BATTLE_PACING = false: tắt hẳn.
 */
export const ENABLE_BATTLE_PACING = true;
export const PACE_PHASE2_START = 30; // đồng bộ với METEOR_START_SEC (30s)
export const PACE_PHASE3_START = 55;
/** Buff hồi 2 hết ở mốc này (mặc định = đầu hồi 3). */
export const PACE_PHASE2_END_SEC = PACE_PHASE3_START;
export const PACE_P2_SPEED_BONUS = 0.2;
export const PACE_P2_REGEN_BONUS = 0; // Tắt tăng hồi mana/chiêu toàn sân ở Hồi 2 để tránh bên đông quân xả hồi máu/khiên hồi đầy máu
export const PACE_P3_DAMAGE_PER_SEC = 0.02;
export const PACE_P3_DAMAGE_MAX_BONUS = 0.8;

/** Bù yếu thế (Underdog): kích hoạt khi tổng máu đội mình thấp hơn đối phương >= MIN_DEFICIT, tăng tuyến tính tới trần ở MAX_DEFICIT. */
export const ENABLE_UNDERDOG_PACE = true;
export const UNDERDOG_MIN_DEFICIT = 0.2;
export const UNDERDOG_MAX_DEFICIT = 0.55;
export const UNDERDOG_MAX_SPEED_BONUS = 0.18;
export const UNDERDOG_MAX_REGEN_BONUS = 0.2;
export const UNDERDOG_MAX_DMG_BONUS = 0.15;

export interface UnderdogState {
  speed: number;
  regen: number;
  damage: number;
}

const NO_UNDERDOG: UnderdogState = { speed: 1, regen: 1, damage: 1 };

/** Hệ số bù cho đội đang thua thiệt tổng máu; thuần hàm, không rng. */
export function underdogBonus(myTotalHp: number, enemyTotalHp: number): UnderdogState {
  if (!ENABLE_UNDERDOG_PACE || myTotalHp <= 0 || enemyTotalHp <= 0) return NO_UNDERDOG;
  const deficit = 1 - myTotalHp / enemyTotalHp;
  if (deficit < UNDERDOG_MIN_DEFICIT) return NO_UNDERDOG;
  const t = Math.min(1, (deficit - UNDERDOG_MIN_DEFICIT) / (UNDERDOG_MAX_DEFICIT - UNDERDOG_MIN_DEFICIT));
  return {
    speed: 1 + t * UNDERDOG_MAX_SPEED_BONUS,
    regen: 1 + t * UNDERDOG_MAX_REGEN_BONUS,
    damage: 1 + t * UNDERDOG_MAX_DMG_BONUS,
  };
}

export interface PaceState {
  /** 1 | 2 | 3: hồi hiện tại (cho nhãn UI sau này). */
  phase: 1 | 2 | 3;
  /** Hệ số tốc đánh (hồi đòn đánh thường) và tốc chạy. */
  speed: number;
  /** Hệ số tốc hồi mana và hồi chiêu. */
  regen: number;
  /** Hệ số sát thương gây ra (qua `boostOutgoing`). */
  damage: number;
}

/** Hằng dùng chung (không cấp phát mỗi tick); người gọi KHÔNG được sửa. */
const NEUTRAL: PaceState = { phase: 1, speed: 1, regen: 1, damage: 1 };
const PHASE2: PaceState = { phase: 2, speed: 1 + PACE_P2_SPEED_BONUS, regen: 1 + PACE_P2_REGEN_BONUS, damage: 1 };

export function paceAt(nowSec: number): PaceState {
  if (!ENABLE_BATTLE_PACING || nowSec < PACE_PHASE2_START) return NEUTRAL;
  const buffed = nowSec < PACE_PHASE2_END_SEC;
  if (nowSec < PACE_PHASE3_START) return PHASE2;
  const damage = 1 + Math.min(PACE_P3_DAMAGE_MAX_BONUS, (nowSec - PACE_PHASE3_START) * PACE_P3_DAMAGE_PER_SEC);
  if (buffed) return { phase: 3, speed: PHASE2.speed, regen: PHASE2.regen, damage }; // chỉ tới khi PACE_PHASE2_END_SEC > PACE_PHASE3_START
  return { phase: 3, speed: 1, regen: 1, damage };
}
