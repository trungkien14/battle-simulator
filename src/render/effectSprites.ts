import { Skia, SkImage, SkPicture } from '@shopify/react-native-skia';
import { EFFECT_SHEETS } from './spriteData/effectSheets';

const decodedEffectImages = new Map<string, SkImage | null>();
const effectPicCache = new Map<string, SkPicture>();

export function getEffectImage(name: string): SkImage | null {
  if (decodedEffectImages.has(name)) return decodedEffectImages.get(name)!;
  const meta = EFFECT_SHEETS[name];
  if (!meta || !meta.base64) {
    decodedEffectImages.set(name, null);
    return null;
  }
  try {
    const data = Skia.Data.fromBase64(meta.base64);
    const img = Skia.Image.MakeImageFromEncoded(data);
    decodedEffectImages.set(name, img);
    return img;
  } catch (e) {
    console.warn(`[effectSprites] Không thể giải mã effect '${name}':`, e);
    decodedEffectImages.set(name, null);
    return null;
  }
}

export function getEffectFramePic(
  name: string,
  frameIdx: number
): { pic: SkPicture; fw: number; fh: number } | null {
  const meta = EFFECT_SHEETS[name];
  if (!meta) return null;

  const img = getEffectImage(name);
  if (!img) return null;

  const fw = meta.frameW;
  const fh = meta.frameH;
  const count = meta.frameCount || 1;
  const f = Math.max(0, Math.min(count - 1, Math.floor(frameIdx) % count));
  const cacheKey = `${name}_${f}`;

  const hit = effectPicCache.get(cacheKey);
  if (hit) {
    return { pic: hit, fw, fh };
  }

  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, fw, fh));
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  canvas.drawImageRect(
    img,
    Skia.XYWHRect(f * fw, 0, fw, fh),
    Skia.XYWHRect(0, 0, fw, fh),
    paint
  );
  const pic = rec.finishRecordingAsPicture();
  effectPicCache.set(cacheKey, pic);
  return { pic, fw, fh };
}
