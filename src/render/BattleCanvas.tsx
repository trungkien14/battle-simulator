import React, { useMemo } from 'react';
import { Canvas, Circle, Group, Line, Path, Picture, Rect, Skia, vec } from '@shopify/react-native-skia';
import { mulberry32 } from '../sim/rng';
import { Sim } from '../sim/sim';
import { WORLD } from '../sim/types';
import type { Unit } from '../sim/types';
import { useRedraw } from './redraw';
import { resetSpriteAnim } from './sprites';
import { buildUnitLayer, hpColor } from './unitLayer';
import { castMaxAge, renderCastVfx, visibleCasts } from './vfx';
import { buildVfxLayer, isImperativeVfx } from './vfx/imperative';
import { MeteorVfx } from './vfx/meteor';
import type { RenderSprite } from './sprites';

const TILE = 20; // ô sàn kiểu pixel (đơn vị thế giới)
const TEAM_COLOR = ['#3b82f6', '#ef4444'];

const ROAD_L = WORLD.wallX - WORLD.wallW / 2;
const ROAD_R = WORLD.wallX + WORLD.wallW / 2;

type RectFn = (x: number, y: number, w: number, h: number, color: string) => void;

/**
 * Ghi các hình chữ nhật vào 1 SkPicture (danh sách lệnh vẽ đã ghi sẵn).
 * Vẽ lại mỗi khung chỉ là phát lại 1 picture thay vì dựng lại hàng nghìn node React.
 * Tắt antialias để cạnh pixel sắc nét và không lộ đường kẻ hở giữa các ô khi scale lẻ.
 */
function record(draw: (r: RectFn) => void) {
  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, WORLD.w, WORLD.h));
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  draw((x, y, w, h, color) => {
    paint.setColor(Skia.Color(color));
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  });
  return rec.finishRecordingAsPicture();
}

