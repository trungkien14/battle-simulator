# Rayquaza — Hồ sơ Nhân vật, Kỹ năng & Asset

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/*.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`. Tạo theo code: Phiên 188c.

## 1. Vai trò & Đặc điểm
- **ID:** `rayquaza` | **Cost:** 130đ / 500đ ngân sách đội | **Size:** 28 | **Màu:** `#10b981`
- **Class:** Sát thủ (chính) + Pháp sư (phụ). Chịu mọi luật của sát thủ (đi vòng rìa cụm địch rồi lao vào, chờ tín hiệu `assassinStrike` trước khi vượt tiền tuyến, ưu tiên địch lẻ). Chưa có luật riêng cho cặp này (mục B8 trong PROGRESS.md).
- **Vai trò:** Sát thủ sát thương hỗn hợp, công phép cao nhất game, có dạng Mega Rayquaza.
- **Nội tại:** Delta Stream (xem `docs/passives.md`).

---

## 2. Bảng 20 Chỉ số Chiến đấu
"Sau buff class" = Sát thủ 100% + Pháp sư 50% (tính ở `Sim.place()`); ô trống = không đổi. Cột Mega là mức thay đổi áp lên chỉ số hiện có khi tiến hóa.

| Chỉ số | units.json | Sau buff class (≈) | Khi Mega |
| :--- | :--- | :--- | :--- |
| `maxHp` | 450 | | giữ nguyên |
| `physicalAttack` | 10 | | x1.35 (làm tròn) |
| `magicAttack` | 23.3 | 24.0 | x1.35 (làm tròn) |
| `maxMana` | 100 | | |
| `armor` | 3.6 | | +3 |
| `magicDefense` | 5.2 | | +3 |
| `attackSpeed` | 0.95 | | x1.2 |
| `critRate` | 0.35 | | +0.15 |
| `critDamage` | 1.85 | 2.0 | |
| `cooldownReduction` | 0 | 0.02 | Pháp sư +2 điểm % |
| `moveSpeed` | 35.91 | 37.71 | +6 |
| `hpRegen` | 6 | | mỗi 5s |
| `manaRegen` | 15 | 15.6 | mỗi 5s |
| `armorPierce` | 0 | 0.04 | Sát thủ +4 điểm % |
| `magicPierce` / `lifeSteal` / `magicLifeSteal` | 0 | | |
| `attackRange` | 60 | | |
| `tenacity` | 0.4 | | |
| `dodge` | 0.025725 | | Né thực = `dodge` + `moveSpeed` x hệ số (xem `dodgeChance`); sát thủ chạy nhanh nên né cao hơn |

### Tiến hóa Mega Rayquaza (`updateMegaEvolution`)
- **Điều kiện:** máu <= 65% maxHp và chưa Mega. Gồng 2.0s đứng yên, miễn khống chế và miễn 100% sát thương, rồi áp bảng `MEGA_BOOSTS` ở cột trên (x1.35 công làm tròn, +3 giáp, x1.2 tốc đánh, +0.15 chí mạng, +6 tốc chạy).
- Sprite tự chuyển sang sheet Mega và cache riêng, không ghi đè dạng gốc.

---

## 3. Bộ Kỹ năng (theo thứ tự khai báo trong units.json)

### 1. Dragon Dance
- **Cơ chế:** tự buff 6s khi chưa có buff còn hiệu lực (`dragonDanceUntil`). Trong lúc buff, Dragon Ascent và Earthquake nhân công vật lý x1.45; tốc đánh và tốc chạy tăng theo `isDragonDanceActive` (combat.ts).
- **Mana / Hồi chiêu:** 55 / 10s.

### 2. Dragon Ascent
- **Điều kiện:** có địch còn sống. Nhắm địch **gần nhất toàn sân** (không bị giới hạn bởi `range: 130`).
- **Cơ chế:** bay vút lên rồi lao xuống trong 0.85s (0.49s lên + 0.36s xuống), nổ AoE 45px tại điểm đáp, hất văng 45px.
- **Sát thương:** `(công vật lý x 2.8 - giáp) + (công phép x 1.5 - kháng phép)`; khiên Protect chặn trọn, Mega gồng miễn.
- **Vùng nguy hiểm:** điền `danger` bán kính 45px tại điểm đáp trong 0.85s nên quân địch tự tránh ra (xem tactics.ts `dangerAvoidDir`). Đây là chiêu duy nhất còn dùng `danger`.
- **Mana / Hồi chiêu:** 55 / 6.5s.

### 3. Earthquake
- **Điều kiện:** có địch trong 85px (+ nửa kích thước hai bên).
- **Cơ chế:** giậm đất, chấn động bán kính 65px quanh Rayquaza: sát thương vật lý `công vật lý x 2.2 - giáp`, choáng 0.75s, làm chậm 40% trong 1.5s, hất văng 16px. Nổ ngay nên không điền `danger`.
- **Mana / Hồi chiêu:** 50 / 6s.

### 4. Dash (chiêu chung, `updateDash`)
- Rayquaza tầm 60 (< 80) được coi là cận chiến: lao tới khi máu >= 50% và địch cách xa vừa phải (chỉ khi điểm đáp an toàn); lùi thoát thân khi máu < 40%.
- **Mana / Hồi chiêu / Quãng:** 10 / 6.5s / 75px.

---

## 4. Hành vi di chuyển
- Luật sát thủ: `isAssassin` (class có 'assassin'): nhân `isolationFactor` vào điểm chọn mục tiêu (ưu tiên địch lẻ), quét tối thiểu 260px, tiến quân bằng `assassinApproachDir` (đi vòng rìa rồi lao vào).
- Trước tín hiệu `assassinStrike` của đội: không vượt tiền tuyến đồng đội + 40px (xếp đầu hàng thì lùi về tập hợp); địch áp sát <= 90px thì tự vệ.
- Rút lui hồi phục khi máu < 30% như các sát thủ khác.
- Chưa có luật "tránh lao vào giữa tuyến đầu địch" riêng cho cặp Sát thủ + Pháp sư (mục B8(4) trong PROGRESS.md).

---

## 5. Sprite Sheet & Asset
- Asset tại `assets/units/rayquaza/` (và dạng Mega); sprite sheet 8 hướng chuẩn PMD, khung hình đọc từ `AnimData.xml`.
- Chiêu Dragon Ascent có pha lên/xuống riêng (hằng `ASCENT_SPLIT` trong `src/render/sprites.ts`).
- Chân dung pixel `portrait.png` hiển thị trên thẻ chọn quân và ghost kéo thả.
- Chi tiết các lớp Hurt xem "Phụ lục HURT" trong CONTEXT.md.
