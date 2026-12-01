# CONTEXT — Battle Simulator (Expo mobile)

## Mục tiêu
Game battle simulator pixel (kiểu TABS): đặt quân 2 bên tường, bỏ tường -> AI đánh nhau.
Nhân vật data-driven (JSON), có chiêu (skill = trigger + targeting + effect), chỉnh chỉ số ngay trên client, asset pixel do AI sinh offline.

## Quyết định kiến trúc
- 3 lớp tách biệt: `src/sim` (TS thuần, không import RN/Skia) | `src/render` (Skia) | UI (`App.tsx`).
- Sim chạy fixed timestep 30 tick/s (DT=1/30), RNG seeded (mulberry32) -> replay/test được.
- Tìm địch bằng spatial hash grid (cell 32), mỗi team 1 grid, quét vòng ring mở rộng. Không so sánh từng cặp.
- Màn hình landscape. Thế giới logic 1600x360. Team 0 = nửa trái (xanh), Team 1 = nửa phải (đỏ). Dải đường đất dọc giữa (rộng 56, tâm x=800) là vùng cấm đặt quân; tường đá nằm trên dải đó, biến mất khi Start.
- Sân hiển thị FULL màn hình, scale = chiều cao màn hình / 360 (luôn thấy hết chiều cao). Chiều ngang dùng camera `camX` (ref trong App), vuốt ngang để dịch (vuốt phải = nhìn sang trái). Kéo quân sát mép màn hình (90px) thì camera tự cuộn.
- Toàn bộ UI nằm ĐÈ lên sân (lớp overlay `pointerEvents=box-none`): pill trạng thái (trái trên), minimap dải (giữa trên), nút Đặt quân + thẻ nhân vật (trái dưới), Bắt đầu/Reset (phải dưới).
- Đặt quân: bấm nút "Đặt quân" mở/đóng khay thẻ nhân vật (sinh từ units.json); giữ + kéo thẻ lên sân (PanResponder + ghost). Đội quyết định bằng vị trí thả `sideOf(x)`, không có nút chọn đội.
- Phase: placing -> fighting -> ended. Chỉ số đơn vị copy từ UnitDef lúc spawn (chuẩn bị cho override ở mốc 5).
- Render: @shopify/react-native-skia. Nền và tường ghi 1 lần vào SkPicture (Skia.PictureRecorder, antialias tắt) rồi chỉ `<Picture>`; quân vẫn là Rect khai báo. Vòng lặp requestAnimationFrame + accumulator trên JS thread.
- Không render lại App mỗi khung: `src/render/redraw.ts` (notifyRedraw + useRedraw). Vuốt camera/tick sim chỉ vẽ lại BattleCanvas + Minimap; App chỉ setState khi đổi phase, mỗi 6 tick lúc đánh, hoặc khi đặt/start/reset.
- State UI: useState + ref (cam, drag); chưa dùng Zustand (thêm khi làm Editor).
- Asset ảnh pixel: hỗ trợ cả ô vuông màu lẫn sprite sheet đa khung 8 hướng (chuẩn PMD, hiện áp dụng cho Lugia: Hover, Attack, Hurt, Shoot). Vector di chuyển được ánh xạ sang 8 hướng, khung hình render qua Skia Image + cache frame `SkPicture` theo `(defId, action, dir, frame)`. Chân dung pixel hiển thị trên thẻ chọn nhân vật.
- Hệ thống âm thanh: `expo-audio` + 7 file PCM WAV retro chiptune tự tổng hợp trong `assets/audio/`. Phát qua `src/audio/sound.ts` với throttle tiếng va chạm và nút bật/tắt âm thanh (🔊/🔇) trên UI.
- Chỉ số nhân vật: 20 thuộc tính chung trong `src/sim/stats.ts` (interface `Stats` + `DEFAULT_STATS` + `makeStats` + `STAT_INFO` tên Anh/Việt cho editor). Quy ước đơn vị ghi ngay đầu file đó (tỷ lệ = 0..1, critDamage = hệ số nhân, regen = mỗi 5s). Né đòn: tỷ lệ né thực KHÔNG lưu sẵn mà tính từ tốc chạy qua `dodgeChance` (`combat.ts`: `dodge + moveSpeed*DODGE_PER_MOVE_SPEED`, trần `DODGE_MAX`); mọi đòn mới muốn né được PHẢI gọi `tryDodge(target, rng, nowSec)` TRƯỚC `blockedByProtect` (hiện áp cho đòn thường + Muda của Dio, chiêu thức chưa né được). units.json chỉ ghi chỉ số khác mặc định; App merge bằng `makeStats` lúc load. Unit giữ bản sao `stats` để override ở mốc 5.
- Chọn mục tiêu & chướng ngại vật (sim): quân giữ mục tiêu 2.5s (`pickTarget`, điểm = khoảng cách × (0.5+0.5×%máu) × nhiễu rng) thay vì luôn `nearestEnemy`. `sim.obstacles` là thực thể sim riêng (đá tròn, cảnh báo 0.6s rồi cứng, sống 14-20s), sinh theo mixture sampling bám mật độ quân; chỉ chặn di chuyển (`collideObstacles` sau `separate()`), không chặn tia/chiêu. Mọi nhiễu lấy từ `this.rng()` (seed) nên replay vẫn xác định. `pickTarget` bỏ qua địch đang miễn 100% sát thương (`isImmune`: gồng Mega hoặc khiên Protect còn hiệu lực), chỉ đánh họ khi TẤT CẢ địch đều miễn; cơ chế miễn thương mới PHẢI thêm điều kiện vào `isImmune`.
- Hất văng luôn đi qua `Sim.knockback()` (không dịch tọa độ trực tiếp): quét đoạn đường đẩy với đá cứng, đâm đá thì dừng ở mép đá + sát thương va (5% maxHp) + choáng 0.5s. Skill mới có hất văng phải gọi hàm này.
- Giảm thương theo trạng thái nằm trong `mitigate` (`combat.ts`): Mega gồng = 0 sát thương; đang thi triển Road Roller (`chargingSkill.skillId === 'road_roller'`) = giảm 60% (`ROAD_ROLLER_DAMAGE_REDUCTION`), áp sau passive Multiscale. Giảm một phần KHÔNG vào `isImmune` (chỉ miễn 100% mới bị AI bỏ qua). Trạng thái giảm thương mới = thêm nhánh vào `mitigate`, không rải ở từng chiêu.
- Protect theo số đòn (sim): khiên 3 điểm, đòn thường trừ 1, đòn từ chiêu trừ 3. Mọi chỗ gây sát thương lên địch (kể cả chiêu mới) PHẢI gọi `blockedByProtect(target, nowSec, cost)` rồi bỏ qua sát thương/khống chế/hất văng nếu trả true (song song với `mitigate` cho Mega).
- Di chuyển cận chiến (sim): tướng `attackRange < MELEE_MAX_RANGE (30)` KHÔNG orbit/kiting; dùng 1 luật đi thẳng vào mục tiêu tới `contact = (size_a+size_b)/2 + MELEE_CONTACT_PAD`, cả lúc trong lẫn ngoài tầm (để không đổi hướng mỗi tick ở ranh giới tầm đánh). Sprite: hướng 8 chiều dùng `stableDir` (hysteresis), nhân vật đi bộ thêm vào `STEADY_POSE_DEFS` trong `sprites.ts` để tắt pose nhấp nhô/xoay.
- Di chuyển tầm xa (sim, `src/sim/rangedOrbit.ts`): tướng `attackRange >= MELEE_MAX_RANGE` khi địch đã trong tầm dùng thuần hàm `rangedMove` (orbit + kiting, không rng/không trạng thái) để đứng quanh `RANGED_HOLD_FRAC` (0.95) * reach, tức sát mép tầm nhưng không lọt ra ngoài (chốt chặn 0.985 reach). Hợp đồng: pha tiến quân trong `sim.step` PHẢI dừng đúng `reach * RANGED_HOLD_FRAC` (cùng hằng số) để hai pha khớp, không đổi hướng mỗi tick ở ranh giới. Spacing = lùi theo mức lệch khoảng cách + đẩy khỏi địch KHÁC mục tiêu (`Sim.enemyCrowdPush`, quét lưới, `CROWD_RADIUS` 56). Muốn đổi cảm giác kéo/lùi: sửa hằng số đầu `rangedOrbit.ts`, không rải logic vào `sim.ts`.
- Biến hình & Tiến hóa Mega: Unit lưu `baseStats` và cờ trạng thái (`isMega`); khi thỏa điều kiện (HP <= 65%, trước là 50%), sim kích hoạt tiến hóa tăng chỉ số và `getUnitSprite` tự động chuyển đổi khóa tra cứu sang sheet dạng tiến hóa trong `SHEETS_BY_DEF` (`charizard_mega`), lưu cache riêng biệt không ghi đè dạng gốc.
- Trình diễn căng thẳng (`src/sim/tension.ts`): lớp TRÌNH DIỄN thuần, chỉ ĐỌC sim, không dùng rng, không đổi số tick. Slow-mo = nhân `dt` đưa vào accumulator bằng `tension.timeScale` (tick vẫn cố định DT=1/30 nên replay/kết quả y hệt). Camera tự bám cặp cuối và nhạc dồn (`sound.setBgmIntensity`) đều do vòng lặp `App.tsx` đọc singleton `tension`; BattleCanvas chỉ đọc để nhấp nháy thanh máu.
- Chiêu thức (sim): mỗi chiêu = 1 file `src/sim/skills/<tên>.ts` export `SkillModule {id, tryCast, resolve?}`, đăng ký trong mảng `SKILL_MODULES` của `skills/index.ts`; chiêu chỉ nói chuyện với sim qua giao diện `SkillHost` (`skillTypes.ts`), không import class Sim. `castReadySkills` xét chiêu theo thứ tự khai báo trong units.json (chiêu đủ mana + hết hồi + `tryCast` true thì dừng). Dash (`updateDash`) và Tiến hóa Mega (`updateMegaEvolution`, bảng `MEGA_BOOSTS` theo defId) KHÔNG phải module trong BY_ID, sim gọi trực tiếp mỗi tick. Mega mới cho tướng khác = thêm mục vào `MEGA_BOOSTS` (và sheet sprite).
- Cơ chế Đóng băng Thời gian (Time Stop Domain): `sim.timeStop` lưu tọa độ tâm, bán kính `r` và thời gian hiệu lực `remaining`. Trong `sim.step(dt)`, các đơn vị nằm trong bán kính (trừ caster) được gắn `u.isTimeFrozen = true` và `continue` ngay đầu vòng lặp để ngừng di chuyển, đánh, hồi chiêu, hồi mana. Về mặt đồ họa, `sprites.ts` khóa thời gian animation `tr.frozenNow = now` giúp khung hình đứng yên tuyệt đối, đồng thời áp `frozenFilter` (ColorFilter phủ xám xanh nhạt) để nhận diện trực quan.
- Hành vi SÁT THỦ (`src/sim/assassin.ts`, `isAssassin(u)` = `u.classes` có 'assassin'; `Unit.classes` copy từ `UnitDef.classes` lúc `place()`, hiện Dio/Rayquaza/Charizard): thuần hàm, không rng/không trạng thái. `pickTarget` nhân `isolationFactor` vào điểm (ưu tiên địch lẻ) và quét tối thiểu 260px; nhánh tiến quân (dist > reach) dùng `assassinApproachDir` (đi vòng rìa cụm địch rồi lao vào) thay cho hướng mặc định. Sát thủ mới = thêm 'assassin' vào `classes` trong units.json; không sửa luật đi chung của các tướng khác.
- Vẽ thân quân có sprite (`src/render/unitLayer.ts`): bóng, vạch đội, sprite, thanh máu/mana, viền chọn của MỌI quân được ghi bằng lệnh Skia trực tiếp vào 1 `SkPicture` mỗi khung (`buildUnitLayer`), KHÔNG dựng node khai báo từng quân (cây node lớn bị React/Skia reconcile lại mỗi khung -> nghẽn JS thread khi 18 vs 18). `getUnitSprite` CHỈ được gọi trong `buildUnitLayer` (gọi 2 lần/khung làm sai `tr.m`); BattleCanvas lấy sprite qua `layer.sprites`. Hiệu ứng phủ hiếm (Protect, kén Mega, khói) vẫn khai báo trong `sim.units.map` của BattleCanvas và vẽ ĐÈ lên thân quân; thêm lớp phủ mới hiếm = thêm điều kiện vào `if (!hasProtect && ...) return null` ở đó. Tia laze + đốm lửa đánh thường (xuất hiện liên tục) được vẽ trực tiếp trong `buildUnitLayer` (`drawLaser`, `drawFireSparks`, màu rgb cache + `setAlphaf`), ngay sau thân từng quân. Thứ gì xuất hiện cho MỌI quân mỗi khung thì ghi vào `buildUnitLayer`, không thêm JSX.
- Chiến thuật chọn mục tiêu theo class (`src/sim/tactics.ts`, `targetClassFactor`, nhân vào điểm trong `Sim.pickTarget`, thuần hàm không rng): Sát thủ ưu tiên class mỏng (mage/marksman/support, x0.7 class chính, x0.85 class phụ) và né tank (x1.2); Pháp sư/Xạ thủ ưu tiên cụm đông (mỗi đồng đội của mục tiêu đứng cạnh -8%, tối đa 3); Tanker/Đấu sĩ ưu tiên kẻ đang nhắm đồng đội class mỏng hoặc máu dưới 40% (x0.75). Thứ tự áp theo class người đánh: assassin > mage/marksman > tank/fighter. Chỉnh cân bằng = sửa hằng số đầu tactics.ts; chiến thuật mới liên quan class nên thêm vào file này, không rải vào sim.ts.
- Hàng tiền tuyến/hậu tuyến (`backlineHoldDistance` trong tactics.ts, gọi ở nhánh TIẾN QUÂN `dist > reach` của `step()`): hậu tuyến = class CHÍNH mage/marksman/support (không phải sát thủ) bị chặn bước tiến khi khoảng cách tới mục tiêu <= (khoảng cách của tiền tuyến đồng đội gần mục tiêu nhất) + 40px; tiền tuyến (mỏ neo) = class CHÍNH tank/fighter không phải sát thủ (hiện chỉ Regigigas). Không còn tiền tuyến sống = đi bình thường. Giữ hàng CHỈ áp tới khi tín hiệu `assassinStrike` của đội chốt true (cùng tín hiệu với sát thủ: tiền tuyến đã giao chiến/địch tung chiêu/hết 8s/hết tiền tuyến); sau đó thả (`backlineHoldDistance`/`backlineRetreatDistance` nhận tham số `strike`), nếu không tiền tuyến chậm hay đánh địch khác xa khiến hậu tuyến đứng chờ vô hạn ngoài tầm. Chỉ dừng tại chỗ khi chạm ngưỡng (không đổi hướng); HẬU TUYẾN đã đứng NGANG/TRƯỚC tiền tuyến gần mục tiêu nhất (khoảng cách tới mục tiêu <= anchorDist) KHÔNG bị giữ và KHÔNG lùi: `holdBehindAnchor(..., freeIfAhead=true)` trả null vì họ tự là hàng đầu, cứ tiến và đánh. SÁT THỦ thì `freeIfAhead=false`: xếp đầu hàng vẫn bị giữ và LÙI về sau tiền tuyến tập hợp qua `assassinRetreatDistance` (sim.ts gộp `Math.max` với `backlineRetreatDistance` thành `over`, lùi bằng `backlineRetreatSteer`) cho tới khi có tín hiệu `assassinStrike` hoặc có địch <=90px (tự vệ). Chỉ quân đứng SAU tiền tuyến mới bị giữ ở anchorDist+40; dải hẹp anchorDist..anchorDist+20 còn lùi tối đa 20px qua `backlineRetreatDistance` (khe chống dịch trước-sau). (Phiên 178-180: trước đó hậu tuyến đặt trước tiền tuyến bị LÙI thẳng tới `hold - 20`; Phiên 178 cho cả sát thủ tự do nên sát thủ xếp đầu hàng lao vào ngay, Phiên 180 trả sát thủ về chờ/lùi tập hợp.) Hướng lùi đi qua `backlineRetreatSteer` (tactics.ts): lùi thẳng ra xa mục tiêu nhưng bị đẩy khỏi mép sân và đá cứng ở phía sau, kẹt góc thì trượt tiếp tuyến. Hậu tuyến đã TRONG tầm cố ý KHÔNG lùi (khe HOLD 0.95 → GUARD 0.985 quá hẹp). Không đụng orbit/kiting trong tầm đánh nên hợp đồng RANGED_HOLD_FRAC không bị phá.
- Che chắn / peel (`peelTarget`, `peelRetreatDir` trong tactics.ts, thuần hàm, không rng): (1) `peelTarget` gọi ĐẦU `Sim.pickTarget` (trước cả khóa 2.5s): tiền tuyến GẦN NHẤT của một hậu tuyến đang bị địch áp sát (<=70px) lao vào địch đó, giữ >= `PEEL_HOLD_SEC` (1s) qua `retargetAt`; giữ nguyên mục tiêu cũ nếu nó cũng đang áp sát (chống rung). (2) `peelRetreatDir` chỉ trả HƯỚNG rút về tiền tuyến gần nhất; sim.ts (nhánh orbit tầm xa) chỉ áp khi vị trí mới còn trong `reach * OUTER_GUARD_FRAC` (export từ rangedOrbit.ts) nên không phá hợp đồng tầm đánh. (3) Ngoài tầm (nhánh TIẾN QUÂN) cũng rút theo `peelRetreatDir`, nhưng chỉ khi vị trí mới còn >= `reach * RANGED_HOLD_FRAC` cách mục tiêu (không lọt vào vạch giữ) và bỏ qua `backlineHoldDistance`. (4) Mọi bước rút peel (trong lẫn ngoài tầm) bị chặn nếu `entersMeteorZone` (tactics.ts) = true, tức bước vào vùng thiên thạch đang cảnh báo (đệm 18px như `getMeteorAvoidanceVector`). Chưa xét né AoE của chiêu. Chỉnh cân bằng = sửa hằng số PEEL_* trong tactics.ts.
- Sát thủ chờ đúng lúc (`assassinStrikeSignal`, `assassinHoldDistance` trong tactics.ts): Sim giữ `assassinStrike: [bool,bool]` theo ĐỘI (chốt true một lần/trận, reset ở `start()`, tính đầu `step()` từ castEvents + vị trí quân) — đây là trạng thái duy nhất của chiến thuật, hàm trong tactics.ts vẫn thuần. Trước tín hiệu, sát thủ ở nhánh TIẾN QUÂN bị cắt bước theo cùng luật hậu tuyến (không vượt tiền tuyến + 40px) qua `backlineHoldDistance(...) ?? assassinHoldDistance(...)`; bị địch áp sát <=90px thì tự vệ (thôi chờ). Hướng đi vòng của `assassinApproachDir` không đổi. Chỉnh cân bằng = sửa hằng số ASSASSIN_* trong tactics.ts.
- Rút lui hồi phục (`retreatShouldStart/Continue`, `retreatDir` trong tactics.ts + `Sim.updateRetreat`): trạng thái theo TừNG QUÂN trên `Unit.retreatUntil` (đang rút đến mốc) + `retreatReadyAt` (khóa chống lặp). Vào rút khi máu <30%, ra khi máu >=50% (hysteresis) hoặc quá RETREAT_MAX_SEC (4s) hoặc hết hướng rút, rồi khóa RETREAT_LOCKOUT_SEC (6s). Không rút khi `isImmune`. Chèn trong `step()` SAU `pickTarget` (cần mục tiêu để vẫn đánh thường khi trong tầm), TRƯỚC nhánh đánh/di chuyển thường; đứng sau né thiên thạch và `castReadySkills` (nên Recover tự tung trước, không cần code riêng). Chỉnh cân bằng = sửa hằng số RETREAT_* trong tactics.ts.
- Nghỉ sau khi rút (`retreatSettled`, `RETREAT_REST_SEC` trong tactics.ts, trạng thái `Unit.retreatRestUntil`): khi hết giờ chạy hoặc đã nép xong (trong 50px quanh đồng đội, không địch <120px) mà máu còn <50%, `updateRetreat` trả vector 0 (đứng yên, vẫn đánh thường nếu mục tiêu trong tầm) tối đa 8s rồi mới khóa 6s; địch áp sát trong lúc nghỉ thì `retreatDir` khác null nên rút tiếp. Né thiên thạch vẫn ưu tiên hơn rút/nghỉ. TANKER (class CHÍNH = 'tank', hiện Regigigas) KHÔNG rút lui/nghỉ (`updateRetreat` trả null ngay): quay lưng khi đang giáp địch thì ăn đòn tầm xa mà không đánh trả, nên cứ áp sát gây sát thương (quyết định của người dùng). Sát thủ (Dio) và quân tầm xa vẫn rút + nghỉ.
- Giãn đội hình khi thiên thạch sắp rơi (`meteorSpreadFactor`, `allySpreadPush` trong tactics.ts): `Sim.step` tính `spread` 1 lần/tick (1 = bình thường co cụm; 1.6 khi có thiên thạch đang cảnh báo; tăng tuyến tính trong 1.5s trước `nextMeteorAt`) — không lưu trạng thái, chỉ đọc lịch thiên thạch của sim. Sau khi thiên thạch chạm đất hệ số co tuyến tính về 1 trong `SPREAD_RAMP_OUT_SEC` (1s, phải <= METEOR_EXPLODE_DURATION vì thiên thạch bị dọn khỏi `sim.meteors` sau đó). Dùng ở 2 nơi: nhân vào `personalSpace` của luật giãn đồng đội sẵn có ở nhánh TIẾN QUÂN; với quân TẦM XA trong tầm đánh, cộng bước `allySpreadPush` vào bước orbit/kiting, chỉ khi vị trí mới còn trong `reach*OUTER_GUARD_FRAC` (cùng hợp đồng với peel). Cận chiến trong tầm đánh không giãn. CHƯA có giãn khi AoE của chiêu. Chỉnh cân bằng = sửa hằng số SPREAD_* trong tactics.ts.

