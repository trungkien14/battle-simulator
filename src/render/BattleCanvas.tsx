import React, { useMemo } from 'react';
import { Canvas, Circle, FilterMode, Group, Image as SkiaImage, Line, MipmapMode, Path, Picture, Rect, Skia, vec } from '@shopify/react-native-skia';
import type { SkImage, SkPicture } from '@shopify/react-native-skia';
import { mulberry32 } from '../sim/rng';
import type { Bush } from '../sim/bush';
import type { TerrainBlob } from '../sim/terrain';
import { Sim } from '../sim/sim';
import { WORLD } from '../sim/types';
import type { Unit } from '../sim/types';
import { useRedraw } from './redraw';
import { resetSpriteAnim } from './sprites';
import { buildUnitLayer, hpColor } from './unitLayer';
import { castMaxAge, renderCastVfx, visibleCasts } from './vfx';
import { buildVfxLayer, isImperativeVfx } from './vfx/imperative';
import { MeteorVfx } from './vfx/meteor';
import { buildPlanLayer } from './planOverlay';
import type { RenderSprite } from './sprites';
import {
  CRATER_ATLAS_BASE64,
  CRATER_ATLAS_COLS,
  CRATER_CELL_H,
  CRATER_CELL_W,
  CRATER_COUNT,
} from './spriteData/craterSheets';
import {
  ROCK_ATLAS_BASE64,
  ROCK_ATLAS_COLS,
  ROCK_ATLAS_ROWS,
  ROCK_CELL_BOUNDS,
  ROCK_CELL_H,
  ROCK_CELL_W,
} from './spriteData/rockSheets';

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
  scaleRef: React.MutableRefObject<number>; // px trên 1 đơn vị thế giới (= height / WORLD.viewH * zoom), đọc mỗi lần vẽ vì zoom 2 ngón đổi mà App không render lại
  camRef: React.MutableRefObject<number>; // mép trái khung nhìn (toạ độ thế giới), đọc mỗi lần vẽ
  camYRef: React.MutableRefObject<number>; // mép trên khung nhìn (toạ độ thế giới), đọc mỗi lần vẽ
}

const ROCK_CX = ROCK_CELL_W / 2; // tâm ngang sprite đá trong picture
const ROCK_CY = ROCK_CELL_H * 0.58; // tâm dọc (hơi thấp để khớp chân đá)
const ROCK_BASE_R = 16; // bán kính va chạm mà sprite gốc ứng với (scale = o.r / 16)
const ROCK_DRAW_SCALE = 0.72; // thu gọn 64×48 về ~46×35 đơn vị thế giới cho vừa vòng va chạm r=16

const METEOR_ROCK_SIZE = 44; // kích thước canvas pixel-art của tảng đá lõi thiên thạch
const METEOR_ROCK_VARIANTS = 6;

/**
 * Dựng 6 biến thể đá lõi thiên thạch (cháy xém, viền tối, khe nham thạch cam-đỏ, bóng đổ khớp đáy hố)
 * để đặt giữa hố va chạm thay cho đá địa hình thông thường.
 */
