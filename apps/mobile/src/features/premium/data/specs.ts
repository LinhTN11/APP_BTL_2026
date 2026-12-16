import type { PrototypeScreenSpec } from '../../prototype/types';

export const premiumSpecs: readonly PrototypeScreenSpec[] = [
  {
    id: 'S52',
    title: 'Boost / Super Boost',
    feature: 'F34',
    type: 'plan',
    summary: 'Quyền, thời hạn, trạng thái kích hoạt và lịch sử.',
    intro: 'Xem quyền lợi và thời gian áp dụng.',
    items: [
      'Boost · mô phỏng',
      'Super Boost · mô phỏng',
      'Bắt đầu / hết hạn theo thời gian server',
      'Không cam kết có thêm match',
    ],
    next: 'S53',
    action: 'Xem Plus và Gold',
    points: [
      'Không thu tiền trong demo',
      'Quota/expiry phải do server kiểm tra',
    ],
  },
  {
    id: 'S53',
    title: 'So sánh Plus / Gold',
    feature: 'F35–F36',
    type: 'plan',
    summary: 'So sánh quyền lợi, chu kỳ và trạng thái mua/khôi phục demo.',
    intro: 'So sánh quyền trước khi chọn.',
    items: [
      'Plus · quyền lợi theo entitlement',
      'Gold · curated picks và quyền mở rộng',
      'Thanh toán · mô phỏng, không thu tiền',
      'Mua pending / hủy / lỗi / khôi phục',
    ],
    next: 'S54',
    action: 'Xem lượt thích',
    points: [
      'Không có giao dịch thật trong preview',
      'Không mở quyền chỉ bằng đổi badge client',
    ],
  },
  {
    id: 'S54',
    title: 'Lượt thích / lựa chọn',
    feature: 'F36',
    type: 'list',
    summary: 'Lượt thích đã gửi và curated picks theo quyền.',
    intro: 'Danh sách chỉ hiển thị hồ sơ bạn có quyền xem.',
    items: [
      'Đã gửi lượt thích',
      'Curated picks · trạng thái entitlement',
      'Super Like · quota do server xác nhận',
      'Ẩn profile đã block hoặc bị thu hồi quyền',
    ],
    next: 'S55',
    action: 'Xem quyền Plus',
    points: [
      'Không tiết lộ hồ sơ bị block/ẩn',
      'Server kiểm tra entitlement',
    ],
  },
  {
    id: 'S55',
    title: 'Quyền Plus',
    feature: 'F35',
    type: 'settings',
    summary: 'Undo, incognito, giới hạn Like và quảng cáo.',
    intro: 'Quản lý quyền Plus khi gói còn hiệu lực.',
    items: [
      'Undo · theo quota',
      'Ẩn danh · không vượt qua block',
      'Giới hạn Like',
      'Không quảng cáo · mô phỏng',
    ],
    next: 'S56',
    action: 'Xem lịch hẹn trong chat',
    points: [
      'Hết hạn phải thu hồi quyền',
      'UI không tự mở khóa tính năng',
    ],
  },
];
