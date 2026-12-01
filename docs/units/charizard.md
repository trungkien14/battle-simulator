# Charizard — Hồ sơ Nhân vật, Kỹ năng & Asset

## 1. Vai trò & Đặc điểm
- **Tên:** Charizard (Kèm dạng tiến hóa Mega Charizard X).
- **Vai trò / Lối chơi:** DPS, Sát thương dồn shock (Burst damage), công kích vũ bão với ngọn lửa và móng vuốt rồng.
- **Đặc trưng:** Bộ chỉ số tấn công vật lý và công phép cực mạnh (`physicalAttack: 7`, `magicAttack: 17`), tầm đánh cận trung (range 45). Kỹ năng Flare Blitz dash bộc phá hỏa diễm đơn mục tiêu, vuốt rồng Dragon Claw dame shock chí mạng kèm làm choáng với Star Burst Flash chuẩn 3D, múa rồng Dragon Dance gia tăng sức mạnh thần tốc, và khiên bảo vệ tuyệt đối Protect.
- **Cơ chế đặc biệt (Mega Evolution — Kén Năng Lượng Mega Stone 2 giây):** Khi lượng máu giảm xuống còn $\le 50\%$, Charizard bước vào trạng thái thức tỉnh kéo dài 2.0 giây:
  + Trong 2.0s này: Charizard được bao bọc trong Quả cầu Kén Năng Lượng Mega Stone (Cocoon Sphere) pastel đa tầng với 4 dải xoắn elip (Swirling Helix Bands) xoay quanh mặt cầu và tia sáng chiếu xuyên tâm, rung chuyển trước khi nổ.
  + Không thể bị ngắt (uninterruptible), miễn nhiễm hoàn toàn mọi hiệu ứng khống chế (choáng, làm chậm, hất văng knockback).
  + Vẫn nhận sát thương bình thường (vẫn trừ HP nếu dính đòn).
  + Hết 2.0 giây: nổ bung sóng xung kích hoành tráng, xuất hiện Biểu tượng Mega Stone DNA (Double Helix) ngũ sắc trên đỉnh đầu tỏa hào quang mặt trời, ngọn lửa xanh lam Mega Charizard X bốc cháy hai bên khóe miệng, chuyển sang dạng **Mega Charizard X** và gia tăng toàn diện chỉ số (công vật lý +35%, công phép +35%, giáp +3, kháng phép +3, tốc đánh +15%, tỉ lệ chí mạng +10%, tốc chạy +4).
- **Cảm giác / Tính cách:** Chuẩn rồng lửa dũng mãnh, hiếu chiến và uy lực của Pokémon bản gốc.

---

## 2. Bảng 19/19 Chỉ số Chiến đấu

| Nhóm | Chỉ số | Dạng Thường | Dạng Mega Charizard X ($\le 50\%$ HP) | Ý nghĩa & Cơ chế trong Simulation |
| :--- | :--- | :--- | :--- | :--- |
| **Sinh tồn** | `maxHp` | 330 | 330 | Máu cơ bản của rồng lửa dũng mãnh. |
| | `armor` | 4 | 7 (+3) | Giáp giảm sát thương vật lý nhận vào. |
| | `magicDefense` | 7 | 10 (+3) | Kháng phép giảm sát thương kỹ năng nhận vào. |
| | `hpRegen` | 4 | 4 | Hồi phục 4 HP mỗi 5 giây (`(4 / 5) * dt`). |
| | `tenacity` | 0.3 | 0.3 | Kháng hiệu ứng 30% (giảm thời gian choáng/làm chậm). |
| **Năng lượng** | `maxMana` | 100 | 100 | Thanh năng lượng tích lũy để thi triển kỹ năng. |
| | `manaRegen` | 8 | 8 | Hồi phục 8 Mana mỗi 5 giây, kèm tích lũy khi ra đòn. |
| **Tấn công** | `physicalAttack` | 7 | 9 (+35%) | Sát thương vật lý bộc phá cực cao. |
| | `magicAttack` | 17 | 23 (+35%) | Công phép cường hóa hỏa diễm. |
| | `attackSpeed` | 0.9 | 1.04 (+15%) | Tốc độ tấn công nhanh nhẹn, dồn dập. |
| | `attackRange` | 45 | 45 | Tầm cào vuốt và phun hỏa cận trung. |
| | `critRate` | 0.15 | 0.25 (+10%) | Tỉ lệ đánh chí mạng. |
| | `critDamage` | 1.75 | 1.75 | Hệ số sát thương chí mạng 175%. |
| | `cooldownReduction`| 0.0 | 0.0 | Giảm thời gian hồi chiêu. |
| | `armorPierce` | 0.0 | 0.0 | Xuyên giáp vật lý. |
| | `magicPierce` | 0.0 | 0.0 | Xuyên kháng phép. |
| | `lifeSteal` | 0.0 | 0.0 | Hút máu vật lý. |
| | `magicLifeSteal` | 0.0 | 0.0 | Hút máu phép. |
| **Cơ động** | `moveSpeed` | 31 | 35 (+4) | Tốc độ di chuyển lướt áp sát mục tiêu. |