function buildMeteorRocks(): SkPicture[] {
  const P = 2;
  const half = METEOR_ROCK_SIZE / 2;
  const gridR = 9; // ~18px bán kính gốc => đường kính ~38px
  const tones = ['#1e1922', '#322a38', '#483d4f', '#61536a', '#7c6b86'];
  const lava = ['#c2410c', '#ea580c', '#f97316', '#facc15'];

  return Array.from({ length: METEOR_ROCK_VARIANTS }, (_, v) => {
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, METEOR_ROCK_SIZE, METEOR_ROCK_SIZE));
    const paint = Skia.Paint();
    paint.setAntiAlias(false);
    const r = (x: number, y: number, w: number, h: number, color: string) => {
      paint.setColor(Skia.Color(color));
      canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
    };

    const rng = mulberry32(9100 + v * 131);
    const ph1 = rng() * Math.PI * 2;
    const ph2 = rng() * Math.PI * 2;
    const crackAng = (rng() - 0.5) * 1.4;
    const crackOff = (rng() - 0.5) * 2.2;

    // Bóng tiếp xúc dưới đáy hố giúp tảng đá bám chắc vào mặt hố
    for (let j = -gridR; j <= gridR + 1; j++) {
      for (let i = -gridR - 1; i <= gridR + 1; i++) {
        const sx = i / (gridR + 0.6);
        const sy = (j - 2.6) / (gridR * 0.62);
        if (sx * sx + sy * sy <= 1) {
          r(half + i * P, half + j * P, P, P, 'rgba(0, 0, 0, 0.38)');
        }
      }
    }

    // Xác định hình khối đa giác gồ ghề của thiên thạch
    const inside: boolean[][] = [];
    for (let j = -gridR; j <= gridR; j++) {
      const row: boolean[] = [];
      for (let i = -gridR; i <= gridR; i++) {
        const ang = Math.atan2(j, i);
        const wobble = 0.84 + 0.14 * Math.sin(ang * 3 + ph1) + 0.09 * Math.cos(ang * 5 + ph2);
        const nx = i / (gridR * wobble);
        const ny = (j + 0.4) / (gridR * 0.86 * wobble);
        row.push(nx * nx + ny * ny <= 1);
      }
      inside.push(row);
    }

    const isIn = (gi: number, gj: number) => {
      const ri = gi + gridR;
      const rj = gj + gridR;
      return rj >= 0 && rj < inside.length && ri >= 0 && ri < inside[0].length && inside[rj][ri];
    };

    for (let j = -gridR; j <= gridR; j++) {
      for (let i = -gridR; i <= gridR; i++) {
        if (!isIn(i, j)) continue;
        const isEdge = !isIn(i - 1, j) || !isIn(i + 1, j) || !isIn(i, j - 1) || !isIn(i, j + 1);
        if (isEdge) {
          r(half + i * P, half + j * P, P, P, '#120e16');
          continue;
        }

        // Khe nứt nham thạch nóng chảy xuyên qua tảng đá
        const rx = i * Math.cos(crackAng) - j * Math.sin(crackAng);
        const ry = i * Math.sin(crackAng) + j * Math.cos(crackAng) - crackOff;
        const wave = Math.sin(rx * 0.65 + v) * 0.9;
        const distCrack = Math.abs(ry - wave);
        if (distCrack < 0.85 && Math.abs(rx) < gridR * 0.68) {
          const core = distCrack < 0.35 && Math.abs(rx) < gridR * 0.42;
          r(half + i * P, half + j * P, P, P, core ? lava[3] : lava[2]);
          continue;
        }
        if (distCrack < 1.55 && Math.abs(rx) < gridR * 0.72) {
          r(half + i * P, half + j * P, P, P, lava[0]);
          continue;
        }

        // Chiếu sáng từ trên-trái xuống khớp ánh sáng hố va chạm
        const light = 0.52 - (i * 0.045 + j * 0.065) + (rng() - 0.5) * 0.12;
        const tIdx = Math.min(tones.length - 1, Math.max(0, Math.floor(light * tones.length)));
        r(half + i * P, half + j * P, P, P, tones[tIdx]);
      }
    }

    return rec.finishRecordingAsPicture();
  });
}

let _craterAtlasImg: ReturnType<typeof Skia.Image.MakeImageFromEncoded> | undefined;
function getCraterAtlas() {
  if (_craterAtlasImg !== undefined) return _craterAtlasImg;
  try {
    const data = Skia.Data.fromBase64(CRATER_ATLAS_BASE64);
    _craterAtlasImg = Skia.Image.MakeImageFromEncoded(data);
  } catch {
    _craterAtlasImg = null;
  }
  return _craterAtlasImg;
}

