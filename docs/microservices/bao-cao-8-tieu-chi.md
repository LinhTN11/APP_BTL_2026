# Báo cáo & Minh chứng 8 tiêu chí Microservices — Dự án Gặp (Nhóm 2 người)

## 1. Nghiệp vụ
- **Bài toán**: Ứng dụng hẹn hò **Gặp** cho phép người dùng trưởng thành tạo hồ sơ, khám phá ứng viên, Like/Pass để tạo Match hai chiều, trò chuyện trong Match và thực hiện Unmatch/Block để bảo vệ an toàn.
- **Người dùng**: Khách (chưa đăng nhập), Thành viên (đã xác thực session), Người bị chặn/hạn chế tương tác. Chi tiết đầy đủ xem tại [01-yeu-cau-san-pham.md](../01-yeu-cau-san-pham.md).
- **5+ Quy tắc nghiệp vụ cốt lõi đã cài đặt**:
  1. **Độ tuổi tối thiểu**: Người dùng phải từ **18 đến 100 tuổi** mới được tạo/cập nhật hồ sơ (`422 UNDERAGE_OR_INVALID_AGE`).
  2. **Hồ sơ tối thiểu**: Phải có `displayName` (≥ 2 ký tự), `gender`, `bio` (≥ 5 ký tự) mới được tham gia khám phá (`400 PROFILE_INCOMPLETE`).
  3. **Không tự tương tác**: Không được tự Like/Pass hoặc tự Block chính mình (`400 SELF_SWIPE`, `400 SELF_BLOCK`).
  4. **Match hai chiều duy nhất**: Chỉ tạo đúng 1 Match khi cả A và B đều Like nhau.
  5. **Quyền truy cập hội thoại**: Chỉ 2 thành viên trong Match mới được đọc/gửi tin nhắn (`403 NOT_IN_MATCH`); nếu đã Unmatch hoặc Block thì khóa tương tác (`409 INTERACTION_BLOCKED`).

## 2. Phân rã service (Nhóm 2 người: 2 service nghiệp vụ + 1 API Gateway)
- **`services/profile-service`** (port `3001`): Quản lý đăng nhập/session, hồ sơ cá nhân, khám phá ứng viên và thống kê match. Dữ liệu lưu riêng tại `/app/data/profile-db.json` (volume `profile_data`).
- **`services/interaction-service`** (port `3002`): Quản lý Swipe, Match hai chiều, Chat và Block/Unmatch. Dữ liệu lưu riêng tại `/app/data/interaction-db.json` (volume `interaction_data`).
- **`services/api-gateway`** (port `8080`): Điểm vào duy nhất, chỉ định tuyến và áp chính sách.

**Giải thích lý do phân rã:**
- Chia theo **Bounded Context nghiệp vụ**: tách *Quản lý danh tính & Hồ sơ* (ít thay đổi, chủ yếu đọc) khỏi *Tương tác ghép đôi & Nhắn tin* (ghi nhiều, trạng thái thay đổi liên tục).
- Hai thành viên trong nhóm có thể phát triển, đóng gói và nâng cấp độc lập; hai service không truy cập chéo file/DB của nhau mà giao tiếp hoàn toàn qua REST API.

## 3. API REST và OpenAPI
Mỗi service có ≥ 4 endpoint REST đúng chuẩn method/status code, có endpoint trả lỗi nghiệp vụ `4xx` và có tệp OpenAPI riêng:
- `profile-service`: [openapi.yaml](../../services/profile-service/openapi.yaml) (7 endpoints: `GET /health`, `POST /v1/auth/session`, `POST /v1/auth/introspect`, `GET /v1/profiles/me`, `PUT /v1/profiles/me`, `GET /v1/profiles/discover`, `GET /v1/profiles/:id`, `POST /v1/profiles/match-stats`).
- `interaction-service`: [openapi.yaml](../../services/interaction-service/openapi.yaml) (7 endpoints: `GET /health`, `POST /v1/swipes`, `GET /v1/matches`, `POST /v1/matches/:matchId/unmatch`, `GET /v1/chats/:matchId/messages`, `POST /v1/chats/:matchId/messages`, `POST /v1/safety/blocks`).

## 4. API Gateway
- Mã nguồn: [services/api-gateway/src/server.mjs](../../services/api-gateway/src/server.mjs)
- **Chỉ định tuyến và áp chính sách**:
  - CORS & Security headers (`X-Content-Type-Options`, `X-Request-Id`, `X-Routed-Service`).
  - Rate limiting theo IP (`429 TOO_MANY_REQUESTS`).
  - Kiểm tra Bearer token tập trung qua `POST /v1/auth/introspect` trước khi forward `x-user-id` xuống service đích (`401 UNAUTHORIZED` nếu thiếu/sai token).
  - Chặn gọi trực tiếp endpoint nội bộ từ bên ngoài (`403 FORBIDDEN_INTERNAL_ROUTE`).
  - **Không chứa bất kỳ luật nghiệp vụ nào.**

