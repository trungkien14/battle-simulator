import React from 'react';
import { Circle, Group, Image, Line, Oval, Rect, Skia, SkImage, vec } from '@shopify/react-native-skia';
import type { CastVfxContext } from './vfxTypes';
import { DIO_ROAD_ROLLER_JOJO_BASE64 } from '../spriteData/dioSheets';

/**
 * Cache hình ảnh xe lu chuẩn JoJo Anime 100% được giải mã từ Base64 một lần duy nhất
 */
let _cachedJojoImage: SkImage | null | undefined;
function getJojoRollerImage(): SkImage | null {
  if (_cachedJojoImage !== undefined) return _cachedJojoImage;
  try {
    const data = Skia.Data.fromBase64(DIO_ROAD_ROLLER_JOJO_BASE64);
    _cachedJojoImage = Skia.Image.MakeImageFromEncoded(data);
  } catch {
    _cachedJojoImage = null;
  }
  return _cachedJojoImage;
}

/**
 * Hiệu ứng tia lửa đấm va chạm bão tố
 */
function renderPunchImpact(cx: number, cy: number, seed: number): React.ReactElement {
  const angle = (seed * 1.37) % (Math.PI * 2);
  const dist = 7 + (seed % 6) * 5;
  const px = cx + Math.cos(angle) * dist;
  const py = cy + Math.sin(angle) * (dist * 0.6);
  return (
    <Group>
      <Line p1={vec(px - 12, py)} p2={vec(px + 12, py)} color="#ffffff" strokeWidth={3} />
      <Line p1={vec(px, py - 12)} p2={vec(px, py + 12)} color="#ffffff" strokeWidth={3} />
      <Line p1={vec(px - 8, py - 8)} p2={vec(px + 8, py + 8)} color="#facc15" strokeWidth={2.4} />
      <Line p1={vec(px + 8, py - 8)} p2={vec(px - 8, py + 8)} color="#facc15" strokeWidth={2.4} />
      <Circle cx={px} cy={py} r={4.5} color="#fef08a" />
    </Group>
  );
}

/**
 * Vẽ nhân vật Dio đứng trên nóc xe lu JoJo tung bão đấm Stand The World:
 * - Áo khoác vàng đặc trưng, xẻ ngực đen
 * - Thắt lưng trái tim xanh lá
 * - Tóc vàng nhọn JoJo, băng đô xanh
 * - Cánh tay & nắm đấm vàng của The World dồn dập giáng đòn
 */