/** Dựng các biến thể hố thiên thạch từ atlas `craterSheets.ts` thành SkPicture. */
function buildCraters(): SkPicture[] | null {
  const atlas = getCraterAtlas();
  if (!atlas) return null;
  return Array.from({ length: CRATER_COUNT }, (_, idx) => {
    const col = idx % CRATER_ATLAS_COLS;
    const row = Math.floor(idx / CRATER_ATLAS_COLS);
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, CRATER_CELL_W, CRATER_CELL_H));
    const src = Skia.XYWHRect(col * CRATER_CELL_W, row * CRATER_CELL_H, CRATER_CELL_W, CRATER_CELL_H);
    const dst = Skia.XYWHRect(0, 0, CRATER_CELL_W, CRATER_CELL_H);
    const paint = Skia.Paint();
    paint.setAntiAlias(false);
    canvas.drawImageRect(atlas, src, dst, paint);
    return rec.finishRecordingAsPicture();
  });
}

let _rockAtlasImg: ReturnType<typeof Skia.Image.MakeImageFromEncoded> | undefined;
function getRockAtlas() {
  if (_rockAtlasImg !== undefined) return _rockAtlasImg;
  try {
    const data = Skia.Data.fromBase64(ROCK_ATLAS_BASE64);
    _rockAtlasImg = Skia.Image.MakeImageFromEncoded(data);
  } catch {
    _rockAtlasImg = null;
  }
  return _rockAtlasImg;
}

/** Tính vị trí vẽ sprite đá (cắt đúng thân chính để bỏ pixel nhiễu ở mép ô atlas). */
function rockSpriteLayout(
  row: number,
  col: number,
  drawW: number,
  drawH: number,
  centerX: number,
  centerY: number
) {
  const [minX, minY, maxX, maxY] = ROCK_CELL_BOUNDS[row]?.[col] ?? [0, 0, ROCK_CELL_W - 1, ROCK_CELL_H - 1];
  const sx = drawW / ROCK_CELL_W;
  const sy = drawH / ROCK_CELL_H;
  const cellW = maxX - minX + 1;
  const cellH = maxY - minY + 1;
  const visW = cellW * sx;
  const visH = cellH * sy;
  return {
    src: Skia.XYWHRect(col * ROCK_CELL_W + minX, row * ROCK_CELL_H + minY, cellW, cellH),
    dst: Skia.XYWHRect(centerX - visW / 2, centerY - visH / 2, visW, visH),
  };
}

/**
 * Dựng 14 biến thể đá cùng màu (`colorIdx` trong 0..5) từ atlas `rockSheets.ts` thành SkPicture.
 * Nếu giải mã atlas thất bại thì rơi về đá pixel vẽ tay dự phòng.
 */
function buildRocks(colorIdx: number) {
  const atlas = getRockAtlas();
  const col = ((colorIdx % ROCK_ATLAS_COLS) + ROCK_ATLAS_COLS) % ROCK_ATLAS_COLS;
  if (atlas) {
    return Array.from({ length: ROCK_ATLAS_ROWS }, (_, row) => {
      const rec = Skia.PictureRecorder();
      const canvas = rec.beginRecording(Skia.XYWHRect(-4, -4, ROCK_CELL_W + 8, ROCK_CELL_H + 8));
      const layout = rockSpriteLayout(row, col, ROCK_CELL_W, ROCK_CELL_H, ROCK_CX, ROCK_CELL_H * 0.5);
      const paint = Skia.Paint();
      paint.setAntiAlias(false);
      canvas.drawImageRect(atlas, layout.src, layout.dst, paint);
      return rec.finishRecordingAsPicture();
    });
  }
  const tones = ['#4a4a46', '#5f5f5a', '#777771', '#8f8f88', '#aaa9a0'];
  return [0, 1, 2, 3, 4].map((v) =>
    record((r: RectFn) => {
      const rng = mulberry32(300 + v * 17);
      const P = 2;
      const rx = 7.6 + rng() * 0.9;
      const ry = 6.0 + rng() * 1.0;
      const cy0 = -1;
      const cell = (i: number, j: number, w: number, h: number, c: string) =>
        r(ROCK_CX + i * P, ROCK_CY + j * P, w * P, h * P, c);
      for (let j = -7; j <= 6; j++)
        for (let i = -8; i <= 8; i++)
          if ((i / rx) ** 2 + ((j - cy0) / ry) ** 2 < 1)
            cell(i, j, 1, 1, tones[Math.min(4, Math.max(0, Math.floor((1 - (i / rx + (j - cy0) / ry) * 0.4) * 2.5)))]);
    })
  );
}