## 5. Giao tiếp liên service tin cậy
- Cài đặt tại [services/interaction-service/src/http-client.mjs](../../services/interaction-service/src/http-client.mjs):
  - **Timeout**: `AbortSignal.timeout(INTER_SERVICE_TIMEOUT_MS)` (mặc định `2000ms`, biến môi trường).
  - **Retry**: Tối đa `INTER_SERVICE_MAX_RETRIES` lần (mặc định `2` lần, backoff `150ms * attempt`) đối với lỗi mạng/timeout/`5xx`. **Không retry** lỗi nghiệp vụ `4xx`.
  - **Phân biệt lỗi**: `4xx` trả đúng mã nghiệp vụ `4xx`; lỗi kết nối/`5xx` trả `503 SERVICE_UNAVAILABLE`; quá thời gian chờ trả `504 GATEWAY_TIMEOUT`.
  - **Biến môi trường**: `PROFILE_SERVICE_URL`, `INTERACTION_SERVICE_URL`.
  - **Health check**: Cả 3 container đều có `GET /health`.

## 6. Luồng nhiều bước (Saga qua 2 service)
Luồng `POST /v1/swipes` (khi cả 2 bên Like nhau tạo Match) trong [services/interaction-service/src/server.mjs](../../services/interaction-service/src/server.mjs):
1. **Bước 1** (`interaction-service` → `profile-service`): Gọi `GET /v1/profiles/:targetUserId` xác minh hồ sơ đối phương.
2. **Bước 2** (`interaction-service`): Lưu Swipe và tạo Match ở trạng thái `CREATING`.
3. **Bước 3** (`interaction-service` → `profile-service`): Gọi `POST /v1/profiles/match-stats` tăng `matchCount` cho 2 user.
- **Xử lý lỗi giữa chừng tại Bước 3**:
  - Nếu lỗi chắc chắn (`422` hoặc `503` sau retry): **Hoàn tác theo thứ tự ngược** (`delete_match` → `revert_swipe`), ghi nhận `sagaStatus: "ROLLED_BACK"`.
  - Nếu quá thời gian chờ (`504 Timeout` — không rõ `profile-service` đã ghi xong hay chưa): Chuyển Match sang trạng thái **`PENDING`** (`202 Accepted`, `sagaStatus: "PENDING"`) để đối soát sau.

## 7. Container
- Dockerfile riêng cho từng thành phần:
  - [services/profile-service/Dockerfile](../../services/profile-service/Dockerfile)
  - [services/interaction-service/Dockerfile](../../services/interaction-service/Dockerfile)
  - [services/api-gateway/Dockerfile](../../services/api-gateway/Dockerfile)
- File điều phối toàn hệ thống: [docker-compose.yml](../../docker-compose.yml)
- Lệnh chạy 1 lần cả hệ thống:
  ```bash
  docker compose up --build
  ```

## 8. Kiểm thử và thử nghiệm lỗi
- **Postman Collection (14 requests)**: [postman/gap-microservices.postman_collection.json](../../postman/gap-microservices.postman_collection.json) (gồm health check, đăng nhập, lỗi `422` dưới 18 tuổi, tạo hồ sơ, khám phá, lỗi `400` tự Like, Saga nhiều bước tạo Match, chat, lỗi `403` người thứ 3 đọc chat, và Block).
- **Kết quả chạy kiểm thử tự động & đo số liệu lỗi thực tế** (`node services/test-microservices.mjs`, cấu hình test `INTER_SERVICE_TIMEOUT_MS=1000`, `INTER_SERVICE_MAX_RETRIES=2`):

| Tình huống lỗi | Trước khi xử lý / Khi đang lỗi | Sau khi xử lý / Sau khi khắc phục |
|---|---|---|
| **1. Làm chậm `profile-service`** (`delay = 1600ms > timeout = 1000ms` ở bước 3 Saga) | Hệ thống ngắt đúng timeout sau `2` lần retry: tổng thời gian `3505ms`, trả `202 Accepted` với `sagaStatus: "PENDING"` (không treo vô hạn, không mất dữ liệu). | Khi bỏ độ trễ (`delay = 0ms`): API phản hồi `200 OK` trong **`9ms`**, luồng bình thường (`retryCount: 0`). |
| **2. Tắt `profile-service` & Circuit Breaker** | Gateway trả `503 SERVICE_UNAVAILABLE` trong `5ms`. Khi vượt ngưỡng lỗi (`threshold = 2`), Circuit Breaker chuyển sang `OPEN`, từ chối tức thì `503 CIRCUIT_OPEN` trong **`8ms`** (`retryCount: 0`). | Khi bật lại `profile-service` và hết `resetTimeoutMs`: Circuit Breaker chuyển `HALF_OPEN` → `CLOSED`, `GET /health` trả `200 OK` trong **`5ms`**. |

## 9. Các phần điểm cộng đã triển khai (+0,75 / 1,0)
1. **Xác thực JWT tại API Gateway (+0,25)**: `profile-service` ký token chuẩn JWT (HS256) qua `node:crypto`; `api-gateway` verify trực tiếp chữ ký & hạn dùng (`exp`) tại Gateway (`JWT_SECRET`), từ chối token giả bằng `401 INVALID_JWT_SIGNATURE`.
2. **Circuit Breaker (+0,25)**: Cài đặt 3 trạng thái `CLOSED` → `OPEN` → `HALF_OPEN` trong [http-client.mjs](../../services/interaction-service/src/http-client.mjs) (không tính lỗi nghiệp vụ `4xx` vào ngưỡng mở mạch) và hiển thị trạng thái mạch tại `GET /health` của `interaction-service`.
3. **CI chạy test tự động (+0,25)**: Workflow GitHub Actions [.github/workflows/microservices-ci.yml](../../.github/workflows/microservices-ci.yml) tự động chạy `node services/test-microservices.mjs` trên Node 24 khi push/PR.