/** Nền tĩnh cho cả map: cỏ, đường đất giữa, bụi, hoa, đá, hàng cây viền trên/dưới. Seed cố định. */
function buildBackground() {
  return record((r) => {
    const rng = mulberry32(11);

    // cỏ caro + vài ô sẫm hơn cho tự nhiên
    for (let gy = 0; gy < WORLD.h / TILE; gy++)
      for (let gx = 0; gx < WORLD.w / TILE; gx++) {
        let c = (gx + gy) % 2 === 0 ? '#5db03a' : '#56a834';
        if (rng() < 0.12) c = '#4f9a2e';
        r(gx * TILE, gy * TILE, TILE, TILE, c);
      }

    // phủ màu nhẹ cho từng đội + vạch mép ngoài
    r(0, 0, ROAD_L, WORLD.h, '#3b82f614');
    r(ROAD_R, 0, WORLD.w - ROAD_R, WORLD.h, '#ef444414');
    r(0, 0, 4, WORLD.h, '#3b82f6cc');
    r(WORLD.w - 4, 0, 4, WORLD.h, '#ef4444cc');

    // đường đất: viền cỏ tối -> mép đất sẫm -> mặt đường (màu đất đồng nhất, đốm rất nhẹ)
    r(ROAD_L - 4, 0, 4, WORLD.h, '#3f7f26');
    r(ROAD_R, 0, 4, WORLD.h, '#3f7f26');
    r(ROAD_L, 0, WORLD.wallW, WORLD.h, '#b08a5a');
    r(ROAD_L, 0, 2, WORLD.h, '#8f6a42');
    r(ROAD_R - 2, 0, 2, WORLD.h, '#8f6a42');
    for (let i = 0; i < 90; i++) {
      const c = ['#a47e50', '#bc9666', '#9d7a4e'][Math.floor(rng() * 3)];
      r(Math.round(ROAD_L + 4 + rng() * (WORLD.wallW - 12)), Math.round(rng() * WORLD.h), 2 + Math.floor(rng() * 2), 2, c);
    }
    for (let i = 0; i < 12; i++)
      r(Math.round(ROAD_L + 5 + rng() * (WORLD.wallW - 14)), Math.round(rng() * WORLD.h), 4, 3, '#9a9a92');

    const onGrass = (margin = 8, pad = 14) => {
      for (;;) {
        const x = rng() * (WORLD.w - pad);
        if (x + pad < ROAD_L - margin || x > ROAD_R + margin)
          return { x: Math.round(x), y: Math.round(rng() * (WORLD.h - 12)) };
      }
    };

    for (let i = 0; i < 170; i++) {
      const { x, y } = onGrass();
      r(x, y + 2, 2, 4, '#3d7d22');
      r(x + 3, y, 2, 6, '#357020');
      r(x + 6, y + 3, 2, 3, '#3d7d22');
    }
    const flower = ['#f4d35e', '#ffffff', '#ee6c8a', '#8ab6f9'];
    for (let i = 0; i < 100; i++) {
      const { x, y } = onGrass();
      const c = flower[Math.floor(rng() * flower.length)];
      r(x, y, 2, 2, c);
      if (rng() < 0.4) r(x + 3, y + 1, 2, 2, c);
    }
    for (let i = 0; i < 16; i++) {
      const { x, y } = onGrass();
      r(x, y + 8, 12, 2, '#00000030');
      r(x, y + 3, 12, 6, '#2f7a28');
      r(x + 1, y, 10, 5, '#3d9433');
      r(x + 3, y + 1, 3, 2, '#62b848');
    }
    for (let i = 0; i < 14; i++) {
      const { x, y } = onGrass();
      r(x, y + 10, 16, 2, '#00000030');
      r(x, y + 2, 14, 8, '#7d7d78');
      r(x, y, 14, 3, '#9a9a94');
      r(x, y + 8, 14, 2, '#5c5c58');
    }

    // hàng cây viền trên và dưới (vẽ sau cùng để đè lên mép cỏ)
    const tree = (x: number, y: number) => {
      r(x - 2, y + 17, 22, 4, '#00000030');
      r(x + 7, y + 10, 5, 10, '#6b4a2b');
      r(x, y + 4, 19, 8, '#2f7d2a');
      r(x + 2, y, 15, 8, '#3a9132');
      r(x + 5, y - 3, 9, 4, '#4aa83c');
      r(x + 6, y + 1, 4, 2, '#6bc14f');
    };
    for (let x = 4; x < WORLD.w - 20; x += 34 + Math.floor(rng() * 40)) {
      if (x > ROAD_L - 24 && x < ROAD_R + 4) continue;
      tree(x, -6 + Math.floor(rng() * 6));
      if (rng() < 0.85) tree(x + Math.floor(rng() * 12), WORLD.h - 18 - Math.floor(rng() * 6));
    }
  });
}

/**
 * Tường đá giữa đường: một cột các tấm đá NGUYÊN (không lệch hàng như gạch xây),
 * mỗi tấm có mép sáng trên, bóng dưới, vài vết nứt -> không còn trông như khóa kéo.
 */
function buildWall() {
  return record((r) => {
    const rng = mulberry32(5);
    const W = 36;
    const x0 = WORLD.wallX - W / 2;
    const SH = 20; // chiều cao một tấm
    r(x0 - 5, 0, 5, WORLD.h, '#00000038'); // bóng đổ hai bên
    r(x0 + W, 0, 5, WORLD.h, '#00000038');
    r(x0, 0, W, WORLD.h, '#3b3b36'); // nền khe giữa các tấm
    const faces = ['#8f8f89', '#878781', '#9a9a94'];
    for (let y = 0; y < WORLD.h; y += SH) {
      const h = Math.min(SH, WORLD.h - y);
      r(x0 + 2, y + 2, W - 4, h - 3, faces[Math.floor(rng() * faces.length)]);
      r(x0 + 2, y + 2, W - 4, 3, '#b4b4ae'); // mép sáng
      r(x0 + 2, y + h - 3, W - 4, 2, '#6b6b65'); // bóng dưới
      if (rng() < 0.45) {
        const cx = x0 + 6 + Math.floor(rng() * (W - 16));
        r(cx, y + 7, 2, 5, '#5d5d57'); // vết nứt
        r(cx + 2, y + 11, 3, 2, '#5d5d57');
      }
    }
    r(x0, 0, 2, WORLD.h, '#2a2a26'); // viền ngoài
    r(x0 + W - 2, 0, 2, WORLD.h, '#2a2a26');
  });
}