/** Ghi các cụm bụi cỏ chiến thuật (B20) thành 1 SkPicture nền; chỉ ghi lại khi `sim.bushVersion` đổi. */
function buildBushes(bushes: readonly Bush[]) {
  return record((r) => {
    const P = 2;
    const snap = (v: number) => Math.round(v / P) * P;

    for (const b of bushes) {
      const rng = mulberry32(b.id * 97 + 13);
      const bx = snap(b.x);
      const by = snap(b.y);
      const phase1 = rng() * Math.PI * 2;
      const phase2 = rng() * Math.PI * 2;

      // 1. Bóng đổ nhẹ phía dưới + thảm cỏ nền hữu cơ để giữ ranh giới chiến thuật rõ ràng
      const bedR = b.r - 2;
      for (let dy = -bedR; dy <= bedR + P; dy += P) {
        for (let dx = -bedR; dx <= bedR; dx += P) {
          const ang = Math.atan2(dy, dx);
          const wobble = Math.sin(ang * 5 + phase1) * 3.5 + Math.cos(ang * 3 + phase2) * 2.5;
          const dist = Math.hypot(dx, dy);
          if (dist > bedR + wobble) {
            if (dy > bedR * 0.35 && dist <= bedR + wobble + P * 1.4 && rng() < 0.75) {
              r(bx + dx, by + dy, P, P, '#00000024');
            }
            continue;
          }
          const edge = dist > bedR + wobble - P * 1.8;
          const c = edge ? '#21591d' : rng() < 0.35 ? '#286921' : '#2f7827';
          r(bx + dx, by + dy, P, P, c);
        }
      }

      // 2. Sinh các cụm ngọn cỏ phân bố đều (sqrt) + viền mềm, sắp xếp từ trên xuống dưới
      const tufts: { tx: number; ty: number; scale: number; lit: number }[] = [];
      const count = Math.round(b.r * 0.62);
      for (let i = 0; i < count; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * (b.r * 0.86);
        const tx = snap(bx + Math.cos(ang) * rad);
        const ty = snap(by + Math.sin(ang) * rad + 2);
        const lit = -(Math.cos(ang) * 0.4 + Math.sin(ang) * 0.6) + (rng() - 0.5) * 0.4;
        tufts.push({ tx, ty, scale: 0.75 + rng() * 0.45, lit });
      }
      tufts.sort((a, c) => a.ty - c.ty);

      // 3. Vẽ từng cụm cỏ pixel (4-6 ngọn xòe nhẹ, gốc tối -> thân xanh -> ngọn sáng)
      for (const t of tufts) {
        const blades = 4 + Math.floor(rng() * 3);
        const spread = (blades - 1) * P;
        for (let bi = 0; bi < blades; bi++) {
          const ox = snap(-spread / 2 + bi * P * (0.9 + rng() * 0.3));
          const lean = ox < 0 ? -1 : ox > 0 ? 1 : rng() < 0.5 ? -1 : 1;
          const centerBoost = 1 - Math.abs(bi - (blades - 1) / 2) / blades;
          const steps = Math.max(3, Math.round((3.2 + centerBoost * 2.4 + rng() * 1.4) * t.scale));
          const isBack = bi % 2 === 0 && rng() < 0.45;

          let px = t.tx + ox;
          for (let s = 0; s < steps; s++) {
            const py = t.ty - s * P;
            if (s >= 2 && (s === steps - 1 || rng() < 0.45)) px += lean * P;
            let c: string;
            if (s === 0) c = '#1b4a17';
            else if (isBack && s < steps - 1) c = s === 1 ? '#21591d' : '#286c22';
            else if (s === steps - 1) c = t.lit > 0.15 || rng() < 0.35 ? '#72c949' : '#52b33c';
            else if (s === steps - 2 && t.lit > -0.1) c = '#4aa638';
            else c = rng() < 0.4 ? '#388e2d' : '#2e7b26';
            r(px, py, P, P, c);
          }
        }
      }
    }
  });
}

