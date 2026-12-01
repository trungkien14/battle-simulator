# Learning — hướng MLOps/DevOps

## Phiên 186 — giải thích "Lugia làm mỏ neo cho hậu tuyến" (không đổi code)

### 1. Cấu hình tách khỏi code (config-driven behavior)
Hành vi của Lugia/Regigigas khác nhau chỉ vì dữ liệu `classes` trong `units.json` + vài hàm thuần (`isFrontline`, `isPillarCaster`), không có `if (id === 'lugia')` rải trong sim. Đổi hành vi = đổi cấu hình hoặc 1 điểm gọi, dễ review/rollback.
Từ khóa: 12-factor app config, feature flag, config as data, GitOps.

### 2. Tái lập kết quả (reproducibility) bằng seed
Sim dùng RNG có seed (mulberry32) + bước thời gian cố định 30 tick/s nên cùng seed = cùng trận. Đây là cùng ý tưởng với tái lập thí nghiệm ML (cố định seed, version dữ liệu/mô hình) và debug sự cố bằng replay.
Từ khóa: deterministic build, random seed, experiment tracking (MLflow), reproducible pipeline.

### Câu hỏi kiểm tra (Phiên 186)
1. Nếu một ngày bạn thêm nhân vật mới vào `units.json` mà quên khai báo `classes`, bạn sẽ phát hiện lỗi này ở khâu nào của pipeline (build, test, runtime) và muốn nó bị chặn ở khâu nào?
2. Một lỗi chỉ xuất hiện ở trận của người dùng nhưng bạn không tái hiện được trên máy mình: cần lưu/log những thông tin nào (gợi ý: liên quan tới seed và phiên bản) để dựng lại đúng trận đó?

## Phiên 187 — Lugia "lai" đứng trụ + kite

### 1. Rollback bằng cấu hình (config-driven rollback / kill switch)
Hành vi mới nằm sau 2 hằng số `PILLAR_KITE_DIST_FRAC` và `PILLAR_KITE_HP_FRAC`. Đặt cả hai về 0 là quay về hành vi cũ mà không cần revert code. Đây là ý tưởng của feature flag / kill switch: tách "triển khai code" khỏi "bật tính năng", để rollback nhanh và rủi ro thấp.
Từ khóa: feature flag, kill switch, progressive delivery, canary release, rollback strategy.

### 2. Kiểm thử logic thuần ngoài môi trường thật (smoke test trước CI)
Hàm `pillarShouldKite` là hàm thuần (không rng, không trạng thái) nên chạy thử bằng script nhỏ để thấy khoảng cách hội tụ (~76 rồi dừng), thay vì chờ xem trận. Nhưng script chỉ là smoke test: bản sao logic có thể lệch code thật, nên vẫn cần `npm run typecheck` và xem trận trong CI/staging.
Từ khóa: unit test, smoke test, CI pipeline, test pyramid, staging environment.

### Câu hỏi kiểm tra (Phiên 187)
1. Nếu hằng số kite này nằm trong file cấu hình đọc lúc chạy thay vì hard-code, bạn sẽ đổi và rollback nó ở môi trường production như thế nào, và cần theo dõi chỉ số nào để biết thay đổi có gây hại không?
2. Script thử nghiệm của phiên này chạy trên bản sao logic chứ không phải code thật. Pipeline CI nên có bước nào để bắt lỗi lệch giữa bản sao và code thật?

## Phiên 188 — cập nhật readme.md (không đổi code)

### 1. Docs-as-code và tài liệu bị lệch (documentation drift)
Readme nằm trong repo cùng code nên được review/version bằng git như code. Readme cũ chỉ nói Lugia và 19 chỉ số trong khi code đã có 6 nhân vật và 20 chỉ số: đó là drift. Cách chống: có một nguồn sự thật (ở đây là CONTEXT.md), readme chỉ tóm tắt và trỏ tới nguồn đó, và cập nhật tài liệu như một bước trong quy trình release.
Từ khóa: docs as code, runbook, single source of truth, definition of done, changelog.

