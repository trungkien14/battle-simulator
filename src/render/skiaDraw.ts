import { PaintStyle, Skia } from '@shopify/react-native-skia';
import type { SkColor, SkPaint } from '@shopify/react-native-skia';

/**
 * Tiện ích vẽ lệnh Skia trực tiếp (dùng chung cho unitLayer.ts và vfx/imperative.ts).
 * Skia.Color(chuỗi) phải parse chuỗi mỗi lần gọi; chỉ có vài màu cố định nên cache theo chuỗi.
 */
const colorCache = new Map<string, SkColor>();
export const col = (s: string): SkColor => {
  let c = colorCache.get(s);
  if (!c) {
    c = Skia.Color(s);
    colorCache.set(s, c);
  }
  return c;
};

/** Paint có khử răng cưa (node khai báo mặc định antialias bật). Dùng chung, đổi style/màu mỗi lệnh qua `pen`. */
let aaPaint: SkPaint | null = null;
export const getAAPaint = (): SkPaint => (aaPaint ??= Skia.Paint());

/** Đặt màu rgb (chuỗi 'r, g, b' cố định -> cache) + alpha đổi theo khung (setAlphaf, không parse chuỗi mới mỗi khung) + kiểu fill/stroke. */
export function pen(p: SkPaint, rgb: string, a: number, style: PaintStyle, width = 1) {
  p.setColor(col(`rgb(${rgb})`));
  p.setAlphaf(a < 0 ? 0 : a > 1 ? 1 : a);
  p.setStyle(style);
  if (style === PaintStyle.Stroke) p.setStrokeWidth(width);
}
