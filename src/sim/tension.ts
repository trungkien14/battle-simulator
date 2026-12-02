import type { Sim } from './sim';

/**
 * Trình diễn "căng thẳng" khi trận sắp kết thúc. CHỈ là lớp trình diễn:
 * đọc sim (không ghi), không dùng rng, không đổi số tick -> kết quả trận y hệt.
 * App vòng lặp gọi `updateTension` mỗi khung; BattleCanvas/sound chỉ đọc `tension`.
 * Quay chậm (slow-mo) ĐÃ BỎ: trận luôn chạy tốc độ thường; còn lại nhạc dồn, camera bám cặp cuối, thanh máu nhấp nháy.
 */
export const TENSION_MAX_ALIVE = 3; // tổng quân còn sống <= 3 (và cả 2 đội còn người) = "cặp cuối"
export const LOW_HP_FRAC = 0.3; // thanh máu nhấp nháy khi <= 30%

export interface TensionState {
  active: boolean; // đang ở cặp cuối
  level: number; // 0..1, đã làm mượt (dùng cho nhạc)
  focus: { x: number; y: number } | null; // điểm camera bám (tâm các quân còn sống)
}

export const tension: TensionState = { active: false, level: 0, focus: null };

export function resetTension() {
  tension.active = false;
  tension.level = 0;
  tension.focus = null;
}

/** dtReal = giây thật của khung. */
export function updateTension(sim: Sim, dtReal: number) {
  let alive = 0;
  let a0 = 0;
  let a1 = 0;
  let sx = 0;
  let sy = 0;
  let minFrac = 1;
  if (sim.phase === 'fighting') {
    for (const u of sim.units) {
      if (!u.alive) continue;
      alive++;
      if (u.team === 0) a0++;
      else a1++;
      sx += u.x;
      sy += u.y;
      minFrac = Math.min(minFrac, Math.max(0, u.hp / u.maxHp));
    }
  }
  const active = sim.phase === 'fighting' && a0 >= 1 && a1 >= 1 && alive <= TENSION_MAX_ALIVE;

  // Độ căng thô: 0.5 khi mới vào cặp cuối, tăng tới 1 khi ai đó gần hết máu
  const rawLevel = active ? 0.5 + 0.5 * (1 - minFrac) : 0;

  // Làm mượt (EMA theo thời gian thật) để nhạc dồn vào/ra không giật
  const k = Math.min(1, dtReal * 4);
  tension.level += (rawLevel - tension.level) * k;
  tension.active = active;
  tension.focus = active ? { x: sx / alive, y: sy / alive } : null;
}