### 2. Lệnh cài đặt tái lập được (lockfile, `npm ci`)
Readme hướng dẫn `npm install` cho máy dev; trong CI/build server thường dùng `npm ci` để cài đúng phiên bản trong lockfile và fail nếu lockfile lệch `package.json`. Đây là nền tảng của build tái lập được, cùng tinh thần với việc ghim version dữ liệu/mô hình trong MLOps.
Từ khóa: package-lock.json, `npm ci`, reproducible build, dependency pinning, Docker layer cache.

### Câu hỏi kiểm tra (Phiên 188)
1. Làm thế nào để pipeline CI tự phát hiện readme nói "`npm run typecheck`" nhưng script đó đã bị xóa khỏi `package.json`?
2. Khác biệt giữa `npm install` và `npm ci` ảnh hưởng thế nào tới việc build lại cùng một bản release sau 6 tháng?

## Phiên 188b — cập nhật docs/units và passives.md (không đổi code)

### 1. Nguồn sự thật là dữ liệu cấu hình, tài liệu phải sinh/đối chiếu từ đó
Chỉ số thật nằm ở `units.json` (+ buff class tính lúc chạy), còn docs chép tay nên lệch (tầm 48 vs 100, Mega 50% vs 65%). Trong vận hành đây là lỗi configuration drift: giá trị khai báo khác giá trị đang chạy. Cách giảm: sinh tài liệu từ cấu hình, hoặc thêm bước CI so sánh.
Từ khóa: configuration drift, infrastructure as code, single source of truth, generated docs, schema validation.

### 2. Chuỗi giá trị hiệu lực (base config + overlay lúc chạy)
Chiều giá trị cuối cùng = `units.json` gốc, rồi buff class, rồi Mega/passive theo thời gian. Tương tự cấu hình ứng dụng: file mặc định, biến môi trường ghi đè, flag lúc chạy. Debug sự cố cần biết giá trị hiệu lực (effective config), không chỉ file gốc.
Từ khóa: config precedence, environment overrides, 12-factor config, `kubectl get -o yaml` (effective config), ConfigMap.

### Câu hỏi kiểm tra (Phiên 188b)
1. Nếu một dịch vụ chạy với giá trị khác file cấu hình trong repo, bạn cần log hay endpoint nào để xem "cấu hình đang thực sự hiệu lực" trên server?
2. Bạn sẽ thêm bước nào vào CI để phát hiện khi `units.json` đổi mà tài liệu (docs/units) chưa đổi theo?

## Phiên 188c — tạo hồ sơ Rayquaza, Dio (không đổi code)

### 1. Phiên bản hóa và tái lập kết quả (determinism trong trận)
Dio dùng `Math.random()` cho độ lệch vị trí hiệu ứng MUDA (chỉ ảnh hưởng hình ảnh), còn mọi ngẫu nhiên ảnh hưởng kết quả đi qua RNG có seed. Phân tách "ngẫu nhiên cho trình diễn" khỏi "ngẫu nhiên cho kết quả" giống việc cố định seed khi huấn luyện/đánh giá mô hình để so sánh được hai phiên bản.
Từ khóa: random seed, reproducible training, experiment tracking, A/B comparison, deterministic replay.

### 2. Giới hạn tài nguyên và giảm tải (throttle, cap)
Sim có trần `OBSTACLE_MAX`, `MAX_HEAVY_CASTS`, throttle âm thanh để không quá tải khi đông quân. Tương tự rate limit, resource limit/request trong container để một thành phần không làm sập cả dịch vụ.
Từ khóa: rate limiting, resource limits (cgroups), Kubernetes requests/limits, backpressure, load shedding.

### Câu hỏi kiểm tra (Phiên 188c)
1. Khi so sánh hai phiên bản mô hình trên cùng tập đánh giá, bạn cần cố định và ghi lại những gì để kết quả hai lần chạy so sánh được?
2. Một container vượt giới hạn bộ nhớ trên server sẽ thấy triệu chứng gì trong log/monitoring, và bạn điều tra từ đâu trước?
