# Báo cáo & Minh chứng 8 tiêu chí Microservices — Dự án Gặp (3 Services + API Gateway)

## 1. Nghiệp vụ (Đủ 9 nhóm chức năng & Quy tắc nghiệp vụ cốt lõi)
- **Bài toán**: Ứng dụng hẹn hò **Gặp** cho người dùng trưởng thành (≥ 18 tuổi), phủ đủ **9 nhóm chức năng**: **Xác thực, Hồ sơ, Media, Preferences, Location, Discovery, Matching, Chat, Safety (Unmatch, Block, Report)**.
- **Quy tắc nghiệp vụ cốt lõi (trả 4xx có ý nghĩa)**:
  1. **Độ tuổi**: Từ 18 đến 100 tuổi (`422 UNDERAGE_OR_INVALID_AGE`).
  2. **Hồ sơ tối thiểu**: Đủ `displayName` (≥ 2 ký tự), `gender`, `bio` (≥ 5 ký tự) (`400 PROFILE_INCOMPLETE`).
  3. **Media**: Chỉ nhận PNG/JPEG/WebP (`422 MEDIA_UNSUPPORTED`), tối đa 10 MB (`413 UPLOAD_TOO_LARGE`), tối đa 9 ảnh (`422 MEDIA_LIMIT`).
  4. **Preferences**: `minAge >= 18`, `minAge <= maxAge` (`422 AGE_RANGE_INVALID`), `minHeightCm <= maxHeightCm` (`422 HEIGHT_RANGE_INVALID`).
  5. **Location**: Chia sẻ vị trí theo `consent`, không trả tọa độ GPS gốc của đối phương trong Discovery (`400 INVALID_LOCATION`).
  6. **Matching**: Không tự Like/Pass (`400 SELF_SWIPE`); Mutual Like tạo đúng 1 Match duy nhất theo `pairId`.
  7. **Chat & Idempotency**: Chỉ thành viên trong Match mới đọc/gửi tin (`403 NOT_IN_MATCH`); trùng `clientMessageId` + cùng nội dung trả lại tin cũ (`200`), khác nội dung trả `409 MESSAGE_RETRY_CONFLICT`.
  8. **Safety**: Không tự Block/Report (`400 SELF_BLOCK`, `400 SELF_REPORT`); Unmatch/Block thu hồi quyền phòng chat (`409 INTERACTION_BLOCKED`).

## 2. Phân rã service (3 service nghiệp vụ + 1 API Gateway — vượt mức tối thiểu 2 service của nhóm 2 người)
| Thành phần | Port | Nhóm chức năng đảm nhiệm | Dữ liệu riêng (Docker Volume) |
|---|---|---|---|
| **`api-gateway`** | `8080` | Điểm vào duy nhất: định tuyến, JWT HS256, Rate limit, CORS, `X-Request-Id` | Không lưu DB |
| **`profile-service`** | `3001` | **Xác thực, Hồ sơ, Media, Preferences, Location** | `profile_data` (`/app/data/profile-db.json`) |
| **`matching-service`** | `3002` | **Discovery, Matching (Saga), Safety (Unmatch, Block, Report)** | `matching_data` (`/app/data/matching-db.json`) |
| **`chat-service`** | `3003` | **Chat** (tin nhắn, chống trùng `clientMessageId`, đánh dấu đã đọc, thu hồi phòng chat) | `chat_data` (`/app/data/chat-db.json`) |

## 3. API REST và OpenAPI riêng từng service
- `profile-service`: [services/profile-service/openapi.yaml](../../services/profile-service/openapi.yaml)
- `matching-service`: [services/matching-service/openapi.yaml](../../services/matching-service/openapi.yaml)
- `chat-service`: [services/chat-service/openapi.yaml](../../services/chat-service/openapi.yaml)

## 4. API Gateway
- Mã nguồn: [services/api-gateway/src/server.mjs](../../services/api-gateway/src/server.mjs)
- Chỉ định tuyến & áp chính sách (JWT HS256, Rate Limit `120 req/60s/IP`, CORS, `X-Request-Id`, chặn route nội bộ `/v1/internal/*` → `403`); không chứa luật nghiệp vụ.

