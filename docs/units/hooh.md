# Ho-oh — Hồ sơ Nhân vật, Kỹ năng & Asset

## 1. Vai trò & Đặc điểm
- **Vai trò:** Siêu tướng Huyền thoại / Xạ thủ tầm xa, DPS chủ lực sát thương hỗn hợp (Vật lý & Phép) kiêm Hỏa diễm AoE diện rộng.
- **Đặc trưng:** Bộ chỉ số tấn công và công phép vượt trội, tầm đánh xa (range 75) kết hợp kiting giữ khoảng cách. Sở hữu chiêu thức Thánh Hỏa (Sacred Fire) bộc phá AoE cực lớn, Dũng Điểu (Brave Bird) càn quét phía trước, tự phục hồi (Recover) và quạt gió đẩy lùi tự vệ (Whirlwind).
- **Cảm giác / Tính cách:** Chuẩn thần điểu Phượng Hoàng tái sinh của Pokémon bản gốc.
- **Giá điểm tuyển quân (Cost):** 120đ / 500đ ngân sách đội.

---

## 2. Bảng 19/19 Chỉ số Chiến đấu

| Nhóm | Chỉ số | Giá trị | Ý nghĩa & Cơ chế trong Simulation |
| :--- | :--- | :--- | :--- |
| **Sinh tồn** | `maxHp` | 310 | Lượng máu của chim thần huyền thoại (giảm 360 -> 340 -> 310). |
| | `armor` | 3 | Giảm sát thương vật lý nhận vào: `effArmor = armor * (1 - armorPierce)`. |
| | `magicDefense` | 8 | Kháng phép: giảm sát thương kỹ năng/phép: `effMDef = magicDefense * (1 - magicPierce)`. |
| | `hpRegen` | 8 | Tái sinh 8 HP mỗi 5 giây (`(8 / 5) * dt`). |
| | `tenacity` | 0.4 | Kháng hiệu ứng 40%: giảm thời gian bị choáng hoặc làm chậm. |
| **Năng lượng** | `maxMana` | 100 | Thanh năng lượng cyan; đầy 100 mana tự kích hoạt tuyệt kỹ. |
| | `manaRegen` | 8 | Hồi phục 8 Mana mỗi 5 giây, kèm tích lũy khi ra đòn. |
| **Tấn công** | `physicalAttack` | 9 | Sát thương vật lý cơ bản (điều chỉnh từ 12 -> 9 để cân bằng với giáp 5 của Lugia). |
| | `magicAttack` | 15 | Công phép (điều chỉnh từ 16 -> 15) làm gốc tính sát thương Thánh Hỏa. |
| | `attackSpeed` | 0.95 | Tốc độ tấn công 0.95 đòn/giây (nhanh nhẹn). |
| | `attackRange` | 75 | Tầm bắn xạ thủ (xa vượt trội so với Lugia 48, áp sát tầm Cung thủ 80). |
| | `cooldownReduction`| 0.0 | Tỉ lệ giảm thời gian hồi chiêu. |
| | `armorPierce` | 0.0 | Xuyên giáp vật lý. |
| | `magicPierce` | 0.0 | Xuyên kháng phép. |
| | `critRate` | 0.0 | Tỉ lệ chí mạng. |
| | `critDamage` | 1.5 | Hệ số sát thương chí mạng. |
| | `lifeSteal` | 0.0 | Hút máu vật lý. |
| | `magicLifeSteal` | 0.0 | Hút máu phép. |
| **Cơ động** | `moveSpeed` | 32 | Tốc độ bay lướt cơ động; tự động lùi bước kiting khi địch áp sát. |

---

## 3. Hệ thống 4 Kỹ năng (Skill Engine)

Ho-oh được trang bị 4 kỹ năng tự động kích hoạt theo tình huống chiến thuật:

### 1. Sacred Fire (Thánh Hỏa)
- **Cơ chế:** Kỹ năng trấn phái độc quyền. Khóa mục tiêu xa nhất trong phạm vi 150px, tụ linh hỏa 0.25s rồi bắn luồng hỏa cầu xuyên hàng, phát nổ diện rộng bán kính 55px (AoE lớn nhất game). Kèm âm thanh SFX riêng `sacred_fire.wav` (hỏa diễm bùng nổ sống động).
- **Tác động:** Gây sát thương phép $2.4 \times magicAttack = 36$ trừ kháng phép, gây cháy khói và chớp đỏ trúng đòn cho toàn bộ kẻ địch trong vùng ảnh hưởng.
- **Mana & Cooldown:** 75 Mana (giảm từ 85), hồi chiêu 5s (giảm từ 6s).

### 2. Brave Bird (Dũng Điểu)
- **Cơ chế:** Kích hoạt khi có kẻ địch trong bán kính 90px. Ho-oh tung ra luồng sóng cánh hỏa dũng càn quét quét hình quạt về phía kẻ địch gần nhất.
- **Tác động:** Gây sát thương vật lý $1.8 \times physicalAttack = 16.2$ và hất văng đẩy lùi kẻ địch 25px. Kèm âm thanh SFX riêng `brave_bird.wav` (tiếng vỗ cánh bổ nhào xé gió và nổ xung kích).
- **Mana & Cooldown:** 80 Mana (tăng từ 60), hồi chiêu 7s (7s -> 9s -> 8s -> 7s).

### 3. Recover (Hồi Phục)
- **Cơ chế:** Tự động kích hoạt khi máu bản thân dưới 50% (`hp < maxHp * 0.5`).
- **Tác động:** Hồi tức thì 15.75% HP tối đa (`maxHp * 0.1575 ≈ 48.8 HP`; tăng 5% từ 0.15).
- **Mana & Cooldown:** 40 Mana, hồi chiêu 12s.

### 4. Whirlwind (Gió Lốc)
- **Cơ chế:** Kích hoạt tự vệ khi có kẻ địch áp sát trong phạm vi 70px.
- **Tác động:** Thổi bay toàn bộ kẻ địch văng xa 45px, làm choáng 0.5s và gây sát thương phép nhẹ $0.5 \times magicAttack$.
- **Mana & Cooldown:** 35 Mana, hồi chiêu 8s.

---

## 4. Hệ thống Hoạt ảnh Sprite Sheet 8 Hướng (PMD Standard)
- Asset chính thức tại `assets/units/hooh/`: `Hover-Anim.png`, `Attack-Anim.png`, `Shoot-Anim.png`, `Hurt-Anim.png`, `AnimData.xml`, `portrait.png`.
- Tự động khóa 8 hướng mặt xoay chuẩn PMD theo hướng địch.
- Hỗ trợ đầy đủ 4 lớp Hurt: lùi nảy pose, khung hurt, chớp đỏ `hurtPaint` Skia.
