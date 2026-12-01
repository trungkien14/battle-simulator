# ⚔ Battle Simulator (Pixel Mobile Game)

Game mô phỏng chiến trận phong cách Pixel Retro (lấy cảm hứng từ *Totally Accurate Battle Simulator* kết hợp hệ thống tướng chiến thuật chuyên sâu như *Pokémon Battlegrounds*), xây dựng trên nền tảng **React Native + Expo** và render đồ họa phần cứng bằng **Shopify React Native Skia**.

---

## 🏛 Kiến trúc Dự án (3 Lớp Tách biệt Tuyệt đối)

Dự án tuân thủ nghiêm ngặt nguyên lý phân tách trách nhiệm (Separation of Concerns):

```
┌────────────────────────────────────────────────────────┐
│                   App.tsx (Tầng UI)                    │
│   Overlay giao diện, Kéo thả PanResponder, Camera, SFX │
└───────────────┬────────────────────────┬───────────────┘
                │                        │
                ▼                        ▼
┌───────────────────────────────┐ ┌──────────────────────┐
│     src/render (Tầng Vẽ)      │ │  src/sim (Tầng Sim)  │
│  @shopify/react-native-skia   │ │  TypeScript thuần    │
│  BattleCanvas, Sprites, VFX   │ │  Fixed 30tps, Spatial│
└───────────────────────────────┘ └──────────────────────┘
```

1. **`src/sim` (Simulation Layer):**
   - Viết bằng TypeScript thuần túy, **hoàn toàn không import React, React Native hay Skia**.
   - Timestep cố định 30 tick/giây ($DT = 1/30$), thuật toán sinh số ngẫu nhiên có hạt giống (Mulberry32 PRNG) đảm bảo tính tất định (deterministic), hỗ trợ replay.
   - Tìm kiếm mục tiêu và lân cận bằng **Spatial Hash Grid** ($32 \times 32$ cell), loại bỏ vòng lặp so sánh từng cặp $O(N^2)$.
   - Hệ thống 19/19 chỉ số chiến đấu hoàn chỉnh: Máu, Giáp, Kháng phép, Năng lượng, Tốc đánh, Hồi chiêu, Chí mạng, Hút máu, Kháng hiệu ứng (`tenacity`).
2. **`src/render` (Render Layer):**
   - Tận dụng sức mạnh Skia 2D Canvas trên GPU.
   - Nền cỏ và tường đá ghi 1 lần duy nhất vào `SkPicture` (tắt antialias giữ nguyên nét pixel art).
   - Hệ thống Sprite Sheet đa khung hình 8 hướng (chuẩn PMD), cache frame thông minh theo `(defId, action, dir, frame)`.
   - Hệ thống hiệu ứng hạt & ánh sáng đa tầng: Laser beam, Starburst sparks, sóng lốc xoáy, hào quang ngọc bích, bụi linh hồn tử trận.
3. **`src/audio` (Audio Layer):**
   - Tích hợp `expo-audio` kết hợp bộ 7 file âm thanh PCM WAV 8-bit tổng hợp offline (`assets/audio/`).
   - Quản lý tập trung qua `SoundManager`, tích hợp throttle chống méo tiếng va chạm và nút chuyển đổi mute trực tiếp trên UI.

---

## 🌟 Tính năng Nổi bật

### 1. Nhân vật Huyền Thoại Lugia (PMD Standard)
- **Sprite Sheet 8 hướng chuẩn xác:** 4 bộ hoạt ảnh chuyển động mượt mà (`Hover`, `Attack`, `Hurt`, `Shoot`) khớp theo từng mili-giây từ `AnimData.xml`.
- **Định hướng thông minh:** Tự động xoay mặt khóa thẳng vào đối thủ đang giao chiến.
- **Bộ 3 Tuyệt kỹ Tự động:**
  - **Aeroblast:** Bắn tia áp lực gió laser xuyên thấu 220px, hủy diệt hàng ngũ địch khi đầy 100 mana.
  - **Recover:** Tự hồi phục 30% HP khi máu tụt xuống dưới 50%.
  - **Whirlwind:** Tạo cơn bão lốc đẩy lùi toàn bộ kẻ địch xung quanh văng 45px và gây choáng khi bị vây ráp.

### 2. Hệ thống Giữ Cự Ly (Spacing System)
- **Ally Spacing (Flocking Separation):** Các đơn vị đồng minh tự động đẩy nhẹ tách nhau, giúp đội hình tự động tản cánh cánh cung bao vây đối phương, không dồn cục một hàng.
- **Kiting Spacing:** Tướng tầm xa (Lugia, Cung thủ) tự động lùi bước giữ khoảng cách an toàn khi bị kẻ địch áp sát quá gần (< 45% tầm đánh).

### 3. Phản hồi Thị giác & Âm thanh Chiến đấu
- **Hit Flash:** Chớp sáng hào quang trắng tức thời trong 0.15s ngay khi trúng đòn.
- **Floating Combat Text:** Dòng chữ tên chiêu thức ("Aeroblast!", "Recover!", "Whirlwind!") bay lên nổi bật kèm màu nguyên tố và đổ bóng 3D.
- **Point Budget (500đ):** Hiển thị trực quan ngân sách điểm tuyển quân của hai đội; cảnh báo ghost đỏ khi vượt quá giới hạn.
- **Nút Bật/Tắt Âm thanh (🔊/🔇):** Điều khiển âm lượng ngay tại góc trên phải màn hình.

---

## 🎮 Hướng dẫn Điều khiển

- **Vuốt ngang màn hình:** Dịch chuyển góc nhìn Camera trên chiến trường rộng $1600 \times 360$.
- **Kéo quân sát mép màn hình (90px):** Camera tự động cuộn theo hướng kéo.
- **Chạm nhanh (Tap) vào thẻ quân:** Tự động xếp quân xoắn ốc quanh tâm màn hình, không trùng vị trí.
- **Giữ và Kéo thẻ quân:** Thả quân sang nửa sân bên trái cho Đội Xanh hoặc nửa sân bên phải cho Đội Đỏ.
- **Nút "Bắt đầu":** Dỡ bỏ bức tường đá ngăn cách ở giữa dải đường, kích hoạt trận chiến!
- **Nút "Reset":** Dọn sạch chiến trường, đưa trạng thái về ban đầu để dàn trận mới.

---

## 🚀 Cài đặt & Khởi chạy

Yêu cầu môi trường: **Node.js $\ge 18$**, **npm** hoặc **yarn**.

```bash
# 1. Cài đặt các gói phụ thuộc
npm install

# 2. Kiểm tra lỗi kiểu dữ liệu TypeScript
npm run typecheck

# 3. Khởi chạy ứng dụng với Expo
npm run start
```
