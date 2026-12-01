# Ho-oh — Hồ sơ Nhân vật, Kỹ năng & Asset

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/*.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`. Cập nhật theo code: Phiên 188b.

## 1. Vai trò & Đặc điểm
- **ID:** `hooh` | **Cost:** 120đ / 500đ ngân sách đội | **Size:** 26
- **Class:** Pháp sư (chính) + Đấu sĩ (phụ). Hậu tuyến tầm xa (class chính mage), orbit + kiting giữ khoảng `0.95 x tầm`.
- **Vai trò:** DPS phép tầm xa, sát thương diện rộng (Sacred Fire) kèm lao cận chiến (Brave Bird).
- **Nội tại:** Resurrect (xem `docs/passives.md`).

---

## 2. Bảng 20 Chỉ số Chiến đấu
Cột "Sau buff class" là giá trị thực trong trận (Pháp sư 100% + Đấu sĩ 50%, tính ở `Sim.place()`); ô trống = không đổi.

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 454 | 468 | Đấu sĩ x1.03 |
| `physicalAttack` | 9.1 | 9.33 | Đấu sĩ x1.025; gốc của Brave Bird |
| `magicAttack` | 17.1 | 18.13 | Pháp sư x1.06; gốc của Sacred Fire |
| `maxMana` | 100 | | |
| `armor` | 3.6 | | |
| `magicDefense` | 8.9 | | |
| `attackSpeed` | 0.95 | | |
| `critRate` | 0.3 | | |
| `critDamage` | 1.5 (mặc định) | | |
| `cooldownReduction` | 0 | 0.04 | Pháp sư +4 điểm % |
| `moveSpeed` | 30.78 | | |
| `hpRegen` | 8 | | mỗi 5s |
| `manaRegen` | 14 | 15.12 | Pháp sư x1.08; mỗi 5s |
| `armorPierce` / `magicPierce` | 0 | | |
| `lifeSteal` / `magicLifeSteal` | 0 | | |
| `attackRange` | 112.5 | | Tầm xa nhất đội hình hiện tại |
| `tenacity` | 0.4 | | |
| `dodge` | 0.03405 | | Né thực = `dodge` + `moveSpeed` x hệ số (xem `dodgeChance`) |

---

## 3. Bộ Kỹ năng (theo thứ tự khai báo trong units.json)

### 1. Sacred Fire (Thánh Hỏa)
- **Điều kiện:** có địch trong 150px. Chọn địch **xa nhất** trong tầm.
- **Cơ chế:** tụ lực 0.25s, tia bay 0.16s. Trúng nếu nằm trên đường tia (bề rộng 16px) hoặc trong vùng nổ 55px tại đích. Dùng chung code tia với Aeroblast (`beam.ts`).
- **Sát thương:** `magicAttack x 2.4 - kháng phép` (xuyên phép nếu có), có hút máu phép nếu `magicLifeSteal > 0`. Gây khói cháy trên mục tiêu.
- **Mana / Hồi chiêu:** 75 / 5s. SFX: `sacred_fire.wav`.

### 2. Brave Bird (Dũng Điểu)
- **Cơ chế:** lao vật lý vào địch **gần nhất toàn sân** (không bị giới hạn bởi trường `range: 90`), dừng sát người địch sau 0.28s.
- **Tác động:** mọi địch trong 32px quanh điểm đến nhận `physicalAttack x 1.8 - giáp`, bị hất văng 38px. Ho-oh chịu recoil 25% tổng sát thương gây ra (máu tối thiểu 1, không tự giết).
- **Lưu ý hành vi:** mỗi lần tung kéo Ho-oh ra khỏi vạch orbit vào sát địch (quyết định C3 trong PROGRESS.md còn mở).
- **Mana / Hồi chiêu:** 70 / 7s. SFX: `brave_bird.wav`.

### 3. Recover
- **Điều kiện:** máu < 50%. Hồi `0.1346625 x maxHp` (≈ 13.5% máu tối đa), tức thì.
- **Mana / Hồi chiêu:** 40 / 12s.

### 4. Whirlwind
- **Điều kiện:** có ít nhất 1 địch trong 70px.
- **Tác động:** mọi địch trong 70px bị hất văng 45px, choáng 0.5s, sát thương phép `magicAttack x 0.5`.
- **Mana / Hồi chiêu:** 35 / 8s.

### 5. Dash (chiêu chung, `updateDash`)
- Tướng đánh xa nên Dash dùng để lùi: máu < 40% khi địch trong tầm + 40px, hoặc địch áp sát < 45% tầm.
- **Mana / Hồi chiêu / Quãng:** 10 / 9.5s / 75px.

---

## 4. Hành vi di chuyển
- Hậu tuyến: không vượt tiền tuyến + 40px cho tới khi có tín hiệu `assassinStrike` của đội; được peel bảo vệ khi bị địch áp sát.
- Trong tầm đánh: orbit + kiting qua `rangedMove`, giữ quanh `0.95 x tầm` (hợp đồng `RANGED_HOLD_FRAC`).
- Có rút lui hồi phục khi máu < 30% (khác Lugia/Regigigas).

---

## 5. Sprite Sheet 8 Hướng (PMD) & Asset
- Asset tại `assets/units/hooh/`: `Hover-Anim.png`, `Attack-Anim.png`, `Shoot-Anim.png`, `Hurt-Anim.png`, `AnimData.xml`, `portrait.png`.
- Hướng nhìn 8 hướng PMD theo mục tiêu; Hurt đủ 4 lớp (pose giật, khung hurt, nhuộm đỏ `hurtPaint`).
