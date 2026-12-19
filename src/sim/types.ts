import type { Stats } from './stats';

export type Team = 0 | 1;
export type Phase = 'placing' | 'fighting' | 'ended';

export interface SkillDef {
  id: string;
  name: string;
  manaCost: number;
  cooldown: number; // thời gian hồi (giây)
  range: number;
  multiplier: number; // hệ số sát thương phép
}

export interface StatusEffect {
  type: 'slow' | 'stun';
  duration: number; // thời gian còn lại (giây)
  value?: number; // mức độ hiệu ứng (vd: 0.4 cho làm chậm 40%)
}

export interface SkillCastEvent {
  casterId: number;
  skillId: string;
  skillName: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  time: number; // thời điểm thi triển (giây)
  radius?: number; // bán kính hiệu ứng diện rộng
  chargeDuration?: number; // thời gian tụ lực trước khi phát nổ/phóng tia (giây)
  /** Vùng rủi ro CÓ CẢNH BÁO (chiêu AoE có thời gian tụ lực, điểm rơi biết trước): chỉ chiêu nào điền mới được AI né (xem entersDangerZone trong tactics.ts). `team` = đội của người tung (chỉ quân đội kia né). Hiệu lực trong [fromSec, untilSec). */
  danger?: { x: number; y: number; r: number; fromSec: number; untilSec: number; team: Team };
  endedAt?: number; // mốc (giây sim) cắt VFX sớm: đặt khi mọi mục tiêu của chiêu đều né (xem cutSkillVfx trong combat.ts)
}

export interface ChargingSkill {
  skillId: string;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  remaining: number; // thời gian tụ lực còn lại (giây)
  duration: number; // tổng thời gian tụ lực (giây)
  multiplier: number;
}

/**
 * Vòm ngưng đọng thời gian (Time Stop / Road Roller) của Dio. CHỈ đóng bǎng kẻ địch (khác `team`) nằm trong bán kính `r`:
 * - `freezeUntil`: mọi kẻ địch trong vòng bị đóng bǎng đến mốc này (giây sim).
 * - `centerId` + `centerUntil` (tùy chọn): riêng kẻ địch trung tâm bị đóng bǎng lâu hơn, đến `centerUntil`.
 * - `until`: vòng tồn tại đến đây (>= freezeUntil và centerUntil); quá hạn sim tự xoá.
 */
export interface TimeStopState {
  casterId: number;
  team: Team;
  x: number;
  y: number;
  r: number;
  until: number;
  freezeUntil: number;
  centerId?: number;
  centerUntil?: number;
}

export interface DeathEvent {
  unitId: number;
  defId: string;
  team: Team;
  x: number;
  y: number;
  size: number;
  color: string;
  time: number; // thời điểm tử trận (giây)
}

export interface Obstacle {
  id: number;
  x: number;
  y: number;
  r: number; // bán kính va chạm (hình tròn)
  bornAt: number; // thời điểm bắt đầu cảnh báo (giây sim)
  solidAt: number; // từ lúc này mới cứng (chặn/đẩy quân); trước đó chỉ là vòng cảnh báo
  expireAt: number; // thời điểm biến mất
  isMeteor?: boolean; // đá lõi thiên thạch rơi ở tâm hố (vẽ riêng cho khớp hố va chạm)
}

export interface MeteorEvent {
  id: number;
  x: number;
  y: number;
  r: number; // bán kính vùng rơi (64px, bé hơn Time Stop của Dio 2 ô)
  bornAt: number; // thời điểm bắt đầu xuất hiện cảnh báo (giây sim)
  landAt: number; // thời điểm thiên thạch va chạm mặt đất (giây sim)
  expireAt: number; // thời điểm vụ nổ kết thúc (giây sim)
  landed?: boolean; // cờ đánh dấu đã chạm đất gây sát thương
}

/** Vai trò chiến đấu (phân loại, chưa ảnh hưởng sim). Mỗi nhân vật 1-2 class, class đầu = chính. */
export type UnitClass = 'fighter' | 'assassin' | 'tank' | 'mage' | 'marksman' | 'support';

export const CLASS_INFO: Record<UnitClass, { vi: string; en: string }> = {
  fighter: { vi: 'Đấu sĩ', en: 'Fighter' },
  assassin: { vi: 'Sát thủ', en: 'Assassin' },
  tank: { vi: 'Tanker', en: 'Tank' },
  mage: { vi: 'Pháp sư', en: 'Mage' },
  marksman: { vi: 'Xạ thủ', en: 'Marksman' },
  support: { vi: 'Hỗ trợ', en: 'Support' },
};

/** Phẩm chất đầu trận: cuồng chiến (đỏ), thần tốc (vàng), bí thuật (tím), kiên cố (xanh). */
export type UnitTrait = 'berserk' | 'swift' | 'arcane' | 'bulwark';

