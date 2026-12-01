import { clampX, clampY } from './arena';
import { PROTECT_CHARGES, PROTECT_MAX_DURATION } from './constants';
import { spendSkillCost } from './skills/skillTypes';
import type { SkillHost } from './skills/skillTypes';
import { WORLD } from './types';
import type { MeteorEvent, Unit } from './types';

/**
 * Thử né tránh vùng thiên thạch đang rơi bằng kỹ năng di chuyển / phòng thủ khẩn cấp:
 * 1. Dash: Nếu có chiêu dash, đủ mana và hết hồi chiêu -> lướt ngay lập tức ra khỏi tâm thiên thạch.
 * 2. Teleport (Dio): Dịch chuyển ra kẻ địch xa nhất ngoài vùng nguy hiểm hoặc vị trí an toàn.
 * 3. Protect (Charizard, Regigigas): Bật khiên hộ thể chắn sát thương va chạm.
 * Trả về true nếu đã tung kỹ năng né.
 */
export function tryMeteorSkillEvasion(
  host: SkillHost,
  u: Unit,
  nowSec: number,
  meteors: MeteorEvent[]
): boolean {
  if (u.chargingSkill) return false;

  // Tìm thiên thạch đang trong giai đoạn rơi (cảnh báo) mà unit đang nằm trong vùng nguy hiểm
  const dangerMeteor = meteors.find((m) => {
    if (nowSec >= m.landAt || m.landed) return false;
    const d = Math.hypot(u.x - m.x, u.y - m.y);
    return d < m.r + u.size / 2 + 15;
  });

  if (!dangerMeteor) return false;

  const mdx = u.x - dangerMeteor.x;
  const mdy = u.y - dangerMeteor.y;
  const md = Math.hypot(mdx, mdy) || 0.001;
  const dirX = mdx / md;
  const dirY = mdy / md;

  // 1. Ưu tiên hàng đầu: Chiêu Dash
  const dashSk = u.skills?.find((s) => s.id === 'dash');
  if (dashSk && u.mana >= dashSk.manaCost && (u.skillCds?.[dashSk.id] ?? 0) <= 0) {
    let destX = clampX(u.x + dirX * dashSk.range, u.size);
    let destY = clampY(u.y + dirY * dashSk.range, u.size);

    // Nếu lùi vào chân tường bị kẹt (< 18px), né thoát theo phương vuông góc
    if (Math.hypot(destX - u.x, destY - u.y) < 18) {
      const perpX = -dirY;
      const perpY = dirX;
      const sideSign = u.y < WORLD.h / 2 ? 1 : -1;
      const altX = clampX(u.x + perpX * dashSk.range * sideSign, u.size);
      const altY = clampY(u.y + perpY * dashSk.range * sideSign, u.size);
      if (Math.hypot(altX - dangerMeteor.x, altY - dangerMeteor.y) > Math.hypot(destX - dangerMeteor.x, destY - dangerMeteor.y)) {
        destX = altX;
        destY = altY;
      }
    }

    spendSkillCost(u, dashSk);
    host.castEvents.push({
      casterId: u.id,
      skillId: dashSk.id,
      skillName: dashSk.name,
      x1: u.x,
      y1: u.y,
      x2: destX,
      y2: destY,
      radius: 20,
      time: nowSec,
    });
    u.x = destX;
    u.y = destY;
    return true;
  }

  // 2. Dio Teleport: Nếu không thể dash mà có teleport
  const teleSk = u.skills?.find((s) => s.id === 'teleport');
  if (teleSk && u.mana >= teleSk.manaCost && (u.skillCds?.[teleSk.id] ?? 0) <= 0) {
    let bestEnemy: Unit | null = null;
    let bestDist = 0;
    for (const e of host.units) {
      if (!e.alive || e.team === u.team) continue;
      const distFromMeteor = Math.hypot(e.x - dangerMeteor.x, e.y - dangerMeteor.y);
      if (distFromMeteor > dangerMeteor.r + 40 && distFromMeteor > bestDist) {
        bestDist = distFromMeteor;
        bestEnemy = e;
      }
    }

    let safeX: number;
    let safeY: number;
    if (bestEnemy) {
      safeX = clampX(bestEnemy.x + (bestEnemy.team === 0 ? 30 : -30), u.size);
      safeY = clampY(bestEnemy.y, u.size);
      u.targetId = bestEnemy.id;
      u.retargetAt = nowSec + 2.5;
    } else {
      safeX = clampX(dangerMeteor.x + dirX * (dangerMeteor.r + 50), u.size);
      safeY = clampY(dangerMeteor.y + dirY * (dangerMeteor.r + 50), u.size);
    }

    spendSkillCost(u, teleSk);
    host.castEvents.push({
      casterId: u.id,
      skillId: teleSk.id,
      skillName: 'Teleport!',
      x1: u.x,
      y1: u.y,
      x2: safeX,
      y2: safeY,
      radius: 24,
      time: nowSec,
    });
    u.x = safeX;
    u.y = safeY;
    return true;
  }

  // 3. Kỹ năng Protect (Charizard, Regigigas): dựng khiên chắn thiên thạch
  const protSk = u.skills?.find((s) => s.id === 'protect');
  if (protSk && u.mana >= protSk.manaCost && (u.skillCds?.[protSk.id] ?? 0) <= 0) {
    if (!u.protectUntil || nowSec >= u.protectUntil) {
      u.protectUntil = nowSec + PROTECT_MAX_DURATION;
      u.protectCharges = PROTECT_CHARGES;
      spendSkillCost(u, protSk);
      host.castEvents.push({
        casterId: u.id,
        skillId: protSk.id,
        skillName: protSk.name,
        x1: u.x,
        y1: u.y,
        x2: u.x,
        y2: u.y,
        radius: 26,
        time: nowSec,
        chargeDuration: 1.5,
      });
      return true;
    }
  }

  return false;
}

/**
 * Vector né tránh vùng thiên thạch cho tất cả các nhân vật:
 * Nếu unit đang nằm trong vùng cảnh báo hoặc đi sát mép thiên thạch,
 * sinh vector đẩy hướng ra xa tâm thiên thạch để nhân vật chạy thoát thân.
 */
export function getMeteorAvoidanceVector(
  u: Unit,
  meteors: MeteorEvent[],
  nowSec: number
): { vx: number; vy: number; inDanger: boolean } | null {
  for (const m of meteors) {
    if (nowSec >= m.landAt || m.landed) continue;
    const dx = u.x - m.x;
    const dy = u.y - m.y;
    const dist = Math.hypot(dx, dy);
    const dangerRadius = m.r + u.size / 2 + 18;
    if (dist < dangerRadius) {
      const len = dist || 0.001;
      return {
        vx: dx / len,
        vy: dy / len,
        inDanger: true,
      };
    }
  }
  return null;
}
