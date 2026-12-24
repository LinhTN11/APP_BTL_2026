import type { Profile } from '../../../shared/api';

export type ProfileSheetKey =
  | 'basics'
  | 'goal'
  | 'bio'
  | 'height'
  | 'hometown'
  | 'education'
  | 'lifestyle'
  | 'interests'
  | 'family'
  | 'music'
  | 'mood'
  | 'mbti'
  | 'gate'
  | 'photos'
  | 'verification'
  | 'location'
  | 'settings'
  | 'blocked'
  | 'completion';

export const GENDER_OPTIONS: ReadonlyArray<[string, string]> = [
  ['male', 'Nam'],
  ['female', 'Nữ'],
  ['other', 'Khác'],
];

export const GENDER_LABELS: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

export const DATING_GOAL_OPTIONS: ReadonlyArray<[string, string]> = [
  ['relationship', 'Mối quan hệ lâu dài'],
  ['friendship', 'Tình bạn'],
  ['casual', 'Tìm hiểu nhẹ nhàng'],
  ['unsure', 'Chưa xác định'],
];

export const DATING_GOAL_LABELS: Record<string, string> = {
  relationship: 'Mối quan hệ lâu dài',
  friendship: 'Tình bạn',
  casual: 'Tìm hiểu nhẹ nhàng',
  unsure: 'Chưa xác định',
};

export const CHILDREN_OPTIONS: ReadonlyArray<[string, string]> = [
  ['', 'Chưa chọn'],
  ['none', 'Chưa có con'],
  ['have', 'Đã có con'],
  ['want', 'Muốn có con'],
  ['unsure', 'Chưa chắc chắn'],
  ['prefer_not_to_say', 'Không chia sẻ'],
];

export const CHILDREN_LABELS: Record<string, string> = {
  none: 'Chưa có con',
  have: 'Đã có con',
  want: 'Muốn có con',
  unsure: 'Chưa chắc chắn',
  prefer_not_to_say: 'Không chia sẻ',
};

export const LIFESTYLE_FREQUENCY_OPTIONS: ReadonlyArray<[string, string]> = [
  ['', 'Chưa chọn'],
  ['never', 'Không'],
  ['sometimes', 'Thỉnh thoảng'],
  ['often', 'Thường xuyên'],
  ['prefer_not_to_say', 'Không chia sẻ'],
];

export const LIFESTYLE_FREQUENCY_LABELS: Record<string, string> = {
  never: 'Không',
  sometimes: 'Thỉnh thoảng',
  often: 'Thường xuyên',
  prefer_not_to_say: 'Không chia sẻ',
};

export const ZODIAC_PRESETS: ReadonlyArray<string> = [
  'Bạch Dương',
  'Kim Ngưu',
  'Song Tử',
  'Cự Giải',
  'Sư Tử',
  'Xử Nữ',
  'Thiên Bình',
  'Bọ Cạp',
  'Nhân Mã',
  'Ma Kết',
  'Bảo Bình',
  'Song Ngư',
];

export const QUICK_INTERESTS: ReadonlyArray<string> = [
  'Cà phê',
  'Du lịch',
  'Âm nhạc',
  'Đọc sách',
  'Thể thao',
  'Ẩm thực',
  'Chụp ảnh',
  'Phim ảnh',
  'Thú cưng',
  'Chạy bộ',
  'Nấu ăn',
  'Game',
  'Nhiếp ảnh',
  'Yoga',
];

export const HEIGHT_PRESETS: ReadonlyArray<number> = [
  155, 160, 165, 170, 175, 180,
];

export const EDUCATION_PRESETS: ReadonlyArray<string> = [
  'Đại học',
  'Cao đẳng',
  'Thạc sĩ',
  'Trung học phổ thông',
  'Đang đi học',
];

export const BIRTH_YEAR_PRESETS: ReadonlyArray<string> = [
  '1996-05-15',
  '1999-08-20',
  '2001-03-10',
  '2003-10-05',
];

