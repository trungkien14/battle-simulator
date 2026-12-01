# ⚔ Battle Simulator (Pixel Mobile Game)

Game mô phỏng chiến trận phong cách Pixel Retro (lấy cảm hứng từ *Totally Accurate Battle Simulator* kết hợp hệ thống tướng chiến thuật như *Pokémon Battlegrounds*), xây dựng trên **React Native + Expo** và render phần cứng bằng **Shopify React Native Skia**.

Cách chơi: đặt quân hai bên bức tường đá, bấm Bắt đầu, tường biến mất và AI tự đánh nhau. Nhân vật được định nghĩa bằng dữ liệu (JSON), có chiêu thức, nội tại, class vai trò; asset pixel được tạo offline.

> Tài liệu dự án: `CONTEXT.md` (kiến trúc + quyết định thiết kế, nguồn sự thật), `PROGRESS.md` (sổ việc + nhật ký phiên), `Learning.md` (ghi chú học DevOps/MLOps), `docs/units/<id>.md` (hồ sơ từng nhân vật).

---

## 🏛 Kiến trúc (3 lớp tách biệt)

```
┌────────────────────────────────────────────────────────┐
│                   App.tsx (Tầng UI)                    │
│   Overlay giao diện, kéo thả PanResponder, camera, SFX │
└───────────────┬────────────────────────┬───────────────┘
                │                        │
                ▼                        ▼
┌───────────────────────────────┐ ┌──────────────────────┐
│     src/render (Tầng Vẽ)      │ │  src/sim (Tầng Sim)  │
│  @shopify/react-native-skia   │ │  TypeScript thuần    │
│  BattleCanvas, Sprites, VFX   │ │  30 tick/s, seed RNG │
└───────────────────────────────┘ └──────────────────────┘
                 + src/audio (expo-audio, SFX/BGM)
```

1. **`src/sim` (mô phỏng):** TypeScript thuần, **không import React, React Native hay Skia**.
   - Timestep cố định 30 tick/s (DT = 1/30), RNG có seed (mulberry32) nên cùng seed cho cùng kết quả (tất định, replay được).
   - Tìm địch bằng **spatial hash grid** (cell 32) thay vì so sánh từng cặp.
   - 20 chỉ số chiến đấu chung (`src/sim/stats.ts`), `units.json` chỉ ghi chỉ số khác mặc định, `makeStats` điền phần còn lại.
   - Mỗi chiêu thức là một module riêng `src/sim/skills/<tên>.ts`, chỉ nói chuyện với sim qua giao diện `SkillHost`.
   - Hành vi chiến thuật là các hàm thuần trong `src/sim/tactics.ts` (không rải logic vào `sim.ts`).
2. **`src/render` (vẽ):** Skia 2D trên GPU.
   - Nền và tường ghi 1 lần vào `SkPicture`; thân quân của mọi unit ghi vào 1 `SkPicture` mỗi khung (`buildUnitLayer`) để không nghẽn JS thread khi đông quân.
   - Sprite sheet đa khung 8 hướng (chuẩn PMD), cache frame theo `(defId, action, dir, frame)`.
   - VFX từng chiêu tách thành module riêng; `App` không render lại mỗi khung (`src/render/redraw.ts`).
3. **`src/audio` (âm thanh):** `expo-audio` + file WAV chiptune tổng hợp offline trong `assets/audio/`, quản lý qua `src/audio/sound.ts` (throttle tiếng va chạm, nút bật/tắt 🔊/🔇).

---

## 🌟 Tính năng

### Nhân vật
Mỗi nhân vật khai báo `classes` (1-2 vai trò) trong `units.json`; class đầu nhận 100% buff chỉ số, class hai nhận 50% (`src/sim/classBuffs.ts`).

| Nhân vật | Class | Chiêu thức | Nội tại |
|---|---|---|---|
| Lugia | Pháp sư + Tanker | Recover, Whirlwind, Aeroblast, Dash | Multiscale: mất 2% máu = giảm 1% sát thương nhận vào (tối đa 50%) |
| Ho-oh | Pháp sư + Đấu sĩ | Sacred Fire, Brave Bird, Recover, Whirlwind, Dash | Resurrect: 1 lần/trận, hồi sinh với 30% máu khi bị hạ |
| Charizard | Đấu sĩ + Sát thủ | Dragon Dance, Flare Blitz, Dragon Claw, Protect, Dash; tiến hóa Mega Charizard X khi máu ≤ 65% | Blaze: sát thương gây ra +1% mỗi 1% máu đã mất (tối đa +30%) |
| Rayquaza | Sát thủ + Pháp sư | Dragon Dance, Dragon Ascent, Earthquake, Dash; tiến hóa Mega Rayquaza khi máu ≤ 65% | Delta Stream: mỗi đòn đánh thường chí mạng giảm 0.5s hồi mọi chiêu |
| Regigigas | Tanker + Đấu sĩ | Protect, Rock Slide, Recover | Slow Start: 8s đầu chậm -35% tốc đánh/tốc chạy, sau đó +25% công vật lý và tốc đánh |
| Dio | Sát thủ + Đấu sĩ | Time Stop (The World), Road Roller, Teleport, Dash; đòn đánh thường là Muda (đấm liên hoàn) | Vampirism: hồi ≈ 16% sát thương gây ra bằng đòn thường Muda (còn 40% mức hồi khi máu > 80%) |

