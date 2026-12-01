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
