import type { Team, Unit, UnitClass } from './types';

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

/** Cửa sổ ghi công hỗ trợ (giây sim): gây sát thương cho nạn nhân trong khoảng này trước khi nó chết bởi đồng đội thì được +1 assist. */
export const ASSIST_WINDOW_SEC = 8;

/**
 * Ghi assist khi `victim` vừa chết bởi `killer`: mọi kẻ địch của nạn nhân đã gây sát thương trong ASSIST_WINDOW_SEC (trừ chính `killer`) được +1,
 * mỗi người đúng 1 lần/kill (bảng `hitBy` chỉ giữ mốc gần nhất của từng người). Xong thì xóa `hitBy` của nạn nhân.
 */
function creditAssists(victim: Unit, killer: Unit, nowSec: number) {
  const hitBy = victim.hitBy;
  if (!hitBy) return;
  for (const [attacker, hitAt] of hitBy) {
    if (attacker !== killer && nowSec - hitAt <= ASSIST_WINDOW_SEC) attacker.assists = (attacker.assists ?? 0) + 1;
  }
  victim.hitBy = undefined;
}

/**
 * Dồn mọi thay đổi máu kể từ lần flush trước vào bộ đếm, ghi công cho `actor`, rồi đặt lại mốc `statHp`.
 * Sát thương được chặn ở phần máu còn lại (không tính overkill). Đồng đội/chính mình trừ máu (hồi sinh, phản đòn) chỉ tính `damageTaken`, không tính `damageDealt`.
 * Sát thương lên địch còn sống được nhớ trong `hitBy` của nạn nhân; khi nạn nhân chết bởi một đồng đội của người đánh thì người đánh được +1 assist (xem `creditAssists`).
 * Chi phí O(số quân) mỗi lần gọi.
 * `nowSec` (giây sim) BẮT BUỘC truyền khi có `actor` (dùng cho cửa sổ assist); lượt không có actor thì bỏ qua.
 */
export function flushStats(units: Unit[], actor: Unit | null, auraHealer?: AuraHealerLookup, nowSec = 0) {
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
      if (actor && actor.team !== u.team) {
        actor.damageDealt = (actor.damageDealt ?? 0) + lost;
        if (cur === 0) {
          actor.kills = (actor.kills ?? 0) + 1; // máu về 0 trong lượt của actor = actor hạ gục (prev > 0 nên không đếm lại quân đã chết)
          creditAssists(u, actor, nowSec);
        } else {
          (u.hitBy ??= new Map()).set(actor, nowSec); // nhớ kẻ vừa đánh để ghi assist nếu đồng đội của nó kết liễu sau đó
        }
      }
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
  kills: number;
  assists: number;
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
  totalKills: number;
  totalAssists: number;
}

/**
 * Công thức điểm (thuần hàm, chỉ đọc số liệu, không ảnh hưởng sim), TỐI ĐA `SCORE_MAX` = 20: với mỗi thành phần (gây sát thương /
 * chịu sát thương / hồi máu) tính mức so với TRUNG BÌNH đội `ratio = phần trăm x số quân` (1 = bằng trung bình), đổi thành điểm thành phần
 * `min(1, ratio / min(SCORE_FULL_RATIO, số quân)) ^ SCORE_CURVE` (phải gấp 2.5 lần trung bình mới đầy; mũ 2 làm quân làng nhàng bị
 * trừ nặng). Điểm = trung bình có trọng số THEO CLASS của quân (`SCORE_WEIGHTS_BY_CLASS`, class chính 2/3 + class phụ 1/3 qua `SCORE_SECONDARY_CLASS_MULT`; bỏ thành phần tổng đội = 0) x (SCORE_MAX - SCORE_ALIVE_BONUS) + thưởng sống sót (1.5). Xạ thủ/Sát thủ/Pháp sư nặng về gây sát thương, Tanker nặng về chịu đòn, Hỗ trợ nặng về hồi máu; quân không có class dùng `SCORE_WEIGHTS_DEFAULT`.
 * Chỉnh cân bằng = sửa các hằng số dưới.
 */
