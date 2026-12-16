# Preview Gặp

Mở [index.html](index.html) trực tiếp trong trình duyệt; không cần npm hoặc mạng. Prototype hiện có 60 màn theo inventory S01–S60, chia 8 nhóm, có tìm kiếm màn, lọc theo trạng thái (`Tất cả`, `Planned`, `Partial`) và liên kết bước kế tiếp.

- **Bản nháp v0.3 (Chờ duyệt):** Tối ưu giao diện theo phong cách **Tinder** (card swipe full-bleed ở S13 + 5 nút Rewind/Nope/Super Like/Like/Boost, grid ảnh 3x3 ở S06, Matches carousel ở S17, Profile Hub ở S23, Explore 2 cột ở S50–S51, Gold/Plus banner) kết hợp thanh điều hướng Liquid Glass (có fallback Android khi bật Giảm trong suốt).
- Đồng bộ trạng thái thực tế theo hiện trạng code: gắn nhãn rõ **4 màn Planned** (`S03`, `S04`, `S24`, `S37`), **8 màn Partial** (`S01`, `S02`, `S05`, `S09`, `S10`, `S11`, `S19`, `S58`) và các gap BE/FE (video unavailable, S36 chưa tự lọc ở ChatScreen, Incognito chưa có logic lọc, lịch 2 chiều unavailable, Spotify/Apple Music OAuth demo, Firestore Emulator).
- Có biến thể mặc định, loading, empty, error, offline và permission denied.
- Có giao diện theo thiết bị/sáng/tối, chữ lớn (150%), giảm trong suốt và giảm chuyển động.
- Chỉ dùng dữ liệu minh họa. Không gọi API, camera, vị trí, provider, lịch, không gửi tin/SOS, không lưu dữ liệu.

T00.02: xem [yêu cầu UI/UX](../02-yeu-cau-ui-ux.md), [sơ đồ luồng](flow.drawio) và [prototype tương tác](index.html). Visual/layout v0.2 từng được ghi nhận theo D27; bản v0.3 Tinder-style hiện ở trạng thái **Bản nháp chờ người dùng duyệt**.