---

## 3. Hệ thống 4 Kỹ năng (Skill Engine)

### 1. Dragon Dance (Vũ Điệu Của Rồng)
- **Cơ chế:** Kỹ năng tăng cường sức mạnh tự thân. Charizard múa võ rồng, giải phóng luồng năng lượng rồng xoáy bốc lên quanh thân trong 6 giây.
- **Tác động:** Tăng 40% sát thương đòn đánh vật lý (`physicalAttack * 1.4`), tăng 25% tốc độ tấn công và 25% tốc độ di chuyển trong suốt thời gian hiệu lực.
- **Mana & Cooldown:** 45 Mana, hồi chiêu 10s.

### 2. Flare Blitz (Hỏa Diễm Tấn Công — Đơn Mục Tiêu)
- **Cơ chế & Hiệu ứng hoạt ảnh (Chuẩn Anime):**
  + Toàn thân Pokémon được bao bọc hoàn toàn trong ngọn lửa đỏ cam rực rỡ, tạo thành hình một quả cầu lửa / viên đạn thú lửa khổng lồ với dải đuôi lửa dày đặc cuộn trào phía sau và các đốm tàn lửa bay tản ngược.
  + Lao thẳng với tốc độ cực cao vào mục tiêu trong phạm vi 1.5 tile (30px).
  + Khi va chạm: phát nổ biển lửa bùng cháy, kèm theo các vòng sóng nhiệt khổng lồ lan tỏa và luồng khói tro dày đặc cuộn bốc lên cao. Tấn công chuẩn xác **1 đơn mục tiêu gần nhất** trong vòng 1.5 tile tại điểm va chạm.
- **Tác động:** Gây sát thương hỗn hợp khủng khiếp: $2.2 \times physicalAttack + 1.2 \times magicAttack$ trừ giáp/kháng phép, hất văng mục tiêu 20px kèm khói cháy. Chịu phản phệ (recoil) 15% tổng sát thương gây ra.
- **Mana & Cooldown:** 75 Mana, hồi chiêu 6s.

### 3. Dragon Claw (Móng Vuốt Rồng — Đơn Mục Tiêu Chuẩn 3D)
- **Cơ chế & Hiệu ứng hoạt ảnh (Chuẩn Game 3D Pokémon):** 
  + Khi thi triển, bộ 3 móng vuốt rồng khổng lồ sắc lẹm màu trắng tinh viền cyan (`#22d3ee`) phát sáng chém quét dữ dội qua mục tiêu.
  + Charizard lao người về phía trước (hoạt ảnh `strike`) cào xé dứt khoát.
  + Khi trúng đích: bùng nổ **Star Burst Flash** chói lòa với 4 tia chớp sáng ngôi sao lens flare xé toạc không gian, in hằn 3 vết cào sắc lẹm sâu hoắm trên cơ thể mục tiêu và bắn tóe 8 mảnh vụn năng lượng rồng ra xung quanh.
- **Tác động:** Gây sát thương bộc phá shock dame $2.5 \times physicalAttack \times critDamage$ (100% chí mạng), làm choáng mục tiêu trong 0.4s.
- **Mana & Cooldown:** 50 Mana, hồi chiêu 4.5s.

### 4. Protect (Bảo Vệ)
- **Cơ chế:** Tự động kích hoạt khi máu xuống dưới 75% hoặc khi bị dồn sát thương. Dựng một màn chắn năng lượng hình cầu bao phủ toàn thân.
- **Tác động:** Miễn nhiễm hoàn toàn 100% với mọi loại sát thương (cả đòn đánh thường lẫn kỹ năng AoE/tia beam) trong 1.5 giây.
- **Mana & Cooldown:** 40 Mana, hồi chiêu 12s.

---

## 4. Hệ thống Sprite Sheet 8 Hướng & Tiến Hóa Mega
- **Dạng Thường:** Asset tại `assets/units/charizard/`: `Idle-Anim.png`, `Attack-Anim.png`, `Shoot-Anim.png`, `Hurt-Anim.png`, `Charge-Anim.png`, `Strike-Anim.png`, `AnimData.xml`, `portrait.png` (40x40 cắt pixel chuẩn).
- **Dạng Mega (Mega Charizard X):** Asset tại `assets/units/charizard/mega/`: Toàn bộ sprite sheet dạng Mega rồng đen lửa xanh. Tự động chuyển đổi mượt mà khi máu $\le 50\%$.

---

## 5. Âm thanh Chiến đấu Đặc trưng (Custom SFX)
- `assets/audio/mega_evolution.wav`: Tiếng rồng gầm trầm hùng khi bộc phát chuyển dạng Mega Charizard X, kết hợp hiệu ứng tụ năng lượng và hào quang ngân vang.
- `assets/audio/dragon_claw.wav`: Tiếng vuốt rồng xé gió sắc lẹm kèm tiếng bộc phá chấn động đanh thép tại điểm va chạm.
- Đăng ký bộ đệm âm thanh độc lập và kiểm soát tần suất phát (rate-limiting/throttling) trong `src/audio/sound.ts`.