function drawDioOnRoller(dioX: number, dioY: number, age: number): React.ReactElement {
  const isPunching = age < 4.0;
  return (
    <Group>
      {/* Hào quang Stand The World vàng rực */}
      <Circle cx={dioX} cy={dioY - 14} r={26} color="rgba(250,204,21,0.38)" />
      <Circle cx={dioX} cy={dioY - 14} r={18} color="rgba(253,224,71,0.5)" />

      {/* Chân Dio (quần đen/vàng) cắm vững chãi trên nóc xe lu */}
      <Rect x={dioX - 8} y={dioY - 10} width={6} height={11} color="#0f172a" />
      <Rect x={dioX + 2} y={dioY - 10} width={6} height={11} color="#0f172a" />

      {/* Thân áo khoác vàng đặc trưng của Dio */}
      <Rect x={dioX - 9} y={dioY - 25} width={18} height={16} color="#eab308" />
      <Rect x={dioX - 5} y={dioY - 23} width={10} height={13} color="#1e293b" />
      {/* Thắt lưng trái tim xanh lá */}
      <Circle cx={dioX} cy={dioY - 10} r={3.5} color="#22c55e" />

      {/* Cổ áo xẻ ngực & khuôn mặt Dio */}
      <Circle cx={dioX} cy={dioY - 29} r={6} color="#fed7aa" />
      {/* Mái tóc vàng nhọn JoJo */}
      <Circle cx={dioX - 4} cy={dioY - 33} r={5} color="#facc15" />
      <Circle cx={dioX + 4} cy={dioY - 33} r={5} color="#facc15" />
      <Circle cx={dioX} cy={dioY - 35} r={4.5} color="#fef08a" />
      {/* Băng đô xanh lá */}
      <Line p1={vec(dioX - 6, dioY - 31)} p2={vec(dioX + 6, dioY - 31)} color="#22c55e" strokeWidth={2.2} />

      {/* Hoạt ảnh cánh tay đấm liên hoàn hoặc tụ lực WRYYY */}
      {isPunching ? (
        <Group>
          {/* Cánh tay trái đấm bổ xuống nóc xe lu */}
          <Line
            p1={vec(dioX - 7, dioY - 21)}
            p2={vec(dioX - 18 + Math.sin(age * 55) * 7, dioY - 1)}
            color="#eab308"
            strokeWidth={5}
          />
          {/* Cánh tay phải đấm bổ xuống nóc xe lu */}
          <Line
            p1={vec(dioX + 7, dioY - 21)}
            p2={vec(dioX + 18 - Math.sin(age * 55) * 7, dioY - 1)}
            color="#eab308"
            strokeWidth={5}
          />
          {/* Nắm đấm vàng Stand Aura */}
          <Circle cx={dioX - 18 + Math.sin(age * 55) * 7} cy={dioY - 1} r={4.5} color="#fde047" />
          <Circle cx={dioX + 18 - Math.sin(age * 55) * 7} cy={dioY - 1} r={4.5} color="#fde047" />
        </Group>
      ) : (
        /* Pha 4 WRYYY: Dio giơ 2 tay lên trời gồng sấm sét chuẩn bị giáng đòn kết liễu */
        <Group>
          <Line p1={vec(dioX - 7, dioY - 21)} p2={vec(dioX - 16, dioY - 40)} color="#eab308" strokeWidth={5} />
          <Line p1={vec(dioX + 7, dioY - 21)} p2={vec(dioX + 16, dioY - 40)} color="#eab308" strokeWidth={5} />
          <Circle cx={dioX - 16} cy={dioY - 40} r={5.5} color="#fef08a" />
          <Circle cx={dioX + 16} cy={dioY - 40} r={5.5} color="#fef08a" />
        </Group>
      )}
    </Group>
  );
}

/**
 * VFX Road Roller Da! — Xe lu chuẩn Anime JoJo 100% theo hình người dùng cung cấp:
 * Pha 1 (0.0..1.2s) : Dio nhảy vút lên trời, cột sáng vàng rực + hình bóng xe lu JoJo xuất hiện trên cao.
 * Pha 2 (1.2..1.8s) : Xe lu JoJo khổng lồ bổ nhào từ bầu trời xuống (speed lines, ドドドド, góc nghiêng chuẩn).
 * Pha 3 (1.8..4.0s) : Xe lu JoJo đè bẹp mặt đất, Dio & The World đứng trên nóc giáng bão đấm Muda liên hoàn.
 * Pha 4 (4.0..4.6s) : Hào quang WRYYY! cực đại, Dio giơ 2 tay sấm sét, chuẩn bị giáng cú đấm kết liễu.
 * Pha 5 (4.6..6.0s) : NỔ TUNG KINH HOÀNG, xe lu vỡ vụn văng mảnh, bánh thép lăn dạt, lửa khói mù mịt.
 */