- Di chuyển combo Tanker + Đấu sĩ "ép hàng sau" (dive; `diveActive`, `diveTargetFactor`, `DIVE_*` trong tactics.ts, gọi trong `Sim.pickTarget`, thuần hàm, không rng/không trạng thái): quyết định KHÔNG thêm luật đi riêng. Khi `u` có classes = [tank, fighter] (hiện Regigigas) VÀ tuyến đầu địch yếu (không còn tiền tuyến sống, hoặc mọi tiền tuyến sống máu < `DIVE_FRONT_WEAK_FRAC` 0.4) thì điểm chọn mục tiêu nhân thêm `diveTargetFactor` (hậu tuyến x0.5, tiền tuyến x1.5) và vùng quét nới tới `DIVE_SCAN_RANGE` 420px; đường đi vẫn là luật cận chiến sẵn có (đi thẳng tới `contact`). Chỉ đánh giá lại mỗi lần chọn lại mục tiêu (2.5s) nên không rung khi máu địch qua ngưỡng. `peelTarget` vẫn ưu tiên hơn (cứu hậu tuyến đồng đội trước). Chỉnh cân bằng = sửa 4 hằng số DIVE_* đầu tactics.ts.
- Di chuyển combo Pháp sư + Tanker "đứng trụ tung chiêu" (`isPillarCaster` trong tactics.ts: classes = [mage, tank], hiện Lugia; thuần hàm, không rng/không trạng thái): quyết định KHÔNG thêm luật đi riêng mà TẮT 3 luật của pháp sư thường. (1) `isBackline` trả false -> không bị giữ/lùi sau tiền tuyến, không peel-rút (`backlineHoldDistance`, `backlineRetreatDistance`, `peelRetreatDir`, `peelTarget` đều dựa `isBackline`); (2) nhánh tầm xa trong tầm đánh của `Sim.step` (`else if (!isPillarCaster(u) || pillarShouldKite(...))`) mặc định bỏ qua orbit/kiting/giãn nên đứng yên và vẫn đánh thường; CHỈ khi mục tiêu tới gần hơn `PILLAR_KITE_DIST_FRAC` (0.6) × reach hoặc máu < `PILLAR_KITE_HP_FRAC` (0.4) (rangedOrbit.ts, thuần hàm, không hysteresis) thì chạy nguyên `rangedMove` như pháp sư thường (kite dừng ở ~0.6 reach, vẫn trong tầm nên không phá hợp đồng RANGED_HOLD_FRAC; Dash lùi của Lugia chạy song song); pha TIẾN QUÂN vẫn dừng đúng `reach * RANGED_HOLD_FRAC` nên hợp đồng hai pha không đổi; (3) `Sim.updateRetreat` trả null (không rút/nghỉ), cùng lý do với tanker chính. KHÔNG làm mỏ neo cho hậu tuyến khác (`isFrontline` vẫn chỉ nhìn class chính tank/fighter). Né thiên thạch/danger vẫn ưu tiên hơn (đứng trụ không có nghĩa đứng giữa vùng nổ). Muốn đổi: sửa `isPillarCaster` hoặc gỡ từng điểm dùng.
- Di chuyển combo Đấu sĩ + Sát thủ "đứng gần hàng đầu, nhắm hàng giữa" (`isFighterAssassin`, `fighterAssassinPlan`, `fighterAssassinTargetFactor`, `FA_*`/`FIGHTER_ASSASSIN_FRONT_LEAD` trong tactics.ts; class chính 'fighter' + phụ 'assassin', hiện Charizard; thuần hàm, không rng/không trạng thái): quyết định KHÔNG thêm luật đi riêng mà ĐỔI THAM SỐ của luật sát thủ sẵn có. (1) `assassinHoldDistance` (kéo theo `assassinRetreatDistance`) dùng offset ÂM `-FIGHTER_ASSASSIN_FRONT_LEAD` (24px) thay vì +BACKLINE_OFFSET: đứng NGANG tiền tuyến (lố trước tối đa 24px) thay vì nấp sau; vẫn thả khi có tín hiệu `assassinStrike` hoặc địch <=90px; `holdBehindAnchor` nhận thêm tham số `offset`. (2) `Sim.pickTarget`: combo bỏ `isolationFactor` và `targetClassFactor` trả 1 (không nhắm mồi mỏng/kẻ lẻ như sát thủ thuần), thay bằng `fighterAssassinTargetFactor`: HÀNG = vị trí chiếu lên trục hướng về phía địch (x với đội 0, -x với đội 1) chuẩn hóa 0..1 từ địch gần nhất tới xa nhất; hàng giữa [0.25,0.75) x0.8, hàng sau cùng (>=0.75) x1.5 (mềm: nếu chỉ có hàng sau trong tầm vẫn đánh); đội hình địch hẹp hơn `FA_MIN_DEPTH_SPREAD` (60px) thì không phân hàng. (3) Không có địch hàng giữa nào (không miễn thương) trong vùng quét (`midReachable` false) thì địch có class 'fighter' x0.8. Vẫn giữ tầm quét xa `ASSASSIN_SCAN_RANGE` và đường vòng `assassinApproachDir` của sát thủ; vẫn rút lui hồi phục như sát thủ. Số lần gọi `rng` trong `pickTarget` không đổi (replay tất định). Chỉnh cân bằng = sửa hằng số FA_* đầu tactics.ts.
- Né chủ động vùng danger của chiêu (B1, tactics.ts `dangerAvoidDir` + `entersDangerZone`, thuần hàm, không rng): `SkillCastEvent.danger` có 2 tác dụng. (1) Quân đội KHÁC đang đứng trong vùng (bán kính + size/2 + 18) thì `Sim.step` cho chạy thẳng ra xa tâm (khối ngay SAU né thiên thạch, TRƯỚC `pickTarget`, `continue` nên không đánh lúc đang chạy). (2) Mọi nhánh di chuyển CHỦ ĐỘNG đi vào vùng PHẢI kiểm `entersDangerZone` trước khi gán vị trí (hiện: bước rút lui hồi phục `rdir`, peel, lùi hậu tuyến, nhánh tiến quân, cận chiến trong tầm, orbit tầm xa); thiếu kiểm này quân chạy ra rồi bị luật tiến quân kéo lại -> rung ở biên vùng. Quân miễn 100% sát thương (`isImmune`) và quân đang tụ lực bỏ qua cả hai. Nhánh di chuyển mới = thêm kiểm `entersDangerZone`. Chạy ra chưa né đá/đồng đội/thiên thạch, chưa dùng Dash/Teleport để né.