/**
 * Ghi địa hình không thể đi qua (núi, sông/hồ; terrain.ts) thành 1 SkPicture nền; chỉ ghi lại khi `sim.terrainVersion` đổi.
 * Nước vẫn vẽ bằng lưới ô 4px; núi/đá địa hình dùng sprite từ atlas (`rockSheets.ts`) cùng màu `colorIdx` nhưng random hình dạng theo từng khối tròn.
 */
function buildTerrain(blobs: readonly TerrainBlob[], colorIdx: number) {
  const atlas = getRockAtlas();
  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, WORLD.w, WORLD.h));
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  const r: RectFn = (x, y, w, h, color) => {
    paint.setColor(Skia.Color(color));
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  };

  const P = 4;
  const cols = Math.ceil(WORLD.w / P);
  const rows = Math.ceil(WORLD.h / P);
  const kind = new Uint8Array(cols * rows); // 0 trống, 1 nước, 2 núi
  const hgt = new Float32Array(cols * rows);
  for (const b of blobs) {
    const k = b.kind === 'water' ? 1 : 2;
    if (atlas && k === 2) continue; // núi vẽ bằng sprite phía dưới (đè lên nước)
    const x0 = Math.max(0, Math.floor((b.x - b.r) / P));
    const x1 = Math.min(cols - 1, Math.floor((b.x + b.r) / P));
    const y0 = Math.max(0, Math.floor((b.y - b.r) / P));
    const y1 = Math.min(rows - 1, Math.floor((b.y + b.r) / P));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const d = Math.hypot((cx + 0.5) * P - b.x, (cy + 0.5) * P - b.y);
        if (d >= b.r) continue;
        const h = 1 - d / b.r;
        const i = cy * cols + cx;
        if (kind[i] === 2 && k === 1) continue;
        if (kind[i] === 1 && k === 2) {
          kind[i] = 2;
          hgt[i] = h;
        } else if (kind[i] === 0 || h > hgt[i]) {
          kind[i] = k;
          hgt[i] = h;
        }
      }
    }
  }
  const at = (cx: number, cy: number) => (cx < 0 || cy < 0 || cx >= cols || cy >= rows ? 0 : kind[cy * cols + cx]);
  const hAt = (cx: number, cy: number, k: number) => (at(cx, cy) === k ? hgt[cy * cols + cx] : 0);
  const SNOW = ['#cbd5e1', '#e8eef5', '#ffffff'];
  const HIGH = ['#7d776b', '#a8a296', '#c9c4b8'];
  const MID = ['#5f594f', '#807a6d', '#9a9488'];
  const LOW = ['#4a453d', '#665f54', '#7a7468'];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const k = kind[cy * cols + cx];
      const x = cx * P;
      const y = cy * P;
      if (k === 0) {
        if (!atlas && at(cx - 1, cy - 1) === 2) r(x, y, P, P, '#00000026');
        continue;
      }
      const h = hgt[cy * cols + cx];
      const edge = at(cx - 1, cy) !== k || at(cx + 1, cy) !== k || at(cx, cy - 1) !== k || at(cx, cy + 1) !== k;
      const hash = (((cx * 73856093) ^ (cy * 19349663)) >>> 0) % 100;
      if (k === 1) {
        let c: string;
        if (edge) c = '#245a96';
        else if (hash < 7) c = '#7cb8ea';
        else c = h > 0.5 ? '#2a62a8' : '#3a7fc4';
        r(x, y, P, P, c);
      } else {
        if (edge) {
          r(x, y, P, P, '#2f2b26');
          continue;
        }
        const light = hAt(cx - 1, cy - 1, 2) - hAt(cx + 1, cy + 1, 2);
        const s = light > 0.06 ? 2 : light < -0.06 ? 0 : 1;
        const pal = h > 0.72 ? SNOW : h > 0.5 ? HIGH : h > 0.28 ? MID : LOW;
        r(x, y, P, P, pal[s]);
      }
    }
  }

  if (atlas) {
    const col = ((colorIdx % ROCK_ATLAS_COLS) + ROCK_ATLAS_COLS) % ROCK_ATLAS_COLS;
    const mountains = blobs.filter((b) => b.kind === 'mountain').sort((a, b) => a.y - b.y);
    const spritePaint = Skia.Paint();
    spritePaint.setAntiAlias(false);
    for (const b of mountains) {
      const seed = (Math.round(b.x * 13) ^ Math.round(b.y * 37) ^ Math.round(b.r * 53)) >>> 0;
      const rng = mulberry32(seed + 11);
      const row = Math.floor(rng() * ROCK_ATLAS_ROWS);
      const dw = b.r * 2.45;
      const dh = b.r * 1.9;
      const layout = rockSpriteLayout(row, col, dw, dh, b.x, b.y - dh * 0.04);
      canvas.drawImageRect(atlas, layout.src, layout.dst, spritePaint);
    }
  }
  return rec.finishRecordingAsPicture();
}