export function renderRoadRoller(ctx: CastVfxContext): React.ReactElement | null {
  const { ev, age, keyBase } = ctx;
  const targetX = ev.x2;
  const targetY = ev.y2;
  const casterX = ev.x1;
  const casterY = ev.y1;

  const jojoImg = getJojoRollerImage();

  return (
    <Group key={keyBase}>
      {/* ============================================================ */}
      {/* PHA 1: CỘT SÁNG BAY LÊN + BÓNG XE LU JOJO TRÊN CAO (0..1.2s) */}
      {/* ============================================================ */}
      {age < 1.2 && (() => {
        const shadowP = Math.min(1.0, age / 1.2);
        const shadowRx = 24 + 60 * shadowP;
        const shadowRy = 9 + 22 * shadowP;
        const shadowAlpha = 0.2 + 0.65 * shadowP;

        // Vị trí xe lu trên cao được Dio giơ lên (0.5..1.2s)
        const skyY = Math.max(20, targetY - 145);

        return (
          <Group>
            {/* Cột hào quang vàng từ chân caster vút thẳng lên trời */}
            {age < 0.9 && (
              <Group>
                <Rect x={casterX - 22} y={casterY - 260} width={44} height={260} color="rgba(250,204,21,0.4)" />
                <Rect x={casterX - 9} y={casterY - 260} width={18} height={260} color="rgba(255,255,255,0.7)" />
                <Oval
                  x={casterX - 35}
                  y={casterY - 12}
                  width={70}
                  height={24}
                  color="rgba(250,204,21,0.8)"
                  style="stroke"
                  strokeWidth={3}
                />
              </Group>
            )}

            {/* Xe lu JoJo xuất hiện trên cao trong tay Dio (từ 0.5s) */}
            {age >= 0.5 && jojoImg && (
              <Group opacity={Math.min(1.0, (age - 0.5) / 0.5)}>
                <Circle cx={targetX} cy={skyY + 28} r={58} color="rgba(250,204,21,0.3)" />
                <Image
                  image={jojoImg}
                  x={targetX - 58}
                  y={skyY}
                  width={116}
                  height={56}
                  fit="contain"
                />
              </Group>
            )}

            {/* Bóng đen cảnh báo khổng lồ tại vị trí mục tiêu dưới đất */}
            <Oval
              x={targetX - shadowRx}
              y={targetY - shadowRy}
              width={shadowRx * 2}
              height={shadowRy * 2}
              color={`rgba(0,0,0,${shadowAlpha})`}
            />
          </Group>
        );
      })()}

      {/* ============================================================ */}
      {/* PHA 2: XE LU JOJO BỔ NHÀO LAO XUỐNG ĐẤT (1.2..1.8s)         */}
      {/* ============================================================ */}
      {age >= 1.2 && age < 1.8 && (() => {
        const fallP = (age - 1.2) / 0.6;
        const fallEase = fallP * fallP; // Gia tốc trọng trường rơi tự nhiên
        const rW = 145;
        const rH = 70;
        const startY = Math.max(15, targetY - 145);
        const curY = startY + (targetY - startY) * fallEase;

        // Speed lines thẳng đứng
        const speedLines = [-50, -35, -20, -5, 10, 25, 40, 55].map((dx, i) => (
          <Line
            key={`sl-${i}`}
            p1={vec(targetX + dx, curY - 50)}
            p2={vec(targetX + dx, curY + rH + 25)}
            color="rgba(255,255,255,0.7)"
            strokeWidth={2}
          />
        ));

        // Góc nghiêng khi xe lu bổ nhào
        const tiltAngle = -0.12 * (1 - fallP);

        return (
          <Group>
            {speedLines}
            {/* Chữ manga ドドドド hai bên */}
            {[-75, 75].map((offsetX, si) => (
              <Group key={`dodo-${si}`} transform={[{ translateX: targetX + offsetX }, { translateY: curY + 15 }]}>
                {[0, 1, 2, 3].map((k) => (
                  <Rect key={k} x={0} y={k * 11 - 15} width={4} height={8} color="rgba(255,255,255,0.85)" />
                ))}
              </Group>
            ))}

            {/* Xe lu JoJo bổ nhào xuống */}
            {jojoImg && (
              <Group
                transform={[
                  { translateX: targetX },
                  { translateY: curY - rH * 0.5 },
                  { rotate: tiltAngle },
                  { translateX: -targetX },
                  { translateY: -(curY - rH * 0.5) },
                ]}
              >
                <Image
                  image={jojoImg}
                  x={targetX - rW / 2}
                  y={curY - rH}
                  width={rW}
                  height={rH}
                  fit="contain"
                />
              </Group>
            )}
          </Group>
        );
      })()}

      {/* ============================================================ */}
      {/* PHA 3+4: XE LU JOJO ĐÈ ĐẤT + BÃO ĐẤM + WRYYY (1.8..4.6s)    */}
      {/* ============================================================ */}
      {age >= 1.8 && age < 4.6 && (() => {
        const rW = 160;
        const rH = 78;
        const isPunching = age < 4.0;
        const shakeX = isPunching ? Math.sin(age * 82) * 2.2 : 0;
        const shakeY = isPunching ? Math.cos(age * 94) * 1.6 : 0;
        const groundY = targetY + 10;

        const rx = targetX - rW / 2 + shakeX;
        const ry = groundY - rH + 12 + shakeY;

        // Vị trí Dio đứng trên nóc xe lu (vị trí khung sắt bảo vệ / nắp động cơ trong ảnh JoJo)
        const dioX = rx + rW * 0.45;
        const dioY = ry + 8;

        // Bão tia lửa đấm nổ tung
        const punchSeed = Math.floor(age * 22);
        const punches = isPunching
          ? [0, 1, 2, 3, 4].map((k) => (
              <Group key={`pch-${punchSeed}-${k}`}>
                {renderPunchImpact(dioX - 25 + k * 12 + shakeX, dioY + 16 + shakeY, punchSeed + k * 9)}
              </Group>
            ))
          : null;

        return (
          <Group>
            {/* Bóng đổ đậm dưới gầm xe lu */}
            <Oval
              x={targetX - rW * 0.52 + shakeX}
              y={groundY - 2 + shakeY}
              width={rW * 1.04}
              height={20}
              color="rgba(0,0,0,0.6)"
            />

            {/* Xe lu JoJo chuẩn Anime 100% */}
            {jojoImg && (
              <Image
                image={jojoImg}
                x={rx}
                y={ry}
                width={rW}
                height={rH}
                fit="contain"
              />
            )}

            {/* Nhân vật Dio đứng trên nóc xe lu tung bão đấm */}
            {drawDioOnRoller(dioX, dioY, age)}

            {/* Vòng sóng chấn động mặt đất */}
            <Oval
              x={targetX - 95}
              y={groundY - 8}
              width={190}
              height={38}
              color="rgba(250,204,21,0.55)"
              style="stroke"
              strokeWidth={3.5}
            />

            {/* Tia lửa va chạm bão đấm */}
            {punches}

            {/* Chữ MUDA bay ra dồn dập */}
            {isPunching && Math.floor(age * 12) % 2 === 0 && (
              <Group transform={[{ translateX: targetX - 45 + shakeX }, { translateY: dioY - 32 + shakeY }]}>
                <Rect x={-18} y={-10} width={36} height={20} color="rgba(0,0,0,0.85)" />
                <Rect x={-15} y={-7} width={30} height={14} color="#facc15" />
              </Group>
            )}

            {/* Pha 4 (4.0..4.6s): Hào quang WRYYY! cực đại và chữ WRYYY */}
            {age >= 4.0 && (
              <Group>
                <Circle cx={dioX} cy={dioY - 26} r={68} color="rgba(239,68,68,0.32)" />
                <Circle cx={dioX} cy={dioY - 26} r={48} color="rgba(250,204,21,0.48)" />
                <Circle cx={dioX} cy={dioY - 26} r={28} color="rgba(255,255,255,0.7)" />

                {/* Banner chữ WRYYY! phong cách Manga JoJo */}
                <Group transform={[{ translateX: targetX - 42 }, { translateY: targetY - 88 }]}>
                  <Rect x={0} y={0} width={84} height={24} color="rgba(220,38,38,0.95)" />
                  <Rect x={2} y={2} width={80} height={20} color="rgba(0,0,0,0.9)" />
                  {/* W */}
                  <Rect x={5} y={4} width={3} height={15} color="#fef08a" />
                  <Rect x={11} y={11} width={3} height={8} color="#facc15" />
                  <Rect x={15} y={4} width={3} height={15} color="#fef08a" />
                  {/* R */}
                  <Rect x={22} y={4} width={3} height={15} color="#fef08a" />
                  <Rect x={25} y={4} width={7} height={4} color="#fef08a" />
                  <Rect x={25} y={10} width={7} height={3} color="#fef08a" />
                  <Rect x={29} y={13} width={4} height={6} color="#facc15" />
                  {/* Y */}
                  <Rect x={38} y={4} width={3} height={8} color="#fef08a" />
                  <Rect x={44} y={4} width={3} height={8} color="#fef08a" />
                  <Rect x={40} y={11} width={5} height={8} color="#fef08a" />
                  {/* ! */}
                  <Rect x={53} y={4} width={3.5} height={11} color="#ef4444" />
                  <Rect x={53} y={17} width={3.5} height={3.5} color="#ef4444" />
                  {/* ! */}
                  <Rect x={61} y={4} width={3.5} height={11} color="#ef4444" />
                  <Rect x={61} y={17} width={3.5} height={3.5} color="#ef4444" />
                </Group>
              </Group>
            )}
          </Group>
        );
      })()}

      {/* ============================================================ */}
      {/* PHA 5: NỔ TUNG XE LU + MẢNH VỠ BAY + KHÓI (4.6..6.0s)        */}
      {/* ============================================================ */}
      {age >= 4.6 && (() => {
        const expAge = age - 4.6;
        const fade = Math.max(0, 1 - expAge / 1.4);

        // Mảnh vỡ cabin vàng văng parabol
        const debrisLX = targetX - 45 - expAge * 68;
        const debrisLY = targetY - 26 - expAge * 62 + 0.5 * 115 * expAge * expAge;
        const debrisRX = targetX + 52 + expAge * 78;
        const debrisRY = targetY - 30 - expAge * 70 + 0.5 * 125 * expAge * expAge;

        // Trục lăn thép lăn sang phải
        const drumX = targetX + 24 + expAge * 65;
        const drumR = 25 + expAge * 3;
        const drumY = targetY + 8;

        // Sóng xung kích lan tỏa
        const shockRx = 65 + expAge * 125;
        const shockRy = 26 + expAge * 55;

        return (
          <Group opacity={fade}>
            {/* Chớp sáng tâm vụ nổ */}
            {expAge < 0.4 && (
              <Circle cx={targetX} cy={targetY - 18} r={48 + expAge * 115} color="rgba(255,255,255,0.92)" />
            )}
            {/* Cầu lửa cuộn trào */}
            <Circle cx={targetX - 28} cy={targetY - 25} r={34 + expAge * 20} color="rgba(249,115,22,0.75)" />
            <Circle cx={targetX + 32} cy={targetY - 20} r={32 + expAge * 22} color="rgba(234,179,8,0.8)" />
            <Circle cx={targetX + 2} cy={targetY - 48} r={40 + expAge * 24} color="rgba(250,204,21,0.85)" />

            {/* Sóng xung kích elip kép */}
            <Oval
              x={targetX - shockRx}
              y={targetY - shockRy}
              width={shockRx * 2}
              height={shockRy * 2}
              color="rgba(250,204,21,0.85)"
              style="stroke"
              strokeWidth={4.5}
            />

            {/* Trục lăn thép lăn văng sang */}
            <Circle cx={drumX} cy={drumY} r={drumR} color="#1f2937" />
            <Circle cx={drumX} cy={drumY} r={drumR * 0.75} color="#4b5563" />
            <Circle cx={drumX} cy={drumY} r={drumR * 0.25} color="#9ca3af" />

            {/* Mảnh vỡ vàng JoJo trái xoay tròn */}
            <Group transform={[{ translateX: debrisLX }, { translateY: debrisLY }, { rotate: expAge * -5.0 }]}>
              <Rect x={-18} y={-11} width={36} height={22} color="#b45309" />
              <Rect x={-15} y={-8} width={30} height={16} color="#f59e0b" />
            </Group>
            {/* Mảnh vỡ vàng JoJo phải xoay tròn */}
            <Group transform={[{ translateX: debrisRX }, { translateY: debrisRY }, { rotate: expAge * 5.5 }]}>
              <Rect x={-22} y={-13} width={44} height={26} color="#b45309" />
              <Rect x={-18} y={-10} width={36} height={20} color="#f59e0b" />
            </Group>

            {/* Cột khói xám bốc lên */}
            {[0, 1, 2, 3, 4].map((k) => (
              <Circle
                key={`smoke-${k}`}
                cx={targetX - 26 + k * 13}
                cy={targetY - 16 - expAge * 46 - k * 8}
                r={22 + expAge * 12 + k * 3}
                color="rgba(100,116,139,0.5)"
              />
            ))}
          </Group>
        );
      })()}
    </Group>
  );
}