## 5. Giao tiếp liên service tin cậy
- Cài đặt tại [services/matching-service/src/http-client.mjs](../../services/matching-service/src/http-client.mjs):
  - URL lấy từ biến môi trường: `PROFILE_SERVICE_URL`, `MATCHING_SERVICE_URL`, `CHAT_SERVICE_URL`.
  - Timeout `2000ms` (`INTER_SERVICE_TIMEOUT_MS`), Retry tối đa `2` lần (`backoff 150ms * attempt`), **không retry lỗi nghiệp vụ `4xx`**.
  - Phân biệt `4xx` nghiệp vụ với `503 UPSTREAM_UNAVAILABLE` / `504 UPSTREAM_TIMEOUT` / `503 CIRCUIT_OPEN`.
  - Cả 4 container đều có `GET /health`.

## 6. Luồng nhiều bước (Saga qua 3 service)
1. **Luồng tạo Match (`POST /v1/swipes`)**: `matching-service` → `profile-service` (xác minh hồ sơ) → `matching-service` (lưu Swipe & tạo Match) → `profile-service` (cập nhật `match-stats`) → `chat-service` (khởi tạo phòng chat).
   - Lỗi chắc chắn (`422`/`503`): **Hoàn tác theo thứ tự ngược** (`delete_match` → `revert_swipe`, `sagaStatus: "ROLLED_BACK"`).
   - Timeout (`504`): Giữ trạng thái **`PENDING`** (`202 Accepted`) để đối soát sau.
2. **Luồng Block xuyên dịch vụ (`POST /v1/safety/blocks`)**: `matching-service` ghi Block + kết thúc Match → gọi `chat-service` thu hồi phòng chat (`POST /v1/internal/rooms/:matchId/revoke`). Nếu `chat-service` lỗi/tắt → giữ Block & đánh dấu **`PENDING_REVOKE`** (`202 Accepted`).

## 7. Container
- 4 `Dockerfile` độc lập (`node:24-alpine`) cho `api-gateway`, `profile-service`, `matching-service`, `chat-service` và [docker-compose.yml](../../docker-compose.yml).
- Chạy cả hệ thống bằng 1 lệnh: `docker compose up --build`.

## 8. Kiểm thử & Số liệu thử nghiệm lỗi thực tế
- **Postman Collection (18 requests phủ đủ 9 nhóm chức năng)**: [postman/gap-microservices.postman_collection.json](../../postman/gap-microservices.postman_collection.json)
- **Kết quả chạy tự động** (`node services/test-microservices.mjs`, `TIMEOUT=1000ms`, `RETRIES=2`, `THRESHOLD=2`):

| Tình huống lỗi | Khi xảy ra lỗi | Sau khi khắc phục |
|---|---|---|
| **1. Làm chậm `profile-service`** (`delay 1600ms > 1000ms` ở bước 3 Saga) | Ngắt đúng timeout sau `2` lần retry trong **`3490ms`**, trả `202 Accepted` (`sagaStatus: "PENDING"`). | Bỏ delay (`0ms`): `GET /v1/discovery` trả `200 OK` trong **`8ms`**. |
| **2. Tắt `chat-service` lúc Block** | `matching-service` retry `2` lần trong **`485ms`**, giữ Block và trả `202 Accepted` (`chatRevokeStatus: "PENDING_REVOKE"`). | Bật lại `chat-service`: Block thu hồi phòng chat `201 REVOKED`, gửi tin sau Block bị chặn `409`. |
| **3. Tắt `profile-service` & Circuit Breaker** | Khi vượt ngưỡng lỗi, Circuit Breaker chuyển `OPEN`, trả nhanh `503 CIRCUIT_OPEN` trong **`3ms`** (`retryCount: 0`). | Bật lại toàn bộ service: `GET /health` trả `200 OK` (3 services `up`) trong **`9ms`**. |

## 9. Điểm cộng đã triển khai (+0,75 / 1,0)
1. **Xác thực JWT HS256 tại API Gateway (+0,25)**.
2. **Circuit Breaker độc lập cho từng downstream (`profile-service`, `chat-service`, +0,25)**.
3. **CI GitHub Actions tự động chạy test** ([.github/workflows/microservices-ci.yml](../../.github/workflows/microservices-ci.yml), +0,25).