/** Raster hóa SkPicture tĩnh (bụi cỏ, địa hình, nền) ra SkImage 1 lần để tránh replay hàng chục nghìn lệnh drawRect mỗi khung. */
function rasterizePicture(pic: SkPicture, w = WORLD.w, h = WORLD.h): SkImage | null {
  try {
    const surface = Skia.Surface.MakeOffscreen(w, h);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color(0));
    canvas.drawPicture(pic);
    surface.flush();
    const snap = surface.makeImageSnapshot();
    // Ảnh snapshot của surface offscreen là texture GPU thuộc context riêng; Canvas chính có thể vẽ ra rỗng.
    // Chuyển sang ảnh raster (không phụ thuộc context) để chắc chắn hiển thị.
    return snap.makeNonTextureImage();
  } catch {
    return null;
  }
}

export function BattleCanvas({ sim, width, height, scaleRef, camRef, camYRef, pickedRef }: Props) {
  useRedraw(); // tự vẽ lại khi App gọi notifyRedraw (vuốt camera, zoom, tick sim)
  const scale = scaleRef.current;
  const background = useMemo(buildBackground, []);
  const bushPic = useMemo(() => buildBushes(sim.bushes), [sim.bushVersion]);
  const bushImg = useMemo(() => rasterizePicture(bushPic), [bushPic]);
  const rockColor = useMemo(() => Math.floor(mulberry32(sim.terrainVersion + 17)() * ROCK_ATLAS_COLS), [sim.terrainVersion]);
  const terrainPic = useMemo(() => buildTerrain(sim.terrain.blobs, rockColor), [sim.terrainVersion, rockColor]);
  const terrainImg = useMemo(
    () => (sim.terrain.blobs.length > 0 ? rasterizePicture(terrainPic) : null),
    [terrainPic, sim.terrain.blobs.length]
  );
  const wall = useMemo(buildWall, []);
  const craters = useMemo(buildCraters, []);
  const meteorRocks = useMemo(buildMeteorRocks, []);
  const rocks = useMemo(() => buildRocks(rockColor), [rockColor]);
  const camX = camRef.current;
  const camY = camYRef.current;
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
  // Lớp hiển thị kế hoạch đội (B16, chỉ đọc sim): dải Y yếu + mũi tên; null khi tắt công tắc hoặc chưa đội nào có kế hoạch
  const planPic = buildPlanLayer(sim, now);

  return (
    <Canvas style={{ width, height }}>
      {/* translate tính theo đơn vị thế giới (áp sau scale) -> màn hình x = (wx - camX) * scale, y = (wy - camY) * scale */}
      <Group transform={[{ scale }, { translateX: -camX }, { translateY: -camY }]}>
        <Picture picture={background} />
        {bushImg ? (
          <SkiaImage image={bushImg} x={0} y={0} width={WORLD.w} height={WORLD.h} sampling={{ filter: FilterMode.Nearest, mipmap: MipmapMode.None }} />
        ) : (
          <Picture picture={bushPic} />
        )}
        {sim.terrain.blobs.length > 0 &&
          (terrainImg ? (
            <SkiaImage image={terrainImg} x={0} y={0} width={WORLD.w} height={WORLD.h} sampling={{ filter: FilterMode.Nearest, mipmap: MipmapMode.None }} />
          ) : (
            <Picture picture={terrainPic} />
          ))}
        {sim.wallActive && <Picture picture={wall} />}
        {/* Vùng làm chậm của hố thiên thạch (B27): hố va chạm ngẫu nhiên nằm dưới đá/quân */}
        {sim.slowZones.map((z) => {
          if (z.x + z.r < viewL || z.x - z.r > viewR) return null;
          if (!craters) return null;
          const t = sim.tick / 30;
          const a = Math.min(1, Math.max(0, (t - z.bornAt) / 0.3)) * Math.min(1, Math.max(0, z.expireAt - t));
          if (a <= 0) return null;
          const craterIdx = ((z.id * 2654435761) >>> 0) % craters.length;
          const craterScale = (z.r * 2.05) / CRATER_CELL_W;
          return (
            <Group
              key={`sz-${z.id}`}
              opacity={a}
              transform={[
                { translateX: z.x },
                { translateY: z.y },
                { scale: craterScale },
                { translateX: -CRATER_CELL_W / 2 },
                { translateY: -CRATER_CELL_H / 2 },
              ]}
            >
              <Picture picture={craters[craterIdx]} />
            </Group>
          );
        })}
        {/* Chướng ngại vật ngẫu nhiên: vòng đỏ cảnh báo 0.6s rồi tảng đá pixel, mờ dần 1s cuối (chỉ dựng node khi nằm trong khung nhìn) */}
        {sim.obstacles.map((o) => {
          if (o.id < 0) return null; // id âm = địa hình, đã vẽ trong terrainPic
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
          const popScale = 0.75 + 0.25 * (1 - (1 - pop) * (1 - pop));
          if (o.isMeteor) {
            const mIdx = ((o.id * 2654435761) >>> 0) % meteorRocks.length;
            const mk = ((r * 2.2) / METEOR_ROCK_SIZE) * popScale;
            const glowPulse = 0.14 + 0.06 * Math.sin(t * 5 + o.id);
            return (
              <Group key={`ob-${o.id}`} opacity={fade}>
                <Circle cx={o.x} cy={o.y + 2} r={r * 1.25} color={`rgba(249, 115, 22, ${glowPulse})`} />
                <Group
                  transform={[
                    { translateX: o.x },
                    { translateY: o.y },
                    { scale: mk },
                    { translateX: -METEOR_ROCK_SIZE / 2 },
                    { translateY: -METEOR_ROCK_SIZE / 2 },
                  ]}
                >
                  <Picture picture={meteorRocks[mIdx]} />
                </Group>
              </Group>
            );
          }
          const k = (r / ROCK_BASE_R) * ROCK_DRAW_SCALE * popScale;
          const shapeIdx = ((o.id * 2654435761) >>> 0) % rocks.length;
          return (
            <Group
              key={`ob-${o.id}`}
              opacity={fade}
              transform={[{ translateX: o.x }, { translateY: o.y }, { scale: k }, { translateX: -ROCK_CX }, { translateY: -ROCK_CY }]}
            >
              <Picture picture={rocks[shapeIdx]} />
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
        {planPic && <Picture picture={planPic} />}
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
            const hasSafeguard = (u.safeguardRemaining ?? 0) > 0;
            const hasMega = !!u.megaTransformingUntil && nowSimSec < u.megaTransformingUntil;
            if (!hasProtect && !hasSafeguard && !hasMega && !hasSmoke) return null;
            return (
              <Group key={u.id}>
                {/* Viền xanh lá Safeguard giảm khống chế bao quanh đồng minh */}
                {hasSafeguard && (
                  <Circle
                    cx={u.x}
                    cy={u.y - 4}
                    r={drawSize * 0.58}
                    color="rgba(74, 222, 128, 0.85)"
                    style="stroke"
                    strokeWidth={2.2}
                  />
                )}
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