export function shiftBirthYear(current: string, deltaYears: number): string {
  const maxYear = new Date().getFullYear() - 18;
  const minYear = 1945;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(current.trim());
  const baseYear = match ? Number(match[1]) : 2000;
  const month = match ? match[2] : '06';
  const day = match ? match[3] : '15';
  const nextYear = Math.max(minYear, Math.min(maxYear, baseYear + deltaYears));
  return `${nextYear}-${month}-${day}`;
}

export function getMissingDiscoveryItems(profile: Profile): Array<{
  key: ProfileSheetKey;
  label: string;
}> {
  const items: Array<{ key: ProfileSheetKey; label: string }> = [];
  if (!profile.displayName.trim()) {
    items.push({ key: 'basics', label: 'Lưu tên hiển thị.' });
  }
  if (profile.age < 18) {
    items.push({ key: 'basics', label: 'Lưu ngày sinh hợp lệ, đủ 18 tuổi.' });
  }
  if (!profile.bio.trim()) {
    items.push({ key: 'bio', label: 'Viết và lưu phần Giới thiệu.' });
  }
  if (!profile.media.length) {
    items.push({ key: 'photos', label: 'Thêm ít nhất một ảnh hồ sơ.' });
  }
  return items;
}

export function getMissingCompletionItems(profile: Profile): Array<{
  key: ProfileSheetKey;
  label: string;
  points: number;
  required?: boolean;
}> {
  const items: Array<{
    key: ProfileSheetKey;
    label: string;
    points: number;
    required?: boolean;
  }> = [];
  if (!profile.displayName.trim()) {
    items.push({
      key: 'basics',
      label: 'Tên hiển thị',
      points: 15,
      required: true,
    });
  }
  if (profile.age < 18) {
    items.push({
      key: 'basics',
      label: 'Ngày sinh (đủ 18 tuổi)',
      points: 10,
      required: true,
    });
  }
  if (!profile.bio.trim()) {
    items.push({
      key: 'bio',
      label: 'Giới thiệu bản thân',
      points: 20,
      required: true,
    });
  }
  if (!profile.media.length) {
    items.push({
      key: 'photos',
      label: 'Ảnh hồ sơ (ít nhất 1 ảnh)',
      points: 20,
      required: true,
    });
  }
  if (profile.interests.filter(Boolean).length === 0) {
    items.push({ key: 'interests', label: 'Sở thích', points: 10 });
  }
  if (!profile.advanced?.heightCm) {
    items.push({ key: 'height', label: 'Chiều cao', points: 5 });
  }
  if (!profile.advanced?.hometown?.trim()) {
    items.push({ key: 'hometown', label: 'Đang sống tại', points: 5 });
  }
  if (!profile.advanced?.education?.trim()) {
    items.push({ key: 'education', label: 'Học vấn', points: 5 });
  }
  if (
    !(
      profile.lifestyle?.zodiac?.trim() ||
      profile.lifestyle?.smoking ||
      profile.lifestyle?.drinking
    )
  ) {
    items.push({ key: 'lifestyle', label: 'Phong cách sống', points: 5 });
  }
  if (!(profile.personality || profile.music || profile.mood)) {
    items.push({ key: 'music', label: 'Gu âm nhạc / Cá tính', points: 5 });
  }
  return items;
}

export function computeCompletion(profile: Profile): number {
  let score = 0;
  if (profile.displayName.trim()) score += 15;
  if (profile.age >= 18) score += 10;
  if (profile.bio.trim()) score += 20;
  if (profile.media.length > 0) score += 20;
  if (profile.interests.filter(Boolean).length > 0) score += 10;
  if (profile.advanced?.heightCm) score += 5;
  if (profile.advanced?.hometown?.trim()) score += 5;
  if (profile.advanced?.education?.trim()) score += 5;
  if (
    profile.lifestyle?.zodiac?.trim() ||
    profile.lifestyle?.smoking ||
    profile.lifestyle?.drinking
  ) {
    score += 5;
  }
  if (profile.personality || profile.music || profile.mood) score += 5;
  return Math.min(100, score);
}
