export type WorkspaceDestination =
  | 'discover'
  | 'matches'
  | 'dates'
  | 'profile'
  | 'safety';

export type ScreenStatus =
  | 'active'
  | 'partial'
  | 'planned'
  | 'development';

type ScreenEntry = {
  id: `S${number}`;
  title: string;
  group: string;
  summary: string;
  features: string;
  status: ScreenStatus;
  destination?: WorkspaceDestination;
};

export const screenCatalog = [
  { id: 'S01', title: 'Chào mừng', group: 'Tài khoản', summary: 'Giới thiệu ứng dụng, bắt đầu và xác nhận độ tuổi.', features: 'F01', status: 'partial' },
  { id: 'S02', title: 'Chọn đăng nhập', group: 'Tài khoản', summary: 'Đăng nhập email/Google và trạng thái nhà cung cấp.', features: 'F01', status: 'partial' },
  { id: 'S03', title: 'Số điện thoại', group: 'Tài khoản', summary: 'Nhập số điện thoại và yêu cầu mã OTP.', features: 'F01, F11', status: 'planned' },
  { id: 'S04', title: 'Mã xác minh OTP', group: 'Tài khoản', summary: 'Nhập mã, gửi lại hoặc đổi số điện thoại.', features: 'F01, F11', status: 'planned' },
  { id: 'S05', title: 'Hoàn thiện hồ sơ', group: 'Tài khoản', summary: 'Tên hiển thị, ngày sinh và thông tin cơ bản.', features: 'F03', status: 'partial', destination: 'profile' },
  { id: 'S06', title: 'Ảnh hồ sơ', group: 'Hồ sơ', summary: 'Thêm, sắp xếp và xóa tối đa 9 ảnh.', features: 'F03', status: 'active', destination: 'profile' },
  { id: 'S07', title: 'Giới thiệu và mục đích', group: 'Hồ sơ', summary: 'Chỉnh sửa phần giới thiệu, mục đích và sở thích.', features: 'F04', status: 'active', destination: 'profile' },
  { id: 'S08', title: 'Lối sống', group: 'Hồ sơ', summary: 'Cập nhật các lựa chọn lối sống trên hồ sơ.', features: 'F05', status: 'active', destination: 'profile' },
  { id: 'S09', title: 'Giới thiệu xác minh selfie', group: 'Hồ sơ', summary: 'Giải thích quy trình, quyền camera và sự đồng ý.', features: 'F02', status: 'partial' },
  { id: 'S10', title: 'Chụp selfie', group: 'Hồ sơ', summary: 'Chụp và gửi ảnh chỉ khi API bật chế độ demo; không xác minh khuôn mặt thật.', features: 'F02', status: 'partial' },
  { id: 'S11', title: 'Trạng thái xác minh', group: 'Hồ sơ', summary: 'Hiển thị capability và trạng thái do máy chủ/provider trả về.', features: 'F02', status: 'partial' },
  { id: 'S12', title: 'Quyền vị trí', group: 'Khám phá & kết nối', summary: 'Giải thích quyền và cho phép hoặc từ chối vị trí.', features: 'F06', status: 'active', destination: 'discover' },
  { id: 'S13', title: 'Khám phá', group: 'Khám phá & kết nối', summary: 'Xem hồ sơ, thích hoặc bỏ qua theo dữ liệu máy chủ.', features: 'F06–F07', status: 'active', destination: 'discover' },
  { id: 'S14', title: 'Hồ sơ đối phương', group: 'Khám phá & kết nối', summary: 'Xem thông tin công khai và ảnh của một hồ sơ.', features: 'F03–F05', status: 'partial', destination: 'discover' },
  { id: 'S15', title: 'Bộ lọc cơ bản', group: 'Khám phá & kết nối', summary: 'Điều chỉnh giới tính, độ tuổi và bán kính.', features: 'F06', status: 'active', destination: 'discover' },
  { id: 'S16', title: 'Kết nối mới', group: 'Khám phá & kết nối', summary: 'Chỉ xác nhận kết nối khi máy chủ trả về Match.', features: 'F07', status: 'active', destination: 'matches' },
  { id: 'S17', title: 'Danh sách kết nối', group: 'Khám phá & kết nối', summary: 'Xem các kết nối hiện có và mở cuộc trò chuyện.', features: 'F07–F08', status: 'active', destination: 'matches' },
  { id: 'S18', title: 'Trò chuyện', group: 'Khám phá & kết nối', summary: 'Gửi tin nhắn văn bản với trạng thái lỗi và thử lại.', features: 'F09', status: 'active', destination: 'matches' },
  { id: 'S19', title: 'Chọn GIF hoặc sticker', group: 'Trò chuyện', summary: 'Đọc catalog từ API; chỉ gửi khi backend bật chế độ demo/provider.', features: 'F09', status: 'partial' },
  { id: 'S20', title: 'Chia sẻ vị trí', group: 'Trò chuyện', summary: 'Xem trước và chủ động gửi vị trí của chính mình.', features: 'F10', status: 'active', destination: 'matches' },
  { id: 'S21', title: 'Tùy chọn cuộc trò chuyện', group: 'Trò chuyện', summary: 'Mở các hành động an toàn cho kết nối hiện tại.', features: 'F08, F22', status: 'active', destination: 'matches' },
  { id: 'S22', title: 'Hủy ghép đôi', group: 'Trò chuyện', summary: 'Xác nhận kết thúc kết nối và thu hồi quyền chat.', features: 'F08, F24', status: 'active', destination: 'matches' },
  { id: 'S23', title: 'Hồ sơ của tôi', group: 'Hồ sơ', summary: 'Xem và chỉnh sửa hồ sơ cá nhân.', features: 'F03–F05', status: 'active', destination: 'profile' },
  { id: 'S24', title: 'Sinh trắc học', group: 'Cá nhân hóa', summary: 'Cài đặt mở khóa cục bộ và phương án đăng nhập dự phòng.', features: 'F12', status: 'planned' },
  { id: 'S25', title: 'Bộ lọc nâng cao', group: 'Cá nhân hóa', summary: 'Lọc theo các tiêu chí mở rộng khi contract hỗ trợ.', features: 'F13', status: 'planned' },
  { id: 'S26', title: 'Trắc nghiệm tính cách', group: 'Cá nhân hóa', summary: 'Giới thiệu bài trắc nghiệm và tiến độ trả lời.', features: 'F14', status: 'planned' },
  { id: 'S27', title: 'Kết quả tính cách', group: 'Cá nhân hóa', summary: 'Xem, ẩn hoặc làm lại kết quả do máy chủ tính.', features: 'F14', status: 'planned' },
  { id: 'S28', title: 'Kết nối âm nhạc', group: 'Cá nhân hóa', summary: 'Đồng ý, kết nối hoặc ngắt dịch vụ âm nhạc.', features: 'F15', status: 'planned' },
  { id: 'S29', title: 'Gu âm nhạc', group: 'Cá nhân hóa', summary: 'Xem và quản lý nghệ sĩ hoặc thể loại đã chọn.', features: 'F15', status: 'planned' },
  { id: 'S30', title: 'Câu hỏi trước khi thích', group: 'Cá nhân hóa', summary: 'Tạo và quản lý câu hỏi điều kiện trên hồ sơ.', features: 'F16', status: 'planned' },
  { id: 'S31', title: 'Trả lời câu hỏi', group: 'Cá nhân hóa', summary: 'Trả lời câu hỏi trước khi gửi lượt thích.', features: 'F16', status: 'planned' },
  { id: 'S32', title: 'Trò chơi phá băng', group: 'Cá nhân hóa', summary: 'Mời, đồng ý, bỏ qua hoặc kết thúc trò chơi trong chat.', features: 'F17', status: 'planned' },
  { id: 'S33', title: 'Tâm trạng hôm nay', group: 'Cá nhân hóa', summary: 'Chọn hoặc gỡ nhãn tâm trạng có thời hạn.', features: 'F18', status: 'planned' },
  { id: 'S34', title: 'Trung tâm an toàn', group: 'An toàn', summary: 'Quản lý danh sách chặn và xem hướng dẫn an toàn.', features: 'F19, F22', status: 'partial', destination: 'safety' },
  { id: 'S35', title: 'Cảnh báo nội dung', group: 'An toàn', summary: 'Giải thích cảnh báo và để người dùng tự chọn hành động.', features: 'F19', status: 'planned' },
  { id: 'S36', title: 'Từ khóa cá nhân', group: 'An toàn', summary: 'Quản lý từ khóa và phạm vi tác động đã công bố.', features: 'F20', status: 'planned' },
  { id: 'S37', title: 'Ảnh nhạy cảm', group: 'An toàn', summary: 'Hiển thị trạng thái kiểm duyệt mà không lộ ảnh bị hạn chế.', features: 'F21', status: 'planned' },
  { id: 'S38', title: 'Danh sách chặn', group: 'An toàn', summary: 'Xem hoặc bỏ chặn; kết nối cũ không được khôi phục.', features: 'F22', status: 'active', destination: 'safety' },
  { id: 'S39', title: 'Báo cáo', group: 'An toàn', summary: 'Gửi báo cáo và nhận mã tiếp nhận từ máy chủ.', features: 'F19, F22', status: 'active', destination: 'safety' },
  { id: 'S40', title: 'Đánh giá sau hẹn', group: 'An toàn', summary: 'Đánh giá riêng tư khi đủ điều kiện theo chính sách.', features: 'F23', status: 'planned' },
  { id: 'S41', title: 'Gợi ý địa điểm', group: 'Hẹn hò & địa điểm', summary: 'Duyệt địa điểm có nguồn dữ liệu được ghi rõ.', features: 'F25', status: 'planned', destination: 'dates' },
  { id: 'S42', title: 'Chi tiết địa điểm', group: 'Hẹn hò & địa điểm', summary: 'Xem địa chỉ, điều kiện và thông tin an toàn.', features: 'F25', status: 'planned', destination: 'dates' },
  { id: 'S43', title: 'Đánh giá địa điểm', group: 'Hẹn hò & địa điểm', summary: 'Xem hoặc gửi đánh giá khi có dữ liệu và quyền phù hợp.', features: 'F26', status: 'planned', destination: 'dates' },
  { id: 'S44', title: 'Kế hoạch hẹn', group: 'Hẹn hò & địa điểm', summary: 'Tạo, cập nhật hoặc hủy kế hoạch cùng múi giờ.', features: 'F27', status: 'planned', destination: 'dates' },
  { id: 'S45', title: 'Chia sẻ kế hoạch', group: 'Hẹn hò & địa điểm', summary: 'Xem trước nội dung trước khi mở chia sẻ hệ thống.', features: 'F27', status: 'planned', destination: 'dates' },
  { id: 'S46', title: 'SOS', group: 'Hẹn hò & địa điểm', summary: 'Chỉ tạo bản xem trước; không tự gửi hay hứa gọi cứu hộ.', features: 'F28', status: 'planned', destination: 'dates' },
  { id: 'S47', title: 'Gợi ý mở lời', group: 'AI & gói', summary: 'Xem gợi ý có nguồn và chủ động sửa trước khi dùng.', features: 'F29', status: 'planned' },
  { id: 'S48', title: 'Trợ lý chat', group: 'AI & gói', summary: 'Chỉ xử lý ngữ cảnh đã đồng ý và không tự gửi tin.', features: 'F30', status: 'planned' },
  { id: 'S49', title: 'Luyện tập với AI', group: 'AI & gói', summary: 'Luyện tập trong không gian hư cấu có nhãn AI rõ ràng.', features: 'F31', status: 'planned' },
  { id: 'S50', title: 'Khám phá chủ đề', group: 'AI & gói', summary: 'Lọc chủ đề theo dữ liệu có sẵn và giải thích nguồn.', features: 'F32', status: 'planned', destination: 'discover' },
  { id: 'S51', title: 'Tìm Vibe', group: 'AI & gói', summary: 'Chọn phong cách và xóa bộ lọc khi cần.', features: 'F33', status: 'planned', destination: 'discover' },
  { id: 'S52', title: 'Boost', group: 'AI & gói', summary: 'Xem quyền lợi, thời hạn và trạng thái kích hoạt từ máy chủ.', features: 'F34', status: 'planned' },
  { id: 'S53', title: 'So sánh Plus và Gold', group: 'AI & gói', summary: 'Xem quyền lợi và nhãn mô phỏng nếu chưa có thanh toán thật.', features: 'F35–F36', status: 'planned' },
  { id: 'S54', title: 'Lượt thích đã gửi', group: 'AI & gói', summary: 'Xem lượt thích và lựa chọn theo entitlement máy chủ.', features: 'F36', status: 'planned' },
  { id: 'S55', title: 'Quyền lợi Plus', group: 'AI & gói', summary: 'Xem trạng thái quyền; không tự giả lập mua gói.', features: 'F35', status: 'planned' },
  { id: 'S56', title: 'Lịch hẹn trong chat', group: 'Lịch & cài đặt', summary: 'Đề xuất, chấp nhận hoặc từ chối lịch hẹn theo múi giờ.', features: 'F37', status: 'planned', destination: 'matches' },
  { id: 'S57', title: 'Đồng bộ lịch', group: 'Lịch & cài đặt', summary: 'Xin consent và thể hiện rõ xuất lịch hay đồng bộ.', features: 'F37', status: 'planned' },
  { id: 'S58', title: 'Cài đặt và quyền riêng tư', group: 'Lịch & cài đặt', summary: 'Quản lý giao diện, phiên và đăng xuất.', features: 'F01', status: 'partial', destination: 'profile' },
  { id: 'S59', title: 'Tài khoản bị hạn chế', group: 'Lịch & cài đặt', summary: 'Hiển thị giới hạn và quy trình khiếu nại nếu được hỗ trợ.', features: 'F21', status: 'planned' },
  { id: 'S60', title: 'Công cụ demo BE', group: 'Lịch & cài đặt', summary: 'Công cụ development riêng; không trộn vào giao diện sản phẩm.', features: 'T05.01', status: 'development' },
] as const satisfies readonly ScreenEntry[];

export type ScreenId = (typeof screenCatalog)[number]['id'];
export type ScreenDefinition = (typeof screenCatalog)[number];

export const screenStatusLabel: Record<ScreenStatus, string> = {
  active: 'Đang hoạt động',
  partial: 'Đang có một phần',
  planned: 'Chưa khả dụng',
  development: 'Chỉ development',
};

export function findScreen(id: string): ScreenDefinition | undefined {
  return screenCatalog.find(screen => screen.id === id);
}
