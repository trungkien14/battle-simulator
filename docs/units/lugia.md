# Lugia — Hồ sơ Nhân vật, Kỹ năng & Asset

## 1. Vai trò & Đặc điểm
- **Vai trò:** Siêu tướng Huyền thoại / Tanker phép tầm trung kiêm Hỗ trợ khống chế (Disruptor).
- **Đặc trưng:** Lượng máu khổng lồ, giáp và kháng phép vượt trội, khả năng tự hồi phục HP và năng lượng liên tục. Sở hữu đòn đánh tầm trung (range 40) và bộ chiêu thức kiểm soát giao tranh cực mạnh.
- **Giá điểm tuyển quân (Cost):** 120đ / 500đ ngân sách đội.

---

## 2. Bảng 19/19 Chỉ số Chiến đấu (Đã liên kết hoàn chỉnh vào Sim)

| Nhóm | Chỉ số | Giá trị | Ý nghĩa & Cơ chế trong Simulation |
| :--- | :--- | :--- | :--- |
| **Sinh tồn** | `maxHp` | 400 | Lượng máu cơ bản cực lớn (gấp ~6.7 lần lính thường). |
| | `armor` | 5 | Giảm sát thương vật lý nhận vào (tăng từ 4 để cân bằng với xạ thủ Ho-oh): `effArmor = armor * (1 - armorPierce)`. |
| | `magicDefense` | 8 | Kháng phép: giảm sát thương kỹ năng/phép: `effMDef = magicDefense * (1 - magicPierce)`. |
| | `hpRegen` | 10 | Hồi phục 10 HP mỗi 5 giây (`(10 / 5) * dt`). |
| | `tenacity` | 0.5 | Kháng hiệu ứng 50%: rút ngắn một nửa thời gian bị choáng (`stun`) hoặc làm chậm (`slow`). |
| **Năng lượng** | `maxMana` | 100 | Thanh năng lượng cyan hiển thị dưới thanh máu; đầy 100 mana sẽ kích hoạt tuyệt kỹ. |
| | `manaRegen` | 8 | Hồi phục 8 Mana mỗi 5 giây (`(8 / 5) * dt`), kèm +10 mana mỗi lần tung đòn đánh. |
| **Tấn công** | `physicalAttack` | 5 | Đòn đánh vật lý cận chiến khi bị áp sát (đập cánh). |
| | `magicAttack` | 16 | Sức mạnh phép thuật (tăng từ 14 lên 16) làm gốc tính sát thương cho cả 3 kỹ năng. |
| | `attackSpeed` | 0.8 | Tần suất tấn công (0.8 đòn/giây). |
| | `attackRange` | 48 | Tầm tấn công xa (tăng 20% từ 40; phóng luồng khí năng lượng khi cách xa > 22px). |
| | `cooldownReduction`| 0.0 | Tỉ lệ giảm thời gian hồi chiêu thức và hồi đòn đánh. |
| | `armorPierce` | 0.0 | Tỉ lệ xuyên giáp vật lý (0..1). |
| | `magicPierce` | 0.0 | Tỉ lệ xuyên kháng phép (0..1). |
| | `critRate` | 0.0 | Tỉ lệ đòn đánh chí mạng (0..1). |
| | `critDamage` | 1.5 | Hệ số nhân sát thương khi nổ chí mạng. |
| | `lifeSteal` | 0.0 | Hút máu vật lý theo sát thương gây ra. |
| | `magicLifeSteal` | 0.0 | Hút máu phép theo sát thương kỹ năng gây ra. |
| **Cơ động** | `moveSpeed` | 30 | Tốc độ bay lướt trên chiến trường; tự lùi bước giữ cự ly an toàn (Kiting). |

---

## 3. Hệ thống Kỹ năng Độc quyền (Skill Engine)

Lugia được trang bị 3 kỹ năng tự động kích hoạt theo tình huống chiến thuật:

### 1. Aeroblast (Tuyệt kỹ Không Gian Khí Áp)
- **Cơ chế kích hoạt:** Tự động thi triển khi đạt 90 Mana (giảm từ 100 để kịp xả nộ trước xạ thủ Ho-oh) và có kẻ địch trong tầm phóng (range 140).
- **Thuật toán nhắm & quét:** Raycast đoạn thẳng `distToSegment` vươn xa 140px + nổ bùng 50px diện rộng.
- **Tác động:** Gây sát thương phép cực lớn bằng $2.875 \times magicAttack = 46$ cho toàn bộ kẻ địch nằm trên đường đi và vùng nổ; kích hoạt chớp đỏ trúng đòn 0.25s.
- **Thị giác & Âm thanh:** Vòng khóa mục tiêu quanh chân, luồng năng lượng 3 lớp (lõi trắng 8px, hào quang xanh 22px, 2 tia xoáy năng lượng phụ tím) kết thúc bằng vụ nổ bung 6 hạt sparks; âm thanh laser siêu thanh `aeroblast.wav`.