/** Tạo SkPath hình nón/phễu mở rộng (dành cho chiêu Aeroblast anime) */
function makeConePath(x1: number, y1: number, x2: number, y2: number, w1: number, w2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const builder = Skia.PathBuilder.Make();
  builder.moveTo(x1 + nx * (w1 / 2), y1 + ny * (w1 / 2));
  builder.lineTo(x2 + nx * (w2 / 2), y2 + ny * (w2 / 2));
  builder.lineTo(x2 - nx * (w2 / 2), y2 - ny * (w2 / 2));
  builder.lineTo(x1 - nx * (w1 / 2), y1 - ny * (w1 / 2));
  builder.close();
  return builder.build();
}

interface Props {
  pickedRef: React.MutableRefObject<{ id: number } | null>; // quân đang được kéo (tô viền trắng)
  sim: Sim;
  width: number; // kích thước khung nhìn (px) = cả màn hình
  height: number;
  scale: number; // px trên 1 đơn vị thế giới (= height / WORLD.h)
  camRef: React.MutableRefObject<number>; // mép trái khung nhìn (toạ độ thế giới), đọc mỗi lần vẽ
}

const ROCK_C = 24; // tâm sprite đá trong picture (picture rộng 48)
const ROCK_BASE_R = 16; // bán kính va chạm mà sprite gốc ứng với (scale = o.r / 16)

/**
 * Tảng đá pixel-art có khối: chia vài mặt phẳng (facet) sáng ở trên-trái, tối ở dưới-phải, viền theo hướng sáng,
 * vết nứt, rêu trên đỉnh, đá cuội nhỏ, cỏ che chân và bóng đất. 5 biến thể (hình dạng/facet khác nhau theo seed)
 * dựng sẵn thành SkPicture, lúc vẽ chỉ phát lại + scale nên không tốn thêm node mỗi khung.
 */