---

## Class nhân vật (phân loại vai trò)
Dữ liệu: trường `classes` (1-2 phần tử, cái đầu = chính) trong `units.json`; kiểu `UnitClass` + tên Việt/Anh `CLASS_INFO` trong `src/sim/types.ts` (`fighter` Đấu sĩ, `assassin` Sát thủ, `tank` Tanker, `mage` Pháp sư, `marksman` Xạ thủ, `support` Hỗ trợ). Hiện KHÔNG hiển thị trên UI; chỉ class `assassin` đang được sim đọc (`isAssassin` trong assassin.ts, đã gộp ASSASSIN_DEFS vào đây), các class khác chỉ là nhãn. Nhân vật mới PHẢI khai báo `classes` (chọn theo chỉ số: HP/giáp/tenacity cao = tank; moveSpeed cao + cận chiến + crit = assassin; magicAttack cao + tầm xa = mage; phù hợp phân bổ phys/cận chiến = fighter).

| Nhân vật | Class | Lý do chính |
|---|---|---|
| Lugia | Pháp sư + Tanker | magicAtk 14, tầm 100, HP 454, mDef 8.9, tenacity 0.5 |
| Ho-oh | Pháp sư + Đấu sĩ | magicAtk 17.1, tầm 112.5, HP 454, Brave Bird cận chiến |
| Charizard | Đấu sĩ + Sát thủ | cận chiến 65, HP 342, moveSpeed 37.8 |
| Rayquaza | Sát thủ + Pháp sư | magicAtk 23.3 cao nhất, crit 0.35/1.85 |
| Regigigas | Tanker + Đấu sĩ | HP 500, armor/mDef 9, tenacity 0.75, tầm 14 |
| Dio | Sát thủ + Đấu sĩ | physAtk 13, moveSpeed 49, crit 2.0, xuyên giáp |