const SCORE_MAX = 20;
interface ScoreWeights {
  dealt: number;
  taken: number;
  healed: number;
}
/** Trọng số mặc định (quân không khai báo class): sát thương gây ra là thước đo chính. */
const SCORE_WEIGHTS_DEFAULT: ScoreWeights = { dealt: 0.6, taken: 0.15, healed: 0.15 };
/** Trọng số theo class CHÍNH (class đầu trong `Unit.classes`). Chỉ là tỉ lệ tương đối (được chia cho tổng các thành phần có số liệu). Đổi cân bằng = sửa bảng này. */
const SCORE_WEIGHTS_BY_CLASS: Record<UnitClass, ScoreWeights> = {
  marksman: { dealt: 0.8, taken: 0.1, healed: 0.1 },
  assassin: { dealt: 0.75, taken: 0.15, healed: 0.1 },
  mage: { dealt: 0.7, taken: 0.1, healed: 0.2 },
  fighter: { dealt: 0.55, taken: 0.35, healed: 0.1 },
  tank: { dealt: 0.25, taken: 0.65, healed: 0.1 },
  support: { dealt: 0.15, taken: 0.2, healed: 0.65 },
};
/** Sức nặng class phụ so với class chính (cùng quy ước classBuffs.ts: chính 100%, phụ 50%) -> trộn 2/3 chính + 1/3 phụ. */
const SCORE_SECONDARY_CLASS_MULT = 0.5;
const scoreWeightsOf = (u: Unit): ScoreWeights => {
  const primary = u.classes?.[0];
  if (!primary) return SCORE_WEIGHTS_DEFAULT;
  const a = SCORE_WEIGHTS_BY_CLASS[primary];
  const second = u.classes?.[1];
  if (!second) return a;
  const b = SCORE_WEIGHTS_BY_CLASS[second];
  const kb = SCORE_SECONDARY_CLASS_MULT / (1 + SCORE_SECONDARY_CLASS_MULT); // phần của class phụ trong hỗn hợp
  const ka = 1 - kb;
  return { dealt: a.dealt * ka + b.dealt * kb, taken: a.taken * ka + b.taken * kb, healed: a.healed * ka + b.healed * kb };
};
const SCORE_ALIVE_BONUS = 1.5; // quân chết tối đa 18.5, chỉ quân sống mới chạm SCORE_MAX = 20
const SCORE_FULL_RATIO = 2.5; // gấp bao nhiêu lần mức trung bình đội thì thành phần đạt tối đa
const SCORE_CURVE = 2; // >1: đường cong lồi, càng gần mức trung bình càng ít điểm

/** Gom số liệu của một đội từ danh sách quân đã đặt (kể cả quân đã chết); sắp xếp theo ĐIỂM giảm dần (rows[0] = MVP). */
export function summarizeTeam(roster: readonly Unit[], team: Team): TeamStats {
  const members = roster.filter((u) => u.team === team);
  let totalDealt = 0;
  let totalTaken = 0;
  let totalHealed = 0;
  let totalKills = 0;
  let totalAssists = 0;
  for (const u of members) {
    totalDealt += u.damageDealt ?? 0;
    totalTaken += u.damageTaken ?? 0;
    totalHealed += u.healingDone ?? 0;
    totalKills += u.kills ?? 0;
    totalAssists += u.assists ?? 0;
  }
  const share = (v: number, total: number) => (total > 0 ? v / total : 0);
  const n = members.length;
  const fullRatio = Math.min(SCORE_FULL_RATIO, n); // đội 1-2 quân: không đòi gấp 2.5 lần vì phần trăm tối đa là 100%
  const perf = (sh: number) => Math.pow(Math.min(1, (sh * n) / fullRatio), SCORE_CURVE);
  const hasData = totalDealt > 0 || totalTaken > 0 || totalHealed > 0;
  const rows: StatRow[] = members.map((unit) => {
    const dealt = unit.damageDealt ?? 0;
    const taken = unit.damageTaken ?? 0;
    const healed = unit.healingDone ?? 0;
    const dealtShare = share(dealt, totalDealt);
    const takenShare = share(taken, totalTaken);
    const healedShare = share(healed, totalHealed);
    const w = scoreWeightsOf(unit);
    const wSum = (totalDealt > 0 ? w.dealt : 0) + (totalTaken > 0 ? w.taken : 0) + (totalHealed > 0 ? w.healed : 0);
    const base =
      wSum > 0
        ? ((w.dealt * perf(dealtShare) + w.taken * perf(takenShare) + w.healed * perf(healedShare)) / wSum) * (SCORE_MAX - SCORE_ALIVE_BONUS)
        : 0;
    const score = Math.round(Math.min(SCORE_MAX, base + (unit.alive ? SCORE_ALIVE_BONUS : 0)) * 10) / 10;
    return { unit, dealt, taken, healed, kills: unit.kills ?? 0, assists: unit.assists ?? 0, dealtShare, takenShare, healedShare, score };
  });
  rows.sort((a, b) => b.score - a.score || b.dealt - a.dealt || b.healed - a.healed || a.unit.id - b.unit.id);
  const mvp = rows.length > 0 && hasData ? rows[0] : undefined;
  return { team, rows, mvp, totalDealt, totalTaken, totalHealed, totalKills, totalAssists };
}
