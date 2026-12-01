# Lugia — Hồ sơ Nhân vật, Kỹ năng & Asset

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/*.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`. Cập nhật theo code: Phiên 188b.

## 1. Vai trò & Đặc điểm
- **ID:** `lugia` | **Cost:** 120đ / 500đ ngân sách đội | **Size:** 26
- **Class:** Pháp sư (chính) + Tanker (phụ) -> combo "đứng trụ tung chiêu" (`isPillarCaster`, xem CONTEXT.md).
- **Vai trò:** Pháp sư tầm xa kiêm tanker: máu và giáp cao, tự hồi máu, đứng một chỗ bắn chiêu thay vì né liên tục.
- **Nội tại:** Multiscale (xem `docs/passives.md`).

---

## 2. Bảng 20 Chỉ số Chiến đấu
Cột "units.json" là giá trị gốc. Cột "Sau buff class" là giá trị thực dùng trong trận (Pháp sư 100% + Tanker 50%, tính 1 lần ở `Sim.place()`); ô trống = không đổi.

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 454 | 472 | Tanker x1.04 |
| `physicalAttack` | 6.3 | | Đòn đánh vật lý khi cần |
| `magicAttack` | 14 | 14.84 | Pháp sư x1.06; gốc tính sát thương chiêu |
| `maxMana` | 100 | | |
| `armor` | 6.2 | 6.45 | Tanker x1.04 |
| `magicDefense` | 8.9 | 9.26 | Tanker x1.04 |
| `attackSpeed` | 0.8 | | đòn/giây |
| `critRate` | 0.25 | | |
| `critDamage` | 1.5 (mặc định) | | |
| `cooldownReduction` | 0 | 0.04 | Pháp sư +4 điểm % |
| `moveSpeed` | 37.62 | | |
| `hpRegen` | 10 | | mỗi 5s |
| `manaRegen` | 14 | 15.12 | Pháp sư x1.08; mỗi 5s |
| `armorPierce` / `magicPierce` | 0 | | |
| `lifeSteal` / `magicLifeSteal` | 0 | | |
| `attackRange` | 100 | | Tầm xa |
| `tenacity` | 0.5 | 0.55 | Tanker +5 điểm %; trần 0.85 trong `applyDebuff` |
| `dodge` | 0.03495 | | Né thực = `dodge` + `moveSpeed` x hệ số (xem `dodgeChance`, combat.ts) |

---

## 3. Bộ Kỹ năng (theo thứ tự khai báo trong units.json)
`castReadySkills` xét theo thứ tự này: đủ mana + hết hồi + `tryCast` true thì dừng.

### 1. Recover
- **Điều kiện:** máu < 50%. Dùng tức thì, không tụ lực.
- **Tác động:** hồi `multiplier x maxHp` với multiplier 0.1167523875 (≈ 11.7% máu tối đa).
- **Mana / Hồi chiêu:** 43.75 / 11.5s.

### 2. Whirlwind
- **Điều kiện:** có ít nhất 1 địch trong 70px.
- **Tác động:** với MỌI địch trong 70px: hất văng 45px (qua `knockback`), choáng 0.5s (giảm theo `tenacity` địch), sát thương phép `magicAttack x 0.5` (trừ kháng phép qua `mitigate`). Né đòn và khiên Protect xử lý từng mục tiêu.
- **Mana / Hồi chiêu:** 40 / 8s.

### 3. Aeroblast
- **Điều kiện:** có địch trong 140px. Chọn địch **xa nhất** trong tầm.
- **Cơ chế:** tụ lực 0.35s, tia bay 0.20s. Trúng nếu nằm trên đường tia (bề rộng 14px) hoặc trong vùng nổ 50px tại đích.
- **Sát thương:** `magicAttack x 2.875 x scale - kháng phép`, với `scale = 1 + 0.008 x (% máu đã mất của Lugia)`, tối đa +80% khi máu về 0. Dùng chung code tia với Sacred Fire (`beam.ts`).
- **Mana / Hồi chiêu:** 70 / 5s.

### 4. Dash (chiêu chung, `updateDash`)
- Không nằm trong vòng chiêu chính. Lugia là tướng đánh xa nên Dash dùng để **lùi**: khi máu < 40% và địch trong tầm + 40px, hoặc khi địch áp sát < 45% tầm đánh.
- **Mana / Hồi chiêu / Quãng:** 10 / 9.5s / 75px.

---

## 4. Hành vi di chuyển (combo Pháp sư + Tanker)
- Không phải hậu tuyến: không bị giữ hàng sau tiền tuyến, không peel-rút, không rút lui hồi phục.
- Trong tầm đánh: **đứng yên đánh thường**, không orbit/kiting.
- Chỉ **kite** (chạy `rangedMove` như pháp sư thường) khi địch vào gần hơn `0.6 x tầm` hoặc máu < 40% (`pillarShouldKite`, rangedOrbit.ts). Hai hằng số `PILLAR_KITE_DIST_FRAC` / `PILLAR_KITE_HP_FRAC` = 0 là quay về đứng trụ thuần.
- Né thiên thạch và vùng `danger` của chiêu địch vẫn ưu tiên hơn đứng trụ.
- Việc xem trận để kiểm chứng hành vi kite còn nợ (A19 trong PROGRESS.md).

---

## 5. Hệ thống Sprite 8 Hướng (PMD) & Asset
- Asset tại `assets/units/lugia/`: `Hover-Anim.png`, `Attack-Anim.png`, `Shoot-Anim.png`, `Hurt-Anim.png`, `AnimData.xml`, `portrait.png` (40x40).
- Khung hình đọc từ `AnimData.xml` (`durations`, `hitFrame`, `totalTicks`); hướng nhìn ánh xạ sang 8 hướng PMD theo mục tiêu.
- Cache frame `SkPicture` theo `(defId, action, dir, frame)`; Hurt gồm 4 lớp (xem "Phụ lục HURT" trong CONTEXT.md).
- Âm thanh riêng: `aeroblast.wav`, `recover.wav`, `whirlwind.wav` (đăng ký trong `src/audio/sound.ts`).
