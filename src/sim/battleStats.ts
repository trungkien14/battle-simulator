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
}

export interface TeamStats {
  team: Team;
  rows: StatRow[];
  totalDealt: number;
  totalTaken: number;
  totalHealed: number;
}

/** Gom số liệu của một đội từ danh sách quân đã đặt (kể cả quân đã chết); sắp xếp theo sát thương gây ra giảm dần, rồi theo máu hồi. */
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
  const rows: StatRow[] = members.map((unit) => {
    const dealt = unit.damageDealt ?? 0;
    const taken = unit.damageTaken ?? 0;
    const healed = unit.healingDone ?? 0;
    return { unit, dealt, taken, healed, dealtShare: share(dealt, totalDealt), takenShare: share(taken, totalTaken), healedShare: share(healed, totalHealed) };
  });
  rows.sort((a, b) => b.dealt - a.dealt || b.healed - a.healed || a.unit.id - b.unit.id);
  return { team, rows, totalDealt, totalTaken, totalHealed };
}
