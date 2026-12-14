# QA UI native — trạng thái triển khai

## Phạm vi và giới hạn

- D27 ghi nhận USER duyệt visual prototype v0.2 cho toàn inventory S01–S60. Đây là duyệt visual, không phải nghiệm thu RN/native, API, accessibility hay thiết bị.
- `apps/mobile/src/features/catalog/screenCatalog.ts` là catalog mã màn, mô tả, F liên quan, trạng thái và route hiện có.
- Cấu trúc `apps/mobile/src` đã tách theo lớp và feature: `src/app/` (shell điều hướng, lifecycle phiên, realtime socket), `src/shared/` (`api`, `ui`, `theme`, `icons`, `brand`, `motion`, `native`, `navigation`, `services`), và `src/features/{account,ai,auth,catalog,chat,dates,discovery,location,matches,personalization,premium,profile,prototype,safety,system}/` với `screens/`, `components/`, `hooks/`, `data/`. Các shim cũ ở `src/screens/*` đã được gỡ bỏ.
- App hiện dùng bốn tab: Khám phá, Kết nối, Hẹn hò, Tôi. Trung tâm an toàn được mở từ Hồ sơ và menu cuộc trò chuyện.
- Danh mục S01–S60 mở được từ Hồ sơ; S60 chỉ hiển thị trong development. Các màn `planned` (34 màn: S03–S04, S24–S33, S35–S37, S40–S57, S59) đã có giao diện native theo bố cục prototype v0.2 qua `PlannedScreenView`, kèm nút hành động khóa nhãn **Chưa khả dụng** và điều hướng xem luồng kế tiếp; không gọi API chưa có, gửi dữ liệu hoặc báo thành công giả.
- Route detail dùng chung để tra cứu trạng thái không đồng nghĩa đã triển khai đủ bố cục/hành vi riêng cho từng màn prototype. Các mục chưa có UI/contract cần tiếp tục theo T11.01 và checklist FE-product; không đánh dấu hoàn tất từ danh mục này.

## Coverage hiện có

| Nhóm | Mã màn | Trạng thái hiện tại |
|---|---|---|
| Tài khoản | S01–S05 | Login hiện có một phần; OTP chưa khả dụng |
| Hồ sơ | S06–S11, S23 | Hồ sơ/media hiện có; selfie có kiểm tra capability và trạng thái từ API, chỉ chụp/gửi khi server bật DEMO; cloud hiện báo unavailable |
| Khám phá & kết nối | S12–S18 | Discovery, bộ lọc cơ bản, match, danh sách kết nối và chat text hiện có; profile detail còn một phần |
| Trò chuyện | S19–S22 | Chat text, vị trí, safety actions và read cursor; catalog GIF/sticker gọi API, chỉ gửi ở chế độ provider demo; cloud unavailable được hiển thị rõ |
| Cá nhân hóa | S24–S33 | Chưa khả dụng |
| An toàn | S34–S40 | Block, report và blocklist hiện có; tài nguyên/safety nâng cao, moderation, review chưa khả dụng |
| Hẹn hò & địa điểm | S41–S46 | Chưa khả dụng; SOS không tự gửi và không hứa gọi cứu hộ |
| AI & gói | S47–S55 | Chưa khả dụng; không giả kết quả provider hoặc giao dịch |
| Lịch & hệ thống | S56–S60 | Lịch chưa khả dụng; settings hiện có một phần; S60 chỉ development |

`active` trong catalog có nghĩa app đang mở được luồng chức năng hiện hành, không khẳng định mọi biến thể/state của screen ID đã nghiệm thu. Tình trạng API/provider chi tiết vẫn theo [ma trận backend](../backend/requirements.md) và [contract](../08-hop-dong-api-va-du-lieu.md).

## Cấu trúc và tích hợp API mobile

- Màn hình, component, hook và service tách theo feature dưới `src/features/<feature>/`; shell và hook ứng dụng nằm trong `src/app/`. Shared client, timeout, session Bearer, multipart, pagination và `ApiError` dùng chung từ `src/shared/api/`.
- Service theo domain: auth/session; profile/media/selfie; location; discovery/preferences/swipes; matches; chat/catalog/read cursor; safety/block/report; system capabilities/health.
- Luồng hiện có chỉ gọi các route đã đăng ký trong Firestore API. Các capability selfie và GIF/sticker được hỏi trước; provider `unavailable` không mở camera, không gửi ảnh/tin nhắn giả và nêu lý do từ API.
- OTP/SMS, video, advanced filters, lịch hẹn, AI, SOS và gói trả phí chưa có backend/provider dùng được; không gọi các route roadmap hoặc đánh dấu hoàn tất.

## Kiểm tra đã chạy

- `npx tsc --noEmit` trong `apps/mobile`: pass (exit 0).
- `npx jest --runInBand` trong `apps/mobile`: 16 suites, 125 tests pass; gồm test cấu trúc mới, inventory 60 màn, và 34 màn `planned` có spec prototype + hành động khóa `Chưa khả dụng`.
- `npx eslint . --ext .ts,.tsx --quiet` trong `apps/mobile`: pass (exit 0).
- Chưa có bằng chứng Android device/screenshot, font lớn, TalkBack/VoiceOver, bàn phím/safe area, permission, hay full FE-product. Không đánh dấu T11.01/QA10 hoàn tất.
