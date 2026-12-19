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
| Black Kyurem | Đấu sĩ + Pháp sư | Freeze Shock, Fusion Bolt, Ice Beam, Dash (3 chiêu AoE sát thương lai, 40% choáng 2s) | Chilling Aura: địch trong ~60px bị giảm 30% tốc đánh và tốc chạy (giảm theo tenacity địch) |
| Cresselia | Hỗ trợ + Pháp sư | Moonlight (hồi nhóm), Safeguard (khiên giảm khống chế), Psychic, Dash | Lunar Aura: mỗi giây hồi 0.5% máu tối đa cho bản thân và 1 đồng đội yếu máu nhất trong 90px |
| Keldeo | Xạ thủ + Đấu sĩ | Sacred Sword (tự cường hóa 6s), Secret Sword, Hydro Pump, Dash | Justice Heart: mỗi lần bị đánh +4% công vật lý, tối đa 5 tầng, hết sau 6s |

Chi tiết từng chiêu và nội tại xem `docs/units/` và `docs/passives.md`; chỉ số gốc xem `src/data/units.json`.

### Chiến thuật AI (đều là hàm thuần, chỉnh cân bằng bằng hằng số đầu `tactics.ts`)
- **Chọn mục tiêu:** giữ mục tiêu 2.5s, ưu tiên theo khoảng cách, % máu và class người đánh; bỏ qua địch đang miễn 100% sát thương.
- **Tiền tuyến / hậu tuyến:** hậu tuyến (pháp sư, xạ thủ, hỗ trợ) không vượt tiền tuyến; sát thủ chờ tín hiệu ra tay.
- **Che chắn (peel):** tiền tuyến lao vào địch đang áp sát hậu tuyến đồng đội.
- **Rút lui hồi phục:** máu dưới 30% thì rút về phía đồng đội, quay lại đánh khi máu ≥ 50% hoặc hết thời gian rút (không còn trạng thái nghỉ). Tanker và Pháp sư + Tanker (Lugia) không rút.
- **Giãn đội hình** khi thiên thạch sắp rơi; **né chủ động** vùng nguy hiểm của chiêu thức.
- **Di chuyển tầm xa:** orbit + kiting, giữ sát mép tầm đánh; cận chiến đi thẳng vào mục tiêu.
- **Kế hoạch theo đội:** mỗi đội tại một thời điểm chỉ chạy một kế hoạch: **Blitzkrieg** (đột phá dải yếu nhất của địch) hoặc **Pincer** (gọng kìm bọc sườn, trung tâm giữ trục giữa). **Defend** (đội yếu thế, có cổ chai trong địa hình) cho quân lùi về điểm thủ rồi đứng chờ, địch vào gần thì giao tranh như thường; khi địch lọt vào vùng thủ mà ta vượt trội tại chỗ thì cả đội phản công 5 giây. Nút "Kế hoạch" trên UI vẽ mũi tên/dải yếu lên sân. Ngoài ra có AI mai phục trong bụi cỏ và pha tập hợp vào bụi đầu trận.
- **Đội trưởng & Phẩm chất:** đầu trận mỗi nhóm cùng loại (≥ 2 quân) có 1 Đội trưởng (+15% máu tối đa), quân còn lại nhận 1 trong 4 phẩm chất (chỉ đổi chỉ số, theo seed nên replay vẫn tất định).

### Chiến trường
- **Thiên thạch:** rơi dày dần theo thời gian trận, sát thương tăng dần; sau 2 phút rơi 2 viên cùng lúc.
- **Chướng ngại vật:** đá tròn xuất hiện có cảnh báo, chặn di chuyển và hất văng.
- **Trình diễn căng thẳng:** camera tự bám cặp cuối, nhạc dồn dập (chỉ ảnh hưởng trình diễn, không đổi kết quả sim; slow-mo đã bỏ).
- **Nhịp trận 3 hồi:** hồi 2 (25-45s) quân chạy/đánh nhanh hơn 20% và hồi chiêu/mana nhanh hơn 25%; hồi 3 (từ 45s) sát thương gây ra tăng dần 2%/giây, tối đa +80%.
- **Địa hình & bụi cỏ:** mục "🎛 Tùy chọn" sinh núi, sông, hồ không thể đi qua (quân tự tìm đường vòng) cùng bụi cỏ để ẩn nấp; sân mặc định trống. Thiên thạch có thể phá bụi và tạo hố làm chậm. Nút "☄ Sự kiện" bật/tắt thiên thạch và đá tự sinh.
- **Bảng thống kê cuối trận:** sát thương, sát thương nhận, hồi máu từng quân, chấm điểm theo vai trò (class) và MVP mỗi đội.
- **Né đòn, Protect theo số đòn, Time Stop** (đóng băng quân trong vùng, sprite chuyển xám xanh).

### Phản hồi thị giác & âm thanh
- **Hurt:** khung hình trúng đòn + giật nhẹ + nhuộm đỏ nhân vật.
- **Floating Combat Text:** tên chiêu thức bay lên, có chữ thông báo khi né đòn.
- **Point Budget (500đ):** hiển thị ngân sách tuyển quân hai đội, ghost đỏ khi vượt.
- **Âm thanh:** SFX riêng cho nhiều chiêu, nhạc nền, nút bật/tắt.

---

## 🎮 Điều khiển

- **Vuốt màn hình:** dịch camera trên chiến trường rộng 1600 × 720 (vuốt 2 chiều, khung nhìn cao 360). **Zoom 2 ngón:** từ vừa khít màn hình (thấy trọn sân) đến 2.5 lần.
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