**Buff theo class** (`src/sim/classBuffs.ts`, bảng `CLASS_BUFFS`, hàm thuần `applyClassBuffs`): `Sim.place()` tính 1 lần rồi gán cho `hp/maxHp/maxMana/stats/baseStats` của Unit (nên Chơi lại qua `baseStats` và Mega nhân trên `u.stats` đều lấy bản đã buff). `units.json`/`UnitDef.stats` GIỮ NGUYÊN chỉ số gốc (editor chưa hiển thị phần buff). Class đầu 100%, class hai 50%; `mul` = nhân tương đối, `add` = cộng điểm % cho chỉ số tỷ lệ. Không có đánh đổi. Đổi cân bằng = sửa `CLASS_BUFFS`. Lưu ý: moveSpeed của Sát thủ cũng tăng tỉ lệ né (né tính từ moveSpeed); tenacity bị kẹp 0.85 trong `applyDebuff` (Regigigas 0.75+0.10 = chạm trần).

---

## 📋 QUY TRÌNH CHUẨN TẠO NHÂN VẬT MỚI (SOP: Profile + Sprite -> Playable Unit)

Khi người dùng cung cấp **Profile** (chỉ số, kỹ năng, vai trò) và **Sprite** (file ảnh / zip PMD / pixel art), thực hiện tuần tự 7 bước sau:

### Bước 1: Nạp Asset & Đóng gói Sprite Data
- Giải nén asset vào `assets/units/<id>/`:
  - Sprite sheet 8 hướng (`Hover-Anim.png`, `Attack-Anim.png`, `Hurt-Anim.png`, `Shoot-Anim.png`...) kèm `AnimData.xml`.
  - Icon chân dung `portrait.png` (cắt pixel 40x40 hoặc 34x34) cho thẻ bài và ghost kéo thả.
- Tạo `src/render/spriteData/<id>Sheets.ts`:
  - Chuyển sheet sang Base64 (hoặc require ảnh) và nạp metadata khung hình từ XML: `fw`, `fh`, `durations`, `hitFrame`, `totalTicks`.

### Bước 2: Cấu hình Chỉ số & Kỹ năng (`src/data/units.json`)
- Thêm định nghĩa nhân vật vào `units.json`:
  ```json
  {
    "id": "<id>",
    "name": "<Tên>",
    "color": "<Màu đặc trưng>",
    "size": 24,
    "cost": 100,
    "stats": { "maxHp": 350, "physicalAttack": 8, "magicAttack": 15, "armor": 3, "magicDefense": 6, ... },
    "skills": [
      { "id": "skill_1", "name": "Tên Chiêu", "manaCost": 40, "cooldown": 8, "range": 150, "multiplier": 1.5 }
    ]
  }
  ```
  *(Chỉ số nào thiếu, `makeStats` trong `src/sim/stats.ts` sẽ tự động điền giá trị mặc định).*

