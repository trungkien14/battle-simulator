import { useEffect, useState } from 'react';

// Kênh vẽ lại nhẹ: canvas/minimap đăng ký ở đây, nên vuốt camera hay chạy tick chỉ vẽ lại
// các component đó, KHÔNG render lại cả App (đây là nguồn gây lag khi vuốt).
const subs = new Set<() => void>();

export const notifyRedraw = () => subs.forEach((f) => f());

export function useRedraw() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
}
