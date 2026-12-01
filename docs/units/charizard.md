# Charizard — Hồ sơ Nhân vật, Kỹ năng & Asset

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/*.ts` (đặc biệt `megaEvolution.ts`), `src/sim/passives.ts`, `src/sim/classBuffs.ts`. Cập nhật theo code: Phiên 188b.

## 1. Vai trò & Đặc điểm
- **ID:** `charizard` | **Cost:** 120đ / 500đ ngân sách đội | **Size:** 26
- **Class:** Đấu sĩ (chính) + Sát thủ (phụ) -> combo "đứng gần hàng đầu, nhắm hàng giữa" (`isFighterAssassin`, xem CONTEXT.md): đứng ngang tiền tuyến thay vì nấp sau, chấm mục tiêu theo hàng địch (hàng giữa ưu tiên).
- **Vai trò:** DPS dồn sát thương hỗn hợp vật lý + phép, cận trung (tầm 65), có dạng Mega Charizard X.
- **Nội tại:** Blaze (xem `docs/passives.md`).

---

## 2. Bảng 20 Chỉ số Chiến đấu
"Sau buff class" = Đấu sĩ 100% + Sát thủ 50% (tính ở `Sim.place()`); ô trống = không đổi. Cột Mega là mức thay đổi áp lên chỉ số hiện có khi tiến hóa.

| Chỉ số | units.json | Sau buff class (≈) | Khi Mega |
| :--- | :--- | :--- | :--- |
| `maxHp` | 342 | 363 | giữ nguyên |
| `physicalAttack` | 5.9 | 6.2 | x1.35 (làm tròn) |
| `magicAttack` | 16.9 | | x1.35 (làm tròn) |
| `maxMana` | 100 | | |
| `armor` | 3.1 | | +3 |
| `magicDefense` | 4.9 | | +3 |
| `attackSpeed` | 0.9 | | x1.15 |
| `critRate` | 0.3 | | +0.10 |
| `critDamage` | 1.75 | 1.82 | |
| `cooldownReduction` | 0 | | |
| `moveSpeed` | 37.8 | 38.75 | +4 |
| `hpRegen` | 4 | | mỗi 5s |
| `manaRegen` | 15 | | mỗi 5s |
| `armorPierce` | 0 | 0.02 | |
| `magicPierce` / `lifeSteal` / `magicLifeSteal` | 0 | | |
| `attackRange` | 65 | | |
| `tenacity` | 0.3 | | |
| `dodge` | 0.0255 | | Né thực = `dodge` + `moveSpeed` x hệ số (xem `dodgeChance`) |

### Tiến hóa Mega Charizard X (`updateMegaEvolution`)
- **Điều kiện:** máu <= **65%** maxHp (trước đây 50%) và chưa Mega.
- **Giai đoạn gồng 2.0s:** đứng yên trong kén năng lượng, hủy chiêu đang tụ lực, xóa khống chế, miễn 100% sát thương (`mitigate` trả 0). Sim bỏ qua di chuyển, đánh và tung chiêu của quân đó trong thời gian này.
- **Hết gồng:** `isMega = true`, áp bảng `MEGA_BOOSTS` ở cột trên, sprite tự chuyển sang sheet `charizard_mega` (cache riêng, không ghi đè dạng gốc).
- Rayquaza dùng cùng cơ chế với bộ số khác (xem bảng `MEGA_BOOSTS`). Tướng mới muốn có Mega = thêm mục vào bảng đó và sheet sprite.

---

## 3. Bộ Kỹ năng (theo thứ tự khai báo trong units.json)

### 1. Dragon Dance
- **Cơ chế:** tự buff 6s khi chưa có buff còn hiệu lực. Sim đọc `dragonDanceUntil` (`isDragonDanceActive`) để nhân +40% công vật lý, +25% tốc đánh và tốc chạy.
- **Mana / Hồi chiêu:** 60 / 10s.

### 2. Flare Blitz (đơn mục tiêu)
- **Điều kiện:** có địch trong 110px. Lao 0.22s vào địch gần nhất, dừng sát người.
- **Sát thương:** `(physicalAttack x 2.2 - giáp) + (magicAttack x 1.2 - kháng phép)` (công vật lý x1.4 nếu đang Dragon Dance), chọn 1 địch gần điểm va chạm nhất trong 30px, hất văng 20px. Recoil 15% sát thương gây ra (máu tối thiểu 1).
- **Mana / Hồi chiêu:** 60 / 6s.

### 3. Dragon Claw (đơn mục tiêu)
- **Điều kiện:** có địch trong 50px (+ nửa kích thước hai bên), đánh địch gần nhất.
- **Sát thương:** `physicalAttack x 2.5 x critDamage - giáp` (luôn chí mạng theo hệ số `critDamage`; công vật lý x1.4 nếu Dragon Dance), choáng 0.4s.
- **Mana / Hồi chiêu:** 50 / 6s. SFX: `dragon_claw.wav`.

### 4. Protect (khiên theo số đòn)
- **Điều kiện:** máu < 75% và chưa có khiên còn hiệu lực.
- **Cơ chế:** khiên 3 điểm: đòn thường trừ 1, đòn từ chiêu trừ 3; hết điểm hoặc quá 6s (thời hạn an toàn) thì vỡ. Đây là cơ chế `blockedByProtect`, không phải miễn thương 100% trong 1.5s như tài liệu cũ.
- **Mana / Hồi chiêu:** 65 / 12s.

### 5. Dash (chiêu chung, `updateDash`)
- Charizard (tầm 65 < 80) được coi là cận chiến: Dash lao tới khi máu >= 50% và địch cách xa vừa phải, chỉ khi điểm đáp an toàn (`engageIsSafe`); lùi thoát thân khi máu < 40%.
- **Mana / Hồi chiêu / Quãng:** 10 / 6.5s / 75px.

---

## 4. Sprite Sheet 8 Hướng & Asset
- **Dạng thường:** `assets/units/charizard/`: `Idle-Anim.png`, `Attack-Anim.png`, `Shoot-Anim.png`, `Hurt-Anim.png`, `Charge-Anim.png`, `Strike-Anim.png`, `AnimData.xml`, `portrait.png`.
- **Dạng Mega:** `assets/units/charizard/mega/` (bộ sheet Mega Charizard X), tự chuyển khi tiến hóa xong.

## 5. Âm thanh riêng
- `mega_evolution.wav` (tiến hóa), `dragon_claw.wav`; đăng ký và throttle trong `src/audio/sound.ts`.