### Bước 3: Tích hợp Đồ họa 8 Hướng (`src/render/sprites.ts`)
- Khai báo `hasSprite(defId)` bao gồm `<id>`.
- Định nghĩa kích thước vẽ `spriteDrawSize(defId)`.
- Trong `getUnitSprite(u, now, allUnits)`:
  - Khóa hướng nhìn 8 hướng PMD: `angleToPmdDir(tdx, tdy, u.team)` (0: Nam, 1: ĐN, 2: Đông, 3: ĐB, 4: Bắc, 5: TB, 6: Tây, 7: TN).
  - Ưu tiên trạng thái: `hurt` (khi nhận sát thương) > `shoot`/`attack` (khi tấn công) > `hover`/`walk` (chờ/di chuyển).
  - Trả về frame SkPicture từ bộ nhớ đệm `getFramePicture`.

### Bước 4: Tích hợp Logic Kỹ năng & AI (`src/sim/sim.ts`)
- Trong vòng lặp `step()`:
  - **Trigger:** Kiểm tra đủ `u.mana >= sk.manaCost`, hồi chiêu `!u.skillCds[sk.id]` và điều kiện chiến thuật (máu thấp, địch trong tầm, hoặc bị vây quanh).
  - **Effect:**
    - Tính sát thương phép: `Math.max(1, Math.round(u.stats.magicAttack * sk.multiplier - effMDef))`.
    - Trúng đòn (MỌI chỗ trừ HP địch, kể cả chiêu mới): `target.hp -= dmg; target.hurtUntil = nowSec + 0.25; this.hitOccurred = true;` (chi tiết ở Phụ lục HURT). Hồi máu/Recover thì KHÔNG gán.
    - Khống chế: gọi `applyDebuff(target, 'stun' | 'slow', dur, val)` (tự động giảm theo `tenacity` của địch).
    - Raycast xuyên hàng: dùng `distToSegment` nếu là đòn thẳng tầm xa.
    - Đẩy lùi: dịch tọa độ kẻ địch kèm `clamp` mép map.
  - **Ghi nhận sự kiện:** `this.castEvents.push({ casterId, skillId, skillName, x1, y1, x2, y2, time, radius })`.

