import type { Team, Unit } from './types';

/**
 * Thống kê cuối trận (Post-battle Stats): sát thương gây ra / sát thương nhận / máu hồi của từng quân.
 * Thuần dữ liệu, không rng, không đọc/ghi gì ngoài 4 trường thống kê trên Unit -> KHÔNG ảnh hưởng kết quả trận, replay vẫn tất định.
 *
 * Cơ chế "đối chiếu máu theo lượt" (không sửa từng chiêu): đầu tick mỗi quân lưu mốc `statHp`; `Sim.step` gọi `flushStats`
 * ở ranh giới giữa các lượt hành động. Máu GIẢM của quân khác đội trong lượt của `actor` = sát thương `actor` gây ra;
 * máu TĂNG = máu `actor` hồi (cho mình hoặc đồng đội). Không có `actor` (thiên thạch, va đá...) thì chỉ ghi `damageTaken`.
 * Chiêu mới gây sát thương/hồi máu tự được tính miễn là đổi `hp` trong lượt của người tung.
 */

/** Hồi máu thụ động xảy ra ngoài lượt của ai (Lunar Aura của Cresselia): `auraHealer(người được hồi)` trả về người được ghi công, undefined = không ai. */
export type AuraHealerLookup = (healed: Unit) => Unit | undefined;

/**
 * Dồn mọi thay đổi máu kể từ lần flush trước vào bộ đếm, ghi công cho `actor`, rồi đặt lại mốc `statHp`.
 * Sát thương được chặn ở phần máu còn lại (không tính overkill). Đồng đội/chính mình trừ máu (hồi sinh, phản đòn) chỉ tính `damageTaken`, không tính `damageDealt`.
 * Chi phí O(số quân) mỗi lần gọi.
 */
export function flushStats(units: Unit[], actor: Unit | null, auraHealer?: AuraHealerLookup) {
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const prev = u.statHp;
    if (prev === undefined) continue;
    const cur = u.hp > 0 ? u.hp : 0;
    if (cur === prev) continue;
    u.statHp = cur;
    if (cur < prev) {
      const lost = prev - cur;
      u.damageTaken = (u.damageTaken ?? 0) + lost;
      if (actor && actor.team !== u.team) actor.damageDealt = (actor.damageDealt ?? 0) + lost;
    } else {
      const healer = actor ?? auraHealer?.(u);
      if (healer) healer.healingDone = (healer.healingDone ?? 0) + (cur - prev);
    }
  }
}

export interface StatRow {
  unit: Unit;
  dealt: number;
  taken: number;
  healed: number;
  /** Phần trăm (0..1) so với tổng của CẢ ĐỘI quân đó; 0 khi tổng đội = 0. */
  dealtShare: number;
  takenShare: number;
  healedShare: number;
  /** Điểm đóng góp thang 0..`SCORE_MAX` (20), xem `SCORE_*`. */
  score: number;
}

export interface TeamStats {
  team: Team;
  rows: StatRow[];
  /** Quân điểm cao nhất đội (rows[0]); undefined khi đội không có số liệu nào (điểm 0). */
  mvp?: StatRow;
  totalDealt: number;
  totalTaken: number;
  totalHealed: number;
}

/**
 * Công thức điểm (thuần hàm, chỉ đọc số liệu, không ảnh hưởng sim), TỐI ĐA `SCORE_MAX` = 20: với mỗi thành phần (gây sát thương /
 * chịu sát thương / hồi máu) tính mức so với TRUNG BÌNH đội `ratio = phần trăm x số quân` (1 = bằng trung bình), đổi thành điểm thành phần
 * `min(1, ratio / min(SCORE_FULL_RATIO, số quân)) ^ SCORE_CURVE` (phải gấp 2.5 lần trung bình mới đầy; mũ 2 làm quân làng nhàng bị
 * trừ nặng). Điểm = trung bình có trọng số (bỏ thành phần tổng đội = 0) x (SCORE_MAX - SCORE_ALIVE_BONUS) + thưởng sống sót (1.5); đứng hứng đòn không đánh thì tối đa ~3 điểm (SCORE_W_TAKEN thấp).
 * Chỉnh cân bằng = sửa các hằng số dưới.
 */
const SCORE_MAX = 20;
const SCORE_W_DEALT = 0.6; // sát thương gây ra là thước đo chính
const SCORE_W_TAKEN = 0.15; // chịu đòn thay đồng đội (tank) cũng là đóng góp
const SCORE_W_HEALED = 0.15;
const SCORE_ALIVE_BONUS = 1.5; // quân chết tối đa 18.5, chỉ quân sống mới chạm SCORE_MAX = 20
const SCORE_FULL_RATIO = 2.5; // gấp bao nhiêu lần mức trung bình đội thì thành phần đạt tối đa
const SCORE_CURVE = 2; // >1: đường cong lồi, càng gần mức trung bình càng ít điểm

/** Gom số liệu của một đội từ danh sách quân đã đặt (kể cả quân đã chết); sắp xếp theo ĐIỂM giảm dần (rows[0] = MVP). */
export function summarizeTeam(roster: readonly Unit[], team: Team): TeamStats {
  const members = roster.filter((u) => u.team === team);
  let totalDealt = 0;
  let totalTaken = 0;
  let totalHealed = 0;
  for (const u of members) {
    totalDealt += u.damageDealt ?? 0;
    totalTaken += u.damageTaken ?? 0;
    totalHealed += u.healingDone ?? 0;
  }
  const share = (v: number, total: number) => (total > 0 ? v / total : 0);
  const n = members.length;
  const fullRatio = Math.min(SCORE_FULL_RATIO, n); // đội 1-2 quân: không đòi gấp 2.5 lần vì phần trăm tối đa là 100%
  const perf = (sh: number) => Math.pow(Math.min(1, (sh * n) / fullRatio), SCORE_CURVE);
  const wSum = (totalDealt > 0 ? SCORE_W_DEALT : 0) + (totalTaken > 0 ? SCORE_W_TAKEN : 0) + (totalHealed > 0 ? SCORE_W_HEALED : 0);
  const rows: StatRow[] = members.map((unit) => {
    const dealt = unit.damageDealt ?? 0;
    const taken = unit.damageTaken ?? 0;
    const healed = unit.healingDone ?? 0;
    const dealtShare = share(dealt, totalDealt);
    const takenShare = share(taken, totalTaken);
    const healedShare = share(healed, totalHealed);
    const base =
      wSum > 0
        ? ((SCORE_W_DEALT * perf(dealtShare) + SCORE_W_TAKEN * perf(takenShare) + SCORE_W_HEALED * perf(healedShare)) / wSum) * (SCORE_MAX - SCORE_ALIVE_BONUS)
        : 0;
    const score = Math.round(Math.min(SCORE_MAX, base + (unit.alive ? SCORE_ALIVE_BONUS : 0)) * 10) / 10;
    return { unit, dealt, taken, healed, dealtShare, takenShare, healedShare, score };
  });
  rows.sort((a, b) => b.score - a.score || b.dealt - a.dealt || b.healed - a.healed || a.unit.id - b.unit.id);
  const mvp = rows.length > 0 && wSum > 0 ? rows[0] : undefined;
  return { team, rows, mvp, totalDealt, totalTaken, totalHealed };
}