### 2. Recover (Tái Tạo Tế Bào)
- **Cơ chế kích hoạt:** Tự động kích hoạt khi máu bản thân tụt xuống dưới 50% (`hp < maxHp * 0.5`); tiêu hao 43.75 Mana (tăng 25% từ 35); hồi chiêu 11.5s (tăng 15% từ 10s).
- **Tác động:** Hồi phục tức thì ≈ 13.66% lượng máu tối đa (`maxHp * 0.1365525 ≈ 54.6 HP`; lịch sử multiplier: 0.3 -> 0.18 -> 0.153 -> 0.13005 -> 0.1365525, lần cuối tăng 5%).
- **Thị giác & Âm thanh:** Vòng hào quang ngọc bích bành trướng cùng các hạt bụi tiên bay lên; âm thanh chuông ngọc lung linh `recover.wav`.

### 3. Whirlwind (Lốc Xoáy Bão Tố)
- **Cơ chế kích hoạt:** Kích hoạt tự vệ khi có từ $\ge 2$ kẻ địch vây quanh trong bán kính 70px; tiêu hao 40 Mana; hồi chiêu 8s.
- **Tác động:** Tạo một cơn bão lốc đẩy lùi toàn bộ kẻ địch xung quanh văng xa 45px, gây choáng 0.5s (rút ngắn theo `tenacity` của địch) và gây sát thương diện rộng $0.5 \times magicAttack$.
- **Thị giác & Âm thanh:** 2 lớp sóng lốc xoáy màu bạc quét bung ra 360 độ; âm thanh tiếng gió gầm `whirlwind.wav`.

---

## 4. Hệ thống Hoạt ảnh & Sprite Sheet 8 Hướng (PMD Standard)

Nhân vật sử dụng bộ tài nguyên Sprite chuẩn từ *Pokémon Mystery Dungeon* đặt tại `assets/units/lugia/`:
- **4 Action Sheets:**
  1. `Hover-Anim.png`: Hoạt ảnh bay lơ lửng tại chỗ với nhịp thở dao động 3D.
  2. `Attack-Anim.png`: Hoạt ảnh lao tới vỗ cánh cận chiến khi địch áp sát $\le 22$px.
  3. `Shoot-Anim.png`: Hoạt ảnh ngửa cổ giải phóng luồng khí áp khi bắn xa $> 22$px.
  4. `Hurt-Anim.png`: Hoạt ảnh trúng đòn giật mình khi mất máu.
- **Timing & Khung hình:** Đọc chính xác từng frame từ `AnimData.xml` (`durations`, `hitFrame`, `totalTicks`).
- **Định hướng 8 Hướng:** Tự động tính góc `atan2(dy, dx)` khóa thẳng vào hướng mục tiêu giao chiến (Nam, Đông Nam, Đông, Đông Bắc, Bắc, Tây Bắc, Tây, Tây Nam).
- **Bộ nhớ đệm:** Render thông qua Skia Image từ Base64 và cache khung hình `SkPicture` theo khóa `defId_action_dir_frame` đạt chuẩn 60 FPS.
- **Chân dung:** Icon Pixel 40x40 (`portrait.png`) hiển thị sắc nét trên thẻ chọn tướng và bóng ma kéo thả (`ghost`).

---

## 5. Cơ chế Cự ly & Di chuyển (Spacing System)

1. **Ally Spacing (Flocking Separation):** Các đơn vị đồng đội tự động đẩy nhẹ tách nhau khi cự ly $< 1.05 \times (size_1 + size_2)$ thông qua Spatial Hash Grid, giúp Lugia và đội quân tự động tản cánh cánh cung bao vây quân địch, không bao giờ bị dồn cục một hàng.
2. **Kiting Spacing:** Là tướng đánh xa, khi bị kẻ địch áp sát quá gần ($< 45\%$ tầm đánh), Lugia chủ động bay lùi từng bước để giữ cự ly an toàn tối ưu.