### Bước 5: Hiệu ứng Thị giác (VFX) & Giao diện (UI)
- `src/render/BattleCanvas.tsx`: Bắt `sim.castEvents` vẽ hiệu ứng kỹ xảo tương ứng (vòng tụ năng lượng, tia laser đa tầng, bung hạt sparks, sóng chấn động...).
- `App.tsx`:
  - Hiển thị Floating Combat Text (dòng chữ tên chiêu thức bay lên mờ dần).
  - Hiển thị `portrait.png` trên thẻ `UnitCard` và bóng ma `ghost` kéo thả.
  - Tự động kiểm tra ngân sách tuyển quân: viền ghost đỏ cảnh báo khi vượt 500đ.

### Bước 6: Âm thanh Chiến đấu (SFX)
- Nếu chiêu thức có âm thanh đặc trưng: tạo file WAV chiptune vào `assets/audio/<skillId>.wav` và đăng ký trong `src/audio/sound.ts`.
- Bắt sự kiện trong game loop của `App.tsx` để phát âm thanh đồng bộ với hoạt ảnh.

### Bước 7: Kiểm tra & Lưu tài liệu
- Chạy duy nhất: `npm run typecheck` (`tsc --noEmit`) đạt mã thoát 0.
- Tạo/cập nhật hồ sơ tại `docs/units/<id>.md` và ghi nhận vào `PROGRESS.md`.