Chi tiết từng chiêu và nội tại xem `docs/units/` và `docs/passives.md`; chỉ số gốc xem `src/data/units.json`.

### Chiến thuật AI (đều là hàm thuần, chỉnh cân bằng bằng hằng số đầu `tactics.ts`)
- **Chọn mục tiêu:** giữ mục tiêu 2.5s, ưu tiên theo khoảng cách, % máu và class người đánh; bỏ qua địch đang miễn 100% sát thương.
- **Tiền tuyến / hậu tuyến:** hậu tuyến (pháp sư, xạ thủ, hỗ trợ) không vượt tiền tuyến; sát thủ chờ tín hiệu ra tay.
- **Che chắn (peel):** tiền tuyến lao vào địch đang áp sát hậu tuyến đồng đội.
- **Rút lui hồi phục:** máu thấp thì rút về phía đồng đội rồi nghỉ (tanker không rút).
- **Giãn đội hình** khi thiên thạch sắp rơi; **né chủ động** vùng nguy hiểm của chiêu thức.
- **Di chuyển tầm xa:** orbit + kiting, giữ sát mép tầm đánh; cận chiến đi thẳng vào mục tiêu.

### Chiến trường
- **Thiên thạch:** rơi dày dần theo thời gian trận, sát thương tăng dần; sau 2 phút rơi 2 viên cùng lúc.
- **Chướng ngại vật:** đá tròn xuất hiện có cảnh báo, chặn di chuyển và hất văng.
- **Trình diễn căng thẳng:** slow-mo, camera bám cặp cuối, nhạc dồn dập (chỉ ảnh hưởng trình diễn, không đổi kết quả sim).
- **Né đòn, Protect theo số đòn, Time Stop** (đóng băng quân trong vùng, sprite chuyển xám xanh).

### Phản hồi thị giác & âm thanh
- **Hurt:** khung hình trúng đòn + giật nhẹ + nhuộm đỏ nhân vật.
- **Floating Combat Text:** tên chiêu thức bay lên, có chữ thông báo khi né đòn.
- **Point Budget (500đ):** hiển thị ngân sách tuyển quân hai đội, ghost đỏ khi vượt.
- **Âm thanh:** SFX riêng cho nhiều chiêu, nhạc nền, nút bật/tắt.

---

## 🎮 Điều khiển

- **Vuốt ngang màn hình:** dịch camera trên chiến trường rộng 1600 × 360.
- **Kéo quân sát mép màn hình (90px):** camera tự cuộn.
- **Nút "Đặt quân":** mở/đóng khay thẻ nhân vật. **Giữ và kéo thẻ** lên sân; đội quyết định bằng vị trí thả (nửa trái = Xanh, nửa phải = Đỏ).
- **Nút "Bắt đầu":** dỡ tường đá ở giữa, bắt đầu trận.
- **Reset / Chơi lại / Xáo trộn vị trí:** dọn sân, chơi lại đúng đội hình, hoặc xáo vị trí quân theo từng đội.

---

## 🚀 Cài đặt & khởi chạy

Yêu cầu: **Node.js ≥ 18**, **npm** hoặc **yarn**.

```bash
# 1. Cài đặt các gói phụ thuộc
npm install

# 2. Kiểm tra kiểu TypeScript (bước kiểm tra chuẩn của dự án)
npm run typecheck

# 3. Khởi chạy ứng dụng với Expo
npm run start
```

---

## 🧩 Thêm nhân vật mới

Quy trình 7 bước (nạp asset, `units.json`, sprite 8 hướng, chiêu thức, VFX/UI, SFX, typecheck + hồ sơ) nằm trong `CONTEXT.md`, mục "Quy trình chuẩn tạo nhân vật mới". Nhân vật mới **phải** khai báo `classes`.