function buildRocks() {
  const tones = ['#4a4a46', '#5f5f5a', '#777771', '#8f8f88', '#aaa9a0'];
  return [0, 1, 2, 3, 4].map((v) =>
    record((r: RectFn) => {
      const rng = mulberry32(300 + v * 17);
      const P = 2; // 1 ô pixel = 2 đơn vị thế giới (cùng cỡ chi tiết với nền)
      const rx = 7.6 + rng() * 0.9;
      const ry = 6.0 + rng() * 1.0;
      const ph1 = rng() * 6.28;
      const ph2 = rng() * 6.28;
      const cy0 = -1; // thân đá lệch lên 1 ô, chừa chỗ cho bóng
      // 2 mặt phẳng cắt ngẫu nhiên: mỗi bên mặt phẳng sáng/tối hơn một chút -> cảm giác đá có khối, có cạnh
      const planes = [0, 1].map(() => {
        const a = rng() * Math.PI * 2;
        return { cx: Math.cos(a), cy: Math.sin(a), off: (rng() - 0.5) * 4 };
      });
      const cell = (i: number, j: number, w: number, h: number, c: string) =>
        r(ROCK_C + i * P, ROCK_C + j * P, w * P, h * P, c);
      const isIn = (i: number, j: number) => {
        const x = i / rx;
        const y = (j - cy0) / ry;
        if (y > 0.8) return false; // đáy phẳng như đá nằm trên đất
        const th = Math.atan2(y, x);
        const rad = 1 + 0.06 * Math.sin(3 * th + ph1) + 0.04 * Math.sin(2 * th + ph2);
        return x * x + y * y < rad * rad;
      };
      const jb = Math.round(cy0 + ry * 0.8); // hàng đáy

      // bóng đất: 2 hàng, lệch phải-xuống (ánh sáng từ trên-trái)
      [1.0, 0.7].forEach((k, n) => {
        const half = Math.round(rx * k);
        cell(-half + 1, jb + n, half * 2, 1, '#0000002e');
      });

      // thân đá
      for (let j = -10; j <= 9; j++) {
        for (let i = -10; i <= 10; i++) {
          if (!isIn(i, j)) continue;
          const edge = !isIn(i - 1, j) || !isIn(i + 1, j) || !isIn(i, j - 1) || !isIn(i, j + 1);
          const x = i / rx;
          const y = (j - cy0) / ry;
          let lit = -(x * 0.55 + y * 0.75) + (rng() - 0.5) * 0.16;
          for (const p of planes) lit += i * p.cx + j * p.cy - p.off > 0 ? 0.2 : -0.12;
          const mossN = Math.sin(i * 0.8 + ph1) * Math.sin(j * 1.1 + ph2);
          let c: string;
          if (edge) c = lit > 0.1 ? '#5c5c56' : lit > -0.4 ? '#3c3c38' : '#2b2b28'; // viền theo hướng sáng: phía sáng nhạt, phía tối đậm
          else if (y < -0.25 && mossN > 0.55) c = lit > 0.2 ? '#6a9a48' : '#4f7d3a';
          else c = tones[lit > 0.7 ? 4 : lit > 0.25 ? 3 : lit > -0.2 ? 2 : lit > -0.65 ? 1 : 0];
          cell(i, j, 1, 1, c);
        }
      }

      // 1 vết nứt đi chéo xuống + vài đốm sáng/tối
      {
        let i = Math.round((rng() - 0.5) * rx * 0.8);
        let j = Math.round(cy0 - ry * 0.35);
        const dir = rng() < 0.5 ? -1 : 1;
        for (let s = 0; s < 6; s++) {
          if (isIn(i, j) && isIn(i - 1, j) && isIn(i + 1, j) && isIn(i, j + 1)) cell(i, j, 1, 1, '#2f2f2b');
          if (rng() < 0.45) i += dir;
          j += 1;
        }
      }
      for (let k = 0; k < 5; k++) {
        const i = Math.round((rng() - 0.5) * rx * 1.5);
        const j = Math.round(cy0 + (rng() - 0.5) * ry * 1.3);
        if (!isIn(i, j) || !isIn(i - 1, j) || !isIn(i + 1, j) || !isIn(i, j - 1) || !isIn(i, j + 1)) continue;
        cell(i, j, 1, 1, i / rx + (j - cy0) / ry < 0 ? '#c4c4bb' : '#3f3f3b');
      }

      // đá cuội nhỏ cạnh chân (đổi bên theo biến thể) và vài cọng cỏ che chân đá
      const pi = v % 2 === 0 ? -Math.round(rx) - 2 : Math.round(rx) + 1;
      cell(pi, jb - 1, 2, 1, '#8d8d86');
      cell(pi, jb, 2, 1, '#5f5f5a');
      for (let k = 0; k < 4; k++) {
        const i = Math.round((rng() - 0.5) * rx * 1.9);
        cell(i, jb, 1, 1, '#3d7d22');
        cell(i, jb - 1, 1, 1, '#4aa83c');
      }
    })
  );
}