### Phụ lục HURT — cách tạo animation trúng đòn cho nhân vật mới (bắt buộc áp dụng ở Bước 1, 3, 4)
Hurt = 4 lớp, cùng chạy khi trúng đòn. Lớp 1, 4 nằm sẵn trong sim/BattleCanvas (dùng chung, không viết lại); lớp 2, 3 nằm trong `src/render/sprites.ts`.
1. **Tín hiệu từ sim** (`sim.ts`): `tgt.hurtUntil = nowSec + 0.25` (giờ SIM = tick*dt). Hiện có ở: đánh thường, Aeroblast, Whirlwind. Chỉ dùng cho lớp 4 + lính ô vuông.
2. **Khung hurt của sprite** (`getUnitSprite`): sprite TỰ phát hiện bằng `u.hp < tr.lastHp` (UnitTrack) -> `tr.hurtUntil = now + 0.3` (giờ đồng hồ, độc lập với hurtUntil của sim, nên chiêu mới chỉ cần trừ `hp` là có hurt). Ưu tiên action: `chargingSkill` > `hurt` > `attack/shoot` > `hover`. Frame: `hurtTicks = floor(elapsed*30)`; `frameIdx = frameFromTicks(hurtTicks % meta.totalTicks, meta.durations)` với `meta = <ID>_SHEETS.hurt`; giữ nguyên hướng `tr.dir` (8 hướng PMD). Cache key `defId_hurt_dir_frame`.
3. **Pose giật** (`spritePose`): trong 0.3s, `hurtP = sin(elapsed/0.3*PI)`; `dx -= dirSign*2.5*hurtP`. Giữ vững độ nét Pixel Art: không xoay `rot` hay rung giật `dy/sx/sy` để tránh vỡ nét răng cưa.
4. **Nhuộm đỏ & Tỷ lệ chuẩn** (`BattleCanvas.tsx`): `isHurt = u.hurtUntil !== undefined && sim.tick/30 < u.hurtUntil`; bọc `<Group layer={isHurt ? hurtPaint : undefined}>` quanh `<Picture>` của sprite. `hurtPaint` là 1 Paint dùng chung (`ColorFilter.MakeBlend(rgba(239,68,68,0.8), SrcATop)`). **Lưu ý Scale**: Phải scale theo khung hình chuẩn `baseFw` (`sheets.hover.fw`) tức `drawSize / baseFw`, tuyệt đối không chia cho `fw` của từng action riêng lẻ (vì khung Hurt thường rộng hơn khung Hover, nếu chia `fw` sẽ làm nhân vật bị teo nhỏ khi bị đánh).

**Checklist khi tạo nhân vật mới:**
- Có `Hurt-Anim.png`: thêm key `hurt` vào `<ID>_SHEETS` (cùng `SheetMeta`; 8 hàng hướng x N khung; durations/totalTicks lấy từ `AnimData.xml`). Key chuẩn: `hover`, `attack`, `shoot`, `hurt`.
- Chiêu mới gây sát thương: thêm `hurtUntil = nowSec + 0.25` và `hitOccurred = true` cạnh chỗ trừ HP.
- **Bẫy 1 (làm khi có nhân vật sprite thứ 2):** `sprites.ts` đang hardcode `LUGIA_SHEETS`, `hasSprite`, `spriteDrawSize`, `spriteCells` theo `'lugia'`. Phải tổng quát thành registry `SHEETS_BY_DEF[defId]`, và đổi key `decodedImages` từ `action` thành `${defId}_${action}` (hiện chỉ theo `action` -> hai nhân vật sẽ dùng nhầm ảnh của nhau).
- **Bẫy 2:** nếu nhân vật KHÔNG có sheet hurt thì phải guard `if (SHEETS.hurt) { action='hurt'... }` (code hiện gọi thẳng `meta.totalTicks` -> crash khi `meta` undefined). Khi thiếu sheet, lớp 3 + 4 (giật + đỏ) vẫn chạy nên vẫn có hurt.
- Hành vi đã biết: bị đánh dồn dập thì `tr.hurtUntil` bị đặt lại mỗi hit -> khung hurt kẹt ở frame đầu; 0.25s (sim, tint đỏ) lệch 0.3s (sprite, khung+giật) là chủ ý nhẹ, không cần đồng bộ.

---

## Cấu trúc
- `src/sim/types.ts`, `src/sim/stats.ts`, `src/sim/rng.ts`, `src/sim/sim.ts`
- `src/data/units.json` (soldier, archer tạm; thêm quân = thêm JSON)
- `src/render/BattleCanvas.tsx`
- `src/audio/sound.ts`
- `App.tsx` (UI overlay, camera, kéo thả)

## Setup
Xem PROGRESS.md.