export interface UnitDef {
  id: string;
  name: string;
  color: string;
  classes?: UnitClass[]; // 1-2 class; class đầu là chính
  size: number; // cạnh hình vuông (đơn vị thế giới)
  cost?: number; // giá điểm tuyển quân (ngân sách đội)
  stats: Stats;
  skills?: SkillDef[];
}

export interface Unit {
  id: number;
  defId: string;
  classes?: UnitClass[]; // copy từ UnitDef.classes lúc đặt quân (isAssassin đọc ở đây)
  team: Team;
  x: number;
  y: number;
  spawnX: number; // vị trí ban đầu lúc đặt quân để reset trận giữ nguyên quân
  spawnY: number;
  size: number;
  color: string;
  cost: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  stats: Stats;
  baseStats?: Stats; // chỉ số gốc trước khi tiến hóa hoặc buff để reset trận đấu
  /** Vai trò đầu trận (Ý 3, squadRoles.ts): 'captain' = Đội trưởng nhóm cùng defId (>= 2 quân); đặt ở Sim.start(), gỡ ở restartBattle. */
  squadRole?: 'captain';
  /** Phẩm chất ngẫu nhiên của Cận vệ / quân đi lẻ (squadRoles.ts). */
  trait?: UnitTrait;
  /** Bản chụp chỉ số TRƯỚC khi áp vai trò/phẩm chất, để restartBattle hoàn nguyên (không cộng dồn qua nhiều lần Bắt đầu). */
  roleBase?: { maxHp: number; stats: Stats; baseStats?: Stats };
  cd: number; // thời gian hồi đòn đánh còn lại (giây)
  alive: boolean;
  hurtUntil?: number; // thời điểm kết thúc hiệu ứng chớp sáng trúng đòn (giây)
  smokeUntil?: number; // thời điểm kết thúc hiệu ứng khói xanh khi trúng đòn Aeroblast (giây)
  targetId?: number; // id mục tiêu đang nhắm tới
  chargingSkill?: ChargingSkill; // trạng thái đang tụ lực kỹ năng (đứng yên gồng chiêu)
  skills?: SkillDef[];
  skillCds?: Record<string, number>;
  effects?: StatusEffect[];
  isMega?: boolean; // đã chuyển sang dạng Mega Charizard X khi máu <= 50%
  megaTransformingUntil?: number; // thời điểm kết thúc quá trình gồng tiến hóa Mega (giây)
  megaTransformStart?: number; // thời điểm bắt đầu gồng tiến hóa Mega (giây)
  protectCharges?: number; // điểm khiên Protect còn lại (đòn thường trừ 1, chiêu trừ 3); hết = vỡ khiên
  protectUntil?: number; // thời điểm kết thúc hiệu ứng bất tử Protect (giây)
  dragonDanceUntil?: number; // thời điểm kết thúc buff Long Vũ Dragon Dance (giây)
  sacredSwordUntil?: number; // thời điểm kết thúc cường hóa Sacred Sword (giây, Keldeo)
  justiceHeartStacks?: number; // số tầng Justice Heart của Keldeo (0..5)
  justiceHeartRemaining?: number; // thời gian còn lại (giây) trước khi hết tầng Justice Heart (tính từ lần bị đánh gần nhất)
  clawUntil?: number; // thời điểm kết thúc động tác vung vuốt cào Dragon Claw (giây)
  retargetAt?: number; // thời điểm (giây sim) được phép chọn lại mục tiêu; trước đó giữ mục tiêu hiện tại
  rebirthUsed?: boolean; // passive Tái Sinh (Ho-oh) đã dùng trong trận này chưa
  slowStartPhase?: 0 | 1 | 2; // passive Slow Start (Regigigas): 0 chưa áp, 1 đang bị giảm, 2 đã chuyển sang buff
  orbitDir?: 1 | -1; // chiều quay Orbit hiện tại (lưu để đảo chiều có trạng thái, tránh dao động ở ranh giới vùng đệm mép)
  mudaBarrageUntil?: number; // thời điểm kết thúc liên hoàn đấm Muda Muda (giây)
  mudaNextHit?: number; // thời điểm gây sát thương đấm kế tiếp (mỗi 0.08s)
  rrNextPunch?: number; // nhịp đấm tiếp theo trong chiêu Road Roller
  rrInitialHit?: boolean; // cờ đánh dấu xe lu đã đè trúng đòn đầu tiên
  isTimeFrozen?: boolean; // đang bị đóng băng trong vòm Time Stop của Dio
  timeFrozenUntil?: number; // mốc (giây sim) hết đóng băng, đặt MỘT LẦN lúc Dio tung chiêu; không bị ngắt giữa chừng
  dodgeFxAt?: number; // lần gần nhất phát chữ "Né!" (giây sim), để không spam chữ khi bị đánh dồn (Muda)
  retreatUntil?: number; // đang rút lui hồi phục đến mốc này (giây sim); undefined = không rút (chiến thuật #6, xem tactics.ts)
  retreatStartAt?: number; // mốc (giây sim) bắt đầu lần rút hiện tại; dùng để giới hạn tổng thời gian rút khi bị đuổi (RETREAT_CHASE_MAX_SEC)
  retreatReadyAt?: number; // trước mốc này không được vào rút lui lại (khóa chống lặp rút-đánh)
  retreatRestUntil?: number; // đã nép xong và đang đứng NGHỈ hồi phục đến mốc này (giây sim); undefined = chưa nghỉ
  kyuremDrRemaining?: number; // thời gian còn lại (giây) của hiệu ứng giảm 20% sát thương nhận vào từ đòn đánh thường AoE của Black Kyurem
  safeguardRemaining?: number; // thời gian còn lại (giây) của khiên Safeguard giảm khống chế từ Cresselia
  safeguardCharge?: number; // độ bền khiên Safeguard 1..0 (mỗi đòn bị giảm trừ một mức, về 0 thì vỡ); undefined = chưa bị đánh (coi như 1)
  auraSlow?: number; // hệ số làm chậm tốc đánh & tốc chạy từ aura địch (vd Black Kyurem, 0..1)
  bushId?: number; // id cụm bụi cỏ đang đứng trong (undefined = ngoài bụi), cập nhật O(1) đầu mỗi tick
  revealUntil?: number; // mốc (giây sim) hết bị lộ sau khi đánh thường hoặc tung chiêu từ trong bụi
  statHp?: number; // mốc máu (>= 0) ở lần flush thống kê trước (battleStats.ts); chỉ để đối chiếu, không ảnh hưởng sim
  damageDealt?: number; // thống kê trận: tổng sát thương đã gây cho địch (không tính overkill)
  damageTaken?: number; // thống kê trận: tổng máu đã mất (kể cả thiên thạch/va đá)
  healingDone?: number; // thống kê trận: tổng máu đã hồi cho mình và đồng đội (hồi thực, không tính phần vượt maxHp)
  kills?: number; // thống kê trận: số địch đã hạ gục (máu về 0 trong lượt của quân này; battleStats.ts `flushStats`); thiên thạch/va đá không ai được tính
  assists?: number; // thống kê trận: số lần góp công vào kill (gây sát thương cho nạn nhân trong ASSIST_WINDOW_SEC trước khi nó chết bởi đồng đội, mình không phải người kết liễu; battleStats.ts `flushStats`)
  hitBy?: Map<Unit, number>; // thống kê trận (trên NẠN NHÂN): kẻ địch đã gây sát thương -> mốc giây sim lần gần nhất; chỉ để tính assists, xóa khi nạn nhân chết/restartBattle
  paceDmg?: number; // B28 Bước 3: hệ số sát thương gây ra theo nhịp trận (pacing.ts), Sim.step đặt mỗi tick; boostOutgoing đọc. undefined = 1
  battleLevel?: 1 | 2 | 3; // Cấp trong trận (battleLevel.ts): 1 mặc định, tối đa 3 (từ Chiến công hoặc Di sản đồng đội)
  avengerLevels?: number; // Số tầng Di sản nhận được khi đồng đội cùng defId chết (0..2)
  veteranUsed?: boolean; // Đã từng lên cấp bằng Chiến công (tối đa +1 cấp từ đường này)
  bounty?: boolean; // Mang ấn Truy nã (lên cấp bằng Chiến công): khi chết hồi máu + mana cho kẻ kết liễu & đồng đội gần
  avengerSpeedUntil?: number; // Mốc (giây sim) hết buff +15% tốc chạy khi Đội trưởng cùng defId tử trận
  ambushBushId?: number; // B21: id cụm bụi được ghim khi đội đang ở kế hoạch 'ambush' (cache, không tính lại mỗi tick)
}

// Sân nằm ngang: team 0 (xanh) bên trái, team 1 (đỏ) bên phải, dải đường giữa là vùng cấm đặt quân.
// `h` = chiều cao THẾ GIỚI (sim); `viewH` = chiều cao khung nhìn (đơn vị thế giới) luôn vừa khít chiều cao màn hình -> scale = cao màn hình / viewH (cỡ sprite giữ như cũ). h > viewH thì App cuộn dọc bằng camera camY.
export const WORLD = {
  w: 1600,
  h: 720, // chữ nhật 1600x720 (~2.2:1 như màn điện thoại landscape) để zoom ra tối đa fit khít màn hình (Phiên 242, trước là 1600 vuông); mapgen.ts có hằng H RIÊNG phải đổi cùng
  viewH: 360,
  wallX: 800, // tâm dải giữa
  wallW: 56, // bề rộng dải giữa
};

/**
 * Tính toạ độ điểm xuất phát đòn đánh / kỹ năng (miệng Lugia hoặc tâm vũ khí)
 */
export function getUnitMouthPos(u: Unit, targetX?: number, targetY?: number): { x: number; y: number } {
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
      const octMap: Record<number, number> = {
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