export function BattleCanvas({ sim, width, height, scale, camRef, pickedRef }: Props) {
  useRedraw(); // tự vẽ lại khi App gọi notifyRedraw (vuốt camera, tick sim)
  const background = useMemo(buildBackground, []);
  const wall = useMemo(buildWall, []);
  const rocks = useMemo(buildRocks, []);
  const camX = camRef.current;
  const now = performance.now() / 1000; // đồng hồ animation (chỉ để vẽ, không ảnh hưởng sim)
  if (sim.units.length === 0) resetSpriteAnim();
  // Culling: chỉ dựng node Skia cho thứ nằm trong khung nhìn (cộng lề). Camera chỉ thấy ~1/2 bề ngang map.
  const viewL = camX;
  const viewR = camX + width / scale;
  // Thân quân có sprite (bóng, sprite, thanh máu/mana) ghi imperatively thành 1 Picture/khung (xem unitLayer.ts); getUnitSprite chỉ gọi ở đây, đúng 1 lần/quân/khung
  const layer = buildUnitLayer(sim, now, viewL, viewR, pickedRef.current?.id);
  // VFX nhóm vẽ trực tiếp (Muda của Dio...) gom vào 1 Picture; phần còn lại vẫn là node khai báo bên dưới
  const casts = visibleCasts(sim, viewL, viewR);
  const vfxPic = buildVfxLayer(casts, sim.tick / 30);

  return (
    <Canvas style={{ width, height }}>
      {/* translateX tính theo đơn vị thế giới (áp sau scale) -> màn hình x = (wx - camX) * scale */}
      <Group transform={[{ scale }, { translateX: -camX }]}>
        <Picture picture={background} />
        {sim.wallActive && <Picture picture={wall} />}
        {/* Chướng ngại vật ngẫu nhiên: vòng đỏ cảnh báo 0.6s rồi tảng đá pixel, mờ dần 1s cuối (chỉ dựng node khi nằm trong khung nhìn) */}
        {sim.obstacles.map((o) => {
          if (o.x + o.r + 10 < viewL || o.x - o.r - 10 > viewR) return null;
          const t = sim.tick / 30;
          const r = o.r;
          if (t < o.solidAt) {
            const p = Math.min(1, Math.max(0, (t - o.bornAt) / (o.solidAt - o.bornAt)));
            return (
              <Group key={`ob-${o.id}`}>
                <Circle cx={o.x} cy={o.y} r={r * (0.4 + 0.6 * p)} color="rgba(239, 68, 68, 0.28)" />
                <Circle cx={o.x} cy={o.y} r={r} color="rgba(239, 68, 68, 0.9)" style="stroke" strokeWidth={1.5} opacity={0.55 + 0.45 * Math.sin(t * 20)} />
              </Group>
            );
          }
          const fade = Math.min(1, Math.max(0, o.expireAt - t));
          const pop = Math.min(1, Math.max(0, (t - o.solidAt) / 0.25)); // nảy lên nhẹ khi vừa cứng
          const k = (r / ROCK_BASE_R) * (0.75 + 0.25 * (1 - (1 - pop) * (1 - pop)));
          return (
            <Group
              key={`ob-${o.id}`}
              opacity={fade}
              transform={[{ translateX: o.x }, { translateY: o.y }, { scale: k }, { translateX: -ROCK_C }, { translateY: -ROCK_C }]}
            >
              <Picture picture={rocks[o.id % rocks.length]} />
            </Group>
          );
        })}
        {/* Sự kiện thiên thạch ngẫu nhiên rơi từ trên trời */}
        {sim.meteors.map((m) => (
          <MeteorVfx key={`meteor-${m.id}`} meteor={m} nowSec={sim.tick / 30} viewL={viewL} viewR={viewR} />
        ))}
        {/* Hiệu ứng kỹ năng bộc phát sống động (Aeroblast, Recover, Whirlwind) - Giới hạn tối đa 12 sự kiện để chống lag khi 40 Lugia ra chiêu */}
        {vfxPic && <Picture picture={vfxPic} />}
        {casts.map((ev) => {
          if (isImperativeVfx(ev.skillId)) return null; // đã vẽ trong vfxPic
          const idx = Math.round(ev.time * 30); // khoá ổn định theo tick phát chiêu (không đổi khi sự kiện khác hết hạn -> Skia không dựng lại node)
          const age = (sim.tick / 30) - ev.time;
          // brave_bird: 0.73s | sacred_fire: 0.81s | protect: 1.5s | mega_chg: 2.0s | mega: 1.4s | flare_blitz: 0.78s | dragon_dance: 0.8s | các chiêu khác: 0.65s
          const maxAge = castMaxAge(ev);
          if (age < 0 || age > maxAge) return null;
          // Hiệu ứng nằm hoàn toàn ngoài khung nhìn (lề 90 = bán kính VFX lớn nhất) -> không dựng node
          if (Math.max(ev.x1, ev.x2) + 90 < viewL || Math.min(ev.x1, ev.x2) - 90 > viewR) return null;
          const fade = Math.sin((age / maxAge) * Math.PI);

          // VFX chiêu đã tách hết ra render/vfx/ (bảng CAST_VFX trong vfx/index.tsx); skillId không có trong bảng thì không vẽ gì
          const vfxNode = renderCastVfx({ ev, age, maxAge, fade, now, keyBase: `${ev.casterId}-${idx}-${ev.time}` });
          if (vfxNode !== undefined) return vfxNode;
          return null;
        })}
        {/* Hiệu ứng tử trận tan biến (Death Dissolve VFX) - Giới hạn tối đa 10 sự kiện */}
        {(sim.deathEvents.length > 10 ? sim.deathEvents.slice(-10) : sim.deathEvents).map((ev, i) => {
          const age = (sim.tick / 30) - ev.time;
          if (age < 0 || age > 0.8) return null;
          const progress = age / 0.8;
          const alpha = 1 - progress;
          const floatY = ev.y - progress * 24;
          const s = ev.size;
          return (
            <Group key={`death-${ev.unitId}-${i}-${ev.time}`}>
              <Circle
                cx={ev.x}
                cy={floatY}
                r={(s / 2 + 4) * (1 + progress * 0.8)}
                color={`rgba(255, 255, 255, ${alpha * 0.5})`}
                style="stroke"
                strokeWidth={1.5}
              />
              {[0, 1, 2, 3].map((k) => {
                const px = ev.x + (k % 2 === 0 ? -1 : 1) * (6 + k * 3);
                const py = floatY - k * 5 - progress * 15;
                return (
                  <Circle
                    key={`dp-${k}`}
                    cx={px}
                    cy={py}
                    r={1.8 * alpha}
                    color={`rgba(241, 245, 249, ${alpha * 0.9})`}
                  />
                );
              })}
              <Rect
                x={ev.x - s / 2}
                y={floatY - s / 2}
                width={s}
                height={s}
                color={ev.color}
                opacity={alpha * 0.6}
              />
            </Group>
          );
        })}
        <Picture picture={layer.picture} />
        {sim.units.map((u) => {
          const s = u.size;
          const x = Math.round(u.x - s / 2);
          const y = Math.round(u.y - s / 2);
          const hpW = Math.max(0, (u.hp / u.maxHp) * s);
          const isHurt = u.hurtUntil !== undefined && (sim.tick / 30) < u.hurtUntil;
          const hasSmoke = u.smokeUntil !== undefined && (sim.tick / 30) < u.smokeUntil;
          const smokeAge = hasSmoke ? 0.8 - (u.smokeUntil! - (sim.tick / 30)) : 0;
          const smokeAlpha = hasSmoke ? Math.sin((smokeAge / 0.8) * Math.PI) : 0;

          // Nhân vật có sprite: vẽ sprite + animation nhiều khung/hướng, bóng và vạch màu đội dưới chân, thanh máu trên đầu
          const spr = layer.sprites.get(u.id) ?? null; // đã có từ buildUnitLayer (track hp/hướng đã cập nhật cho mọi quân); null = quân ô vuông không sprite
          if (u.x + 120 < viewL || u.x - 120 > viewR) return null; // ngoài khung nhìn: bỏ qua phần dựng JSX
          if (spr) {
            const { drawSize } = spr;
            const nowSimSec = sim.tick / 30;
            // Thân quân + tia/đốm lửa đánh thường đã nằm trong layer.picture; ở đây chỉ dựng lớp phủ hiếm khi có. Không có gì để phủ thì không dựng node nào.
            const hasProtect = !!u.protectUntil && nowSimSec < u.protectUntil;
            const hasMega = !!u.megaTransformingUntil && nowSimSec < u.megaTransformingUntil;
            if (!hasProtect && !hasMega && !hasSmoke) return null;
            return (
              <Group key={u.id}>
                {/* Khiên bảo vệ Protect hoạt động bao quanh unit */}
                {!!u.protectUntil && (sim.tick / 30) < u.protectUntil && (
                  <Circle
                    cx={u.x}
                    cy={u.y - 4}
                    r={drawSize * 0.55}
                    color="rgba(147, 197, 253, 0.75)"
                    style="stroke"
                    strokeWidth={2.5}
                  />
                )}
                {/* Quả cầu Kén Năng Lượng Mega Evolution (Mega Stone Cocoon Sphere) trong video frame 2-3 */}
                {!!u.megaTransformingUntil && (sim.tick / 30) < u.megaTransformingUntil && (() => {
                  const chargeProg = Math.min(1, Math.max(0, 1 - (u.megaTransformingUntil - (sim.tick / 30)) / 2.0));
                  const rCocoon = drawSize * 0.62;
                  const breathe = Math.sin(now * 12) * 1.5;
                  const isPreBurst = chargeProg > 0.8;
                  const preBurstShake = isPreBurst ? Math.sin(now * 80) * 1.8 : 0;
                  const sphereR = rCocoon + breathe;
                  const sphereCx = u.x + preBurstShake;
                  const sphereCy = u.y - 6;

                  return (
                    <Group>
                      {/* Lớp hào quang tỏa sáng ngọc bích bên ngoài */}
                      <Circle
                        cx={sphereCx}
                        cy={sphereCy}
                        r={sphereR * 1.25}
                        color={isPreBurst ? 'rgba(255, 255, 255, 0.45)' : 'rgba(167, 243, 208, 0.35)'}
                      />
                      {/* Vỏ quả cầu Mega Stone pastel: ngọc bích pha hồng ngọc */}
                      <Circle
                        cx={sphereCx}
                        cy={sphereCy}
                        r={sphereR}
                        color={isPreBurst ? 'rgba(255, 255, 255, 0.7)' : 'rgba(167, 243, 208, 0.5)'}
                      />
                      <Circle
                        cx={sphereCx}
                        cy={sphereCy}
                        r={sphereR * 0.85}
                        color={isPreBurst ? 'rgba(255, 255, 255, 0.85)' : 'rgba(251, 207, 232, 0.45)'}
                      />
                      <Circle
                        cx={sphereCx}
                        cy={sphereCy}
                        r={sphereR * 0.65}
                        color={isPreBurst ? '#ffffff' : 'rgba(186, 230, 253, 0.65)'}
                      />
                      {/* Lõi sáng rực rỡ bên trong */}
                      <Circle
                        cx={sphereCx}
                        cy={sphereCy}
                        r={sphereR * 0.4}
                        color="#ffffff"
                        opacity={0.8 + 0.2 * Math.sin(now * 20)}
                      />

                      {/* 4 Dải năng lượng xoắn xoay tròn quanh mặt cầu (Swirling Helix Orbit Bands - video frame 2-3) */}
                      {[0, 1, 2, 3].map((k) => {
                        const bandAng = now * 5 + (k * Math.PI) / 2;
                        const bx = sphereCx + Math.cos(bandAng) * (sphereR * 0.95);
                        const by = sphereCy + Math.sin(bandAng) * (sphereR * 0.55);
                        const bandColors = [
                          'rgba(244, 63, 94, 0.85)',  // hồng ruby
                          'rgba(16, 185, 129, 0.85)', // xanh lục ngọc
                          'rgba(14, 165, 233, 0.85)', // xanh lam
                          'rgba(234, 179, 8, 0.85)',   // vàng kim
                        ];
                        return (
                          <Group key={`mega-orbit-${k}`}>
                            <Circle cx={bx} cy={by} r={4.5} color={bandColors[k]} />
                            <Circle cx={bx} cy={by} r={2.2} color="#ffffff" />
                          </Group>
                        );
                      })}

                      {/* 6 Tia hào quang rực rỡ chiếu xuyên tâm ra ngoài */}
                      {[0, 1, 2, 3, 4, 5].map((k) => {
                        const rayAng = (k * Math.PI) / 3 + now * 1.5;
                        const rayLen = sphereR * (1.1 + 0.3 * Math.sin(now * 15 + k));
                        return (
                          <Line
                            key={`mega-ray-${k}`}
                            p1={vec(sphereCx, sphereCy)}
                            p2={vec(sphereCx + Math.cos(rayAng) * rayLen, sphereCy + Math.sin(rayAng) * rayLen)}
                            color="rgba(255, 255, 255, 0.7)"
                            strokeWidth={1.8}
                          />
                        );
                      })}
                    </Group>
                  );
                })()}
                {/* Hiệu ứng khói xanh cuộn trên người khi trúng chiêu Aeroblast (Tối ưu 2 nodes Skia) */}
                {hasSmoke && (
                  <Group>
                    <Circle
                      cx={u.x}
                      cy={u.y - 4}
                      r={(drawSize * 0.45 + 4) * (0.85 + 0.15 * smokeAlpha)}
                      color={`rgba(56, 189, 248, ${smokeAlpha * 0.3})`}
                    />
                    <Circle
                      cx={u.x + Math.sin(smokeAge * 8) * 4}
                      cy={(u.y - 4) - smokeAge * 14}
                      r={(drawSize * 0.28) * smokeAlpha}
                      color={`rgba(186, 230, 253, ${smokeAlpha * 0.7})`}
                    />
                  </Group>
                )}
              </Group>
            );
          }
          const hurtAge = isHurt ? 0.25 - (u.hurtUntil! - sim.tick / 30) : 0;
          const hurtProg = isHurt ? Math.sin(Math.max(0, Math.min(1, hurtAge / 0.25)) * Math.PI) : 0;
          const dirSign = u.team === 0 ? 1 : -1;
          const hurtDx = -dirSign * 4 * hurtProg;
          const hurtDy = -Math.sin(hurtProg * Math.PI) * 2;

          return (
            <Group key={u.id} transform={[{ translateX: hurtDx }, { translateY: hurtDy }]}>
              {pickedRef.current?.id === u.id && (
                <Rect x={x - 3} y={y - 3} width={s + 6} height={s + 6} color="#ffffff" />
              )}
              <Rect x={x - 1} y={y - 1} width={s + 2} height={s + 2} color={TEAM_COLOR[u.team]} />
              <Rect x={x} y={y} width={s} height={s} color={isHurt ? '#ef4444' : u.isTimeFrozen ? '#94a3b8' : u.color} />
              {u.isTimeFrozen && <Rect x={x - 1} y={y - 1} width={s + 2} height={s + 2} color="rgba(186, 230, 253, 0.45)" />}
              <Rect x={x} y={y - 5} width={s} height={2} color="#00000088" />
              <Rect x={x} y={y - 5} width={hpW} height={2} color={hpColor(u)} />
              {u.maxMana > 0 && (
                <>
                  <Rect x={x} y={y - 2.5} width={s} height={1.5} color="#00000088" />
                  <Rect x={x} y={y - 2.5} width={Math.max(0, (u.mana / u.maxMana) * s)} height={1.5} color="#38bdf8" />
                </>
              )}
              {/* Hiệu ứng khói xanh trên người lính khi trúng Aeroblast (Tối ưu 2 nodes Skia) */}
              {hasSmoke && (
                <Group>
                  <Circle
                    cx={u.x}
                    cy={u.y}
                    r={(s * 0.85 + 3) * (0.85 + 0.15 * smokeAlpha)}
                    color={`rgba(56, 189, 248, ${smokeAlpha * 0.3})`}
                  />
                  <Circle
                    cx={u.x + Math.sin(smokeAge * 8) * 3}
                    cy={u.y - smokeAge * 12}
                    r={(s * 0.4) * smokeAlpha}
                    color={`rgba(186, 230, 253, ${smokeAlpha * 0.7})`}
                  />
                </Group>
              )}
            </Group>
          );
        })}
      </Group>
    </Canvas>
  );
}
