import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowClockwise,
  Brain,
  CaretRight,
  ChatCircleDots,
  CheckCircle,
  Compass,
  GearSix,
  GraduationCap,
  Heart,
  House,
  ImageSquare,
  MapPin,
  Minus,
  MusicNotes,
  NavigationArrow,
  Plus,
  Prohibit,
  Quotes,
  Ruler,
  SealCheck,
  SignOut,
  Smiley,
  Sparkle,
  Trash,
  UserCircle,
  Users,
  WarningCircle,
  Wine,
} from 'phosphor-react-native';
import type {
  Api,
  Capability,
  ItunesTrackItem,
  Profile,
} from '../../../shared/api';
import { AppearancePreference } from '../../../shared/theme';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Feedback,
  Field,
  JellyPillBar,
  Label,
  Palette,
  confirmAction,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import type { BiometryLabel } from '../../../shared/services/biometrics';
import { openLocationSettings } from '../../../shared/services/location';
import { PlacePickerModal } from '../../dates/components/PlacePickerModal';
import {
  deleteLikeGate,
  deleteMood,
  deleteMusicTaste,
  saveLikeGate,
  saveMood,
  saveMusicTaste,
} from '../../personalization/personalizationApi';
import {
  getBlockedUsers,
  unblockUser,
  type BlockedUser,
} from '../../safety/safetyApi';
import {
  BIRTH_YEAR_PRESETS,
  CHILDREN_OPTIONS,
  EDUCATION_PRESETS,
  GENDER_OPTIONS,
  HEIGHT_PRESETS,
  LIFESTYLE_FREQUENCY_OPTIONS,
  QUICK_INTERESTS,
  ZODIAC_PRESETS,
  computeCompletion,
  getMissingCompletionItems,
  shiftBirthYear,
  type ProfileSheetKey,
} from '../constants/profileOptions';
import type { VerificationStatus } from '../profileApi';
import { MusicPickerSheetContent } from './MusicPickerSheetContent';
import {
  GateSheetContent,
  MOOD_PRESETS,
  MbtiSheetContent,
  MoodSheetContent,
} from './PersonalizationSheets';
import { ProfileLocationSection } from './ProfileLocationSection';
import { SelfieVerificationPanel } from './SelfieVerificationPanel';

const SHEET_TITLES: Record<Exclude<ProfileSheetKey, 'photos'>, string> = {
  basics: 'Thông tin cơ bản',
  goal: 'Bạn đang tìm kiếm',
  bio: 'Giới thiệu bản thân',
  height: 'Chiều cao',
  hometown: 'Đang sống tại',
  education: 'Học vấn',
  lifestyle: 'Phong cách sống',
  interests: 'Sở thích',
  family: 'Gia đình & Tôn giáo',
  music: 'Gu âm nhạc',
  mood: 'Tâm trạng hôm nay',
  mbti: 'Tính cách MBTI',
  gate: 'Câu hỏi trước khi thích',
  verification: 'Xác minh selfie',
  location: 'Vị trí GPS',
  settings: 'Cài đặt',
  blocked: 'Danh sách chặn',
  completion: 'Hoàn thiện hồ sơ',
};

const MUTATING_SHEETS = new Set<ProfileSheetKey>([
  'basics',
  'goal',
  'bio',
  'height',
  'hometown',
  'education',
  'lifestyle',
  'interests',
  'family',
]);

const GOAL_CARDS: ReadonlyArray<{
  value: string;
  title: string;
  sub: string;
  icon: 'heart' | 'smiley' | 'sparkle' | 'compass';
}> = [
  {
    value: 'relationship',
    title: 'Mối quan hệ lâu dài',
    sub: 'Tìm người đồng hành nghiêm túc',
    icon: 'heart',
  },
  {
    value: 'friendship',
    title: 'Tình bạn',
    sub: 'Kết nối bạn bè cùng sở thích',
    icon: 'smiley',
  },
  {
    value: 'casual',
    title: 'Tìm hiểu nhẹ nhàng',
    sub: 'Thoải mái, không áp lực',
    icon: 'sparkle',
  },
  {
    value: 'unsure',
    title: 'Chưa xác định',
    sub: 'Để cảm xúc dẫn lối',
    icon: 'compass',
  },
];

const CITY_PRESETS: ReadonlyArray<string> = [
  'Hà Nội',
  'TP. Hồ Chí Minh',
  'Đà Nẵng',
  'Hải Phòng',
  'Cần Thơ',
  'Huế',
  'Đà Lạt',
  'Nha Trang',
];

const BIO_STARTERS: ReadonlyArray<string> = [
  'Cuối tuần mình thường đi cà phê và chụp ảnh film.',
  'Đang tìm người cùng tần số để trò chuyện sâu.',
  'Thích du lịch tự túc, âm nhạc indie và ẩm thực đường phố.',
];

const RELIGION_PRESETS: ReadonlyArray<string> = [
  'Không',
  'Phật giáo',
  'Công giáo',
  'Tin Lành',
];

function SheetIcon({
  sheet,
  color,
}: {
  sheet: Exclude<ProfileSheetKey, 'photos'>;
  color: string;
}) {
  switch (sheet) {
    case 'basics':
      return <UserCircle size={18} weight="fill" color={color} />;
    case 'goal':
      return <Heart size={18} weight="fill" color={color} />;
    case 'bio':
      return <Quotes size={18} weight="fill" color={color} />;
    case 'height':
      return <Ruler size={18} weight="fill" color={color} />;
    case 'hometown':
      return <House size={18} weight="fill" color={color} />;
    case 'education':
      return <GraduationCap size={18} weight="fill" color={color} />;
    case 'lifestyle':
      return <Wine size={18} weight="fill" color={color} />;
    case 'interests':
      return <Sparkle size={18} weight="fill" color={color} />;
    case 'family':
      return <Users size={18} weight="fill" color={color} />;
    case 'music':
      return <MusicNotes size={18} weight="fill" color={color} />;
    case 'mood':
      return <Smiley size={18} weight="fill" color={color} />;
    case 'mbti':
      return <Brain size={18} weight="fill" color={color} />;
    case 'gate':
      return <ChatCircleDots size={18} weight="fill" color={color} />;
    case 'verification':
      return <SealCheck size={18} weight="fill" color={color} />;
    case 'location':
      return <NavigationArrow size={18} weight="fill" color={color} />;
    case 'settings':
      return <GearSix size={18} weight="fill" color={color} />;
    case 'blocked':
      return <Prohibit size={18} weight="fill" color={color} />;
    case 'completion':
      return <WarningCircle size={18} weight="fill" color={color} />;
  }
}

function GoalIcon({
  kind,
  color,
}: {
  kind: 'heart' | 'smiley' | 'sparkle' | 'compass';
  color: string;
}) {
  if (kind === 'heart') {
    return <Heart size={24} weight="fill" color={color} />;
  }
  if (kind === 'smiley') {
    return <Smiley size={24} weight="fill" color={color} />;
  }
  if (kind === 'sparkle') {
    return <Sparkle size={24} weight="fill" color={color} />;
  }
  return <Compass size={24} weight="fill" color={color} />;
}

export function ProfileEditSheet({
  activeSheet,
  api,
  profile,
  dirty,
  task,
  selfieCapability,
  verification,
  biometricLabel,
  biometricOn,
  biometricBusy,
  onClose,
  onSelectSheet,
  onEdit,
  onSave,
  onReload,
  onCheckVerification,
  onSendSelfie,
  onSaveGps,
  onRevokeLocation,
  onToggleBiometric,
  onLogout,
  onOpenSafety,
  onOpenAiPractice,
  onOpenFeatures: _onOpenFeatures,
  onUnblocked,
}: {
  activeSheet: ProfileSheetKey | null;
  api: Api;
  profile: Profile | null;
  dirty: boolean;
  task: Task;
  selfieCapability: Capability | null;
  verification: VerificationStatus | null;
  biometricLabel: BiometryLabel | null;
  biometricOn: boolean;
  biometricBusy: boolean;
  onClose: () => void;
  onSelectSheet: (sheet: ProfileSheetKey) => void;
  onEdit: (patch: Partial<Profile>) => void;
  onSave: () => Promise<boolean>;
  onReload: () => Promise<void>;
  onCheckVerification: () => Promise<void>;
  onSendSelfie: () => Promise<void>;
  onSaveGps: () => Promise<void>;
  onRevokeLocation: () => Promise<void>;
  onToggleBiometric: (next: 'on' | 'off') => void;
  onLogout?: () => void;
  onOpenSafety?: () => void;
  onOpenAiPractice?: () => void;
  onOpenFeatures?: () => void;
  onUnblocked?: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const appearance = React.useContext(AppearancePreference);
  const busy = task.busy;

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  const [selectedTracks, setSelectedTracks] = useState<ItunesTrackItem[]>([]);
  const [moodCode, setMoodCode] = useState<string>(MOOD_PRESETS[0].code);
  const [moodLabel, setMoodLabel] = useState<string>(MOOD_PRESETS[0].label);
  const [gateQuestion, setGateQuestion] = useState('');
  const [gateAnswer, setGateAnswer] = useState('');
  const [savingSheet, setSavingSheet] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const [blockedLoaded, setBlockedLoaded] = useState(false);
  const [blockedError, setBlockedError] = useState('');
  const [hometownMapOpen, setHometownMapOpen] = useState(false);
  const [hometownCoords, setHometownCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
    if (activeSheet !== 'hometown') {
      setHometownMapOpen(false);
    }
  }, [activeSheet]);

  useEffect(() => {
    if (activeSheet !== 'blocked') {
      return;
    }
    let cancelled = false;
    setBlockedLoading(true);
    setBlockedError('');
    void getBlockedUsers(api)
      .then(list => {
        if (!cancelled) {
          setBlockedUsers(list);
          setBlockedLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBlockedError('Không thể tải danh sách chặn.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setBlockedLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeSheet, api]);

  useEffect(() => {
    if (activeSheet === 'music') {
      setSelectedTracks(profile?.music?.tracks ?? []);
    } else if (activeSheet === 'mood') {
      setMoodCode(profile?.mood?.code ?? MOOD_PRESETS[0].code);
      setMoodLabel(profile?.mood?.label ?? MOOD_PRESETS[0].label);
    } else if (activeSheet === 'gate') {
      setGateQuestion(profile?.likeGate?.question ?? '');
      setGateAnswer('');
    }
  }, [
    activeSheet,
    profile?.likeGate?.question,
    profile?.mood?.code,
    profile?.mood?.label,
    profile?.music?.tracks,
  ]);

  const sheetKey =
    activeSheet && activeSheet !== 'photos' ? activeSheet : null;

  const showHeaderSave = Boolean(
    sheetKey &&
      profile &&
      (MUTATING_SHEETS.has(sheetKey) ||
        sheetKey === 'music' ||
        sheetKey === 'mood' ||
        sheetKey === 'gate' ||
        (sheetKey === 'settings' && dirty)),
  );

  const canSave =
    savingSheet || busy
      ? false
      : sheetKey === 'music'
        ? true
        : sheetKey === 'mood'
          ? Boolean(moodLabel.trim())
          : sheetKey === 'gate'
            ? Boolean(gateQuestion.trim() && gateAnswer.trim())
            : dirty;

  const handleSaveAndClose = () => {
    if (savingSheet || busy) {
      return;
    }
    if (sheetKey === 'music') {
      setSavingSheet(true);
      void task
        .run(async () => {
          if (selectedTracks.length === 0) {
            await deleteMusicTaste(api);
          } else {
            const artists = [
              ...new Set(selectedTracks.map(t => t.artistName).filter(Boolean)),
            ];
            const genres = [
              ...new Set(selectedTracks.map(t => t.genre ?? '').filter(Boolean)),
            ];
            await saveMusicTaste(
              api,
              artists,
              genres,
              'itunes',
              selectedTracks,
            );
          }
          await onReload();
          task.setNotice('Đã cập nhật hồ sơ');
          onClose();
        })
        .finally(() => setSavingSheet(false));
      return;
    }
    if (sheetKey === 'mood') {
      setSavingSheet(true);
      void task
        .run(async () => {
          await saveMood(api, moodCode, moodLabel.trim(), 24);
          await onReload();
          task.setNotice('Đã cập nhật hồ sơ');
          onClose();
        })
        .finally(() => setSavingSheet(false));
      return;
    }
    if (sheetKey === 'gate') {
      setSavingSheet(true);
      void task
        .run(async () => {
          await saveLikeGate(api, gateQuestion.trim(), gateAnswer.trim());
          await onReload();
          task.setNotice('Đã cập nhật hồ sơ');
          onClose();
        })
        .finally(() => setSavingSheet(false));
      return;
    }
    setSavingSheet(true);
    void onSave()
      .then(ok => {
        if (ok) {
          onClose();
        }
      })
      .finally(() => setSavingSheet(false));
  };

  const renderPillSelector = (
    options: ReadonlyArray<[string, string]>,
    current: string,
    onSelect: (val: string) => void,
  ) => (
    <View style={styles.chipRow}>
      {options.map(([val, label]) => {
        const active = current === val;
        return (
          <Pressable
            key={val || 'empty'}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: active, disabled: busy }}
            disabled={busy}
            onPress={() => onSelect(val)}
            style={({ pressed }) => [
              styles.pillChoice,
              { backgroundColor: active ? p.primary : inputBg },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.pillChoiceText,
                { color: active ? p.onPrimary : p.ink },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const renderBody = () => {
    if (!sheetKey) {
      return null;
    }

    if (sheetKey === 'settings') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>Giao diện</Text>
            <JellyPillBar
              trackColor={inputBg}
              pillColor={p.primary}
              activeLabelColor={p.onPrimary}
              mutedLabelColor={mutedFg}
              pillHeight={38}
              activeKey={appearance.mode}
              onSelect={val => {
                if (appearance.ready && !appearance.saving) {
                  void appearance.setMode(val as 'system' | 'light' | 'dark');
                }
              }}
              tabs={[
                { key: 'system', label: 'Thiết bị', accessibilityLabel: 'Theo thiết bị' },
                { key: 'light', label: 'Sáng', accessibilityLabel: 'Sáng' },
                { key: 'dark', label: 'Tối', accessibilityLabel: 'Tối' },
              ]}
            />
            {!!appearance.error && <Label>{appearance.error}</Label>}
          </View>

          {profile && (
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Text style={[styles.cardLabel, { color: mutedFg }]}>
                Hiển thị trong Khám phá
              </Text>
              <JellyPillBar
                trackColor={inputBg}
                pillColor={p.primary}
                activeLabelColor={p.onPrimary}
                mutedLabelColor={mutedFg}
                pillHeight={38}
                activeKey={profile.visibility === 'hidden' ? 'hidden' : 'public'}
                onSelect={val => {
                  if (!busy) {
                    onEdit({ visibility: val as 'public' | 'hidden' });
                  }
                }}
                tabs={[
                  { key: 'public', label: 'Công khai', accessibilityLabel: 'Công khai' },
                  { key: 'hidden', label: 'Tạm ẩn', accessibilityLabel: 'Tạm ẩn' },
                ]}
              />

              <Text style={[styles.cardLabel, styles.topGap, { color: mutedFg }]}>
                Chế độ ẩn danh (Plus / Gold)
              </Text>
              <JellyPillBar
                trackColor={inputBg}
                pillColor={p.primary}
                activeLabelColor={p.onPrimary}
                mutedLabelColor={mutedFg}
                pillHeight={38}
                activeKey={profile.incognito ? 'on' : 'off'}
                onSelect={val => {
                  if (!busy) {
                    onEdit({ incognito: val === 'on' });
                  }
                }}
                tabs={[
                  { key: 'off', label: 'Tắt', accessibilityLabel: 'Tắt ẩn danh' },
                  { key: 'on', label: 'Bật ẩn danh', accessibilityLabel: 'Bật ẩn danh' },
                ]}
              />
              <Text style={[styles.hintText, { color: mutedFg }]}>
                Khi bật ẩn danh, hồ sơ chỉ hiện với người bạn đã Thích.
              </Text>
            </View>
          )}

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>
              {biometricLabel
                ? `Khóa nhanh bằng ${biometricLabel}`
                : 'Khóa nhanh bằng sinh trắc học'}
            </Text>
            <JellyPillBar
              trackColor={inputBg}
              pillColor={p.primary}
              activeLabelColor={p.onPrimary}
              mutedLabelColor={mutedFg}
              pillHeight={38}
              activeKey={biometricOn ? 'on' : 'off'}
              onSelect={val => {
                if (!biometricBusy && (biometricLabel || biometricOn)) {
                  onToggleBiometric(val as 'on' | 'off');
                }
              }}
              tabs={[
                { key: 'off', label: 'Tắt', accessibilityLabel: 'Tắt khóa sinh trắc' },
                { key: 'on', label: 'Bật khóa', accessibilityLabel: 'Bật khóa sinh trắc' },
              ]}
            />
            <Text style={[styles.hintText, { color: mutedFg }]}>
              {biometricLabel
                ? `Dùng ${biometricLabel} hoặc mã khóa máy để bảo vệ phiên.`
                : 'Thiết bị chưa thiết lập vân tay/khuôn mặt.'}
            </Text>
          </View>

          <View style={[styles.card, styles.menuCard, { backgroundColor: cardBg }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tải lại hồ sơ"
              disabled={busy}
              onPress={() => {
                if (dirty) {
                  confirmAction(
                    'Bỏ thay đổi?',
                    'Tải bản đã lưu từ máy chủ.',
                    () => {
                      void task.run(onReload);
                    },
                  );
                } else {
                  void task.run(onReload);
                }
              }}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: inputBg }]}>
                <ArrowClockwise size={18} weight="bold" color={p.ink} />
              </View>
              <Text style={[styles.menuText, { color: p.ink }]}>
                Tải lại hồ sơ
              </Text>
              <CaretRight size={16} weight="bold" color={mutedFg} />
            </Pressable>

            {onOpenAiPractice && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Phòng luyện tập AI"
                onPress={() => {
                  onClose();
                  onOpenAiPractice();
                }}
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={[styles.menuIconWrap, { backgroundColor: inputBg }]}>
                  <Sparkle size={18} weight="fill" color={p.accent} />
                </View>
                <Text style={[styles.menuText, { color: p.ink }]}>
                  Phòng luyện tập AI
                </Text>
                <CaretRight size={16} weight="bold" color={mutedFg} />
              </Pressable>
            )}

            {onOpenSafety && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Trung tâm an toàn"
                onPress={() => {
                  onClose();
                  onOpenSafety();
                }}
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={[styles.menuIconWrap, { backgroundColor: inputBg }]}>
                  <SealCheck size={18} weight="fill" color={p.primary} />
                </View>
                <Text style={[styles.menuText, { color: p.ink }]}>
                  Trung tâm an toàn
                </Text>
                <CaretRight size={16} weight="bold" color={mutedFg} />
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Danh sách chặn"
              onPress={() => onSelectSheet('blocked')}
              style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: inputBg }]}>
                <Prohibit size={18} weight="bold" color={mutedFg} />
              </View>
              <Text style={[styles.menuText, { color: p.ink }]}>
                Danh sách chặn
              </Text>
              <CaretRight size={16} weight="bold" color={mutedFg} />
            </Pressable>

            {onLogout && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đăng xuất"
                onPress={onLogout}
                style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
              >
                <View style={[styles.menuIconWrap, { backgroundColor: inputBg }]}>
                  <SignOut size={18} weight="fill" color={p.error} />
                </View>
                <Text style={[styles.menuText, { color: p.error }]}>
                  Đăng xuất
                </Text>
                <CaretRight size={16} weight="bold" color={p.error} />
              </Pressable>
            )}
          </View>
        </View>
      );
    }

    if (activeSheet === 'blocked') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <Text style={[styles.hintText, { color: mutedFg }]}>
            Người bị chặn không thể nhắn tin hoặc xuất hiện trong khám phá.
          </Text>
          {!!blockedError && (
            <Text style={[styles.hintText, { color: p.error }]}>
              {blockedError}
            </Text>
          )}
          {blockedLoading && !blockedLoaded ? (
            <ActivityIndicator color={p.accent} style={{ paddingVertical: 20 }} />
          ) : !blockedError && blockedUsers.length === 0 ? (
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Text style={[styles.hintText, { color: mutedFg }]}>
                Bạn chưa chặn ai.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {blockedUsers.map(item => {
                const displayName = item.displayName?.trim() || 'Người dùng';
                const initial = displayName.slice(0, 1).toUpperCase() || '?';
                return (
                  <View
                    key={item.targetUserId}
                    style={[
                      styles.card,
                      {
                        backgroundColor: cardBg,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      },
                    ]}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      {item.avatarUrl ? (
                        <Image
                          source={api.mediaSource(item.avatarUrl)}
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            backgroundColor: inputBg,
                          }}
                        />
                      ) : (
                        <View
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            backgroundColor: inputBg,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: fonts.strong,
                              fontSize: 16,
                              color: p.ink,
                            }}
                          >
                            {initial}
                          </Text>
                        </View>
                      )}
                      <Text
                        numberOfLines={1}
                        style={[styles.menuText, { color: p.ink, flex: 1 }]}
                      >
                        {displayName}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Bỏ chặn ${displayName}`}
                      disabled={busy}
                      onPress={() => {
                        void task.run(async () => {
                          await unblockUser(api, item.targetUserId);
                          const next = await getBlockedUsers(api);
                          setBlockedUsers(next);
                          onUnblocked?.();
                          task.setNotice('Đã bỏ chặn.');
                        });
                      }}
                      style={({ pressed }) => [
                        {
                          backgroundColor: inputBg,
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderRadius: 999,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: fonts.strong,
                          fontSize: 13,
                          color: p.ink,
                        }}
                      >
                        Bỏ chặn
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      );
    }

    if (!profile) {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <Label muted>Đang tải hồ sơ...</Label>
        </View>
      );
    }

    if (sheetKey === 'basics') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Field
              label="Tên hiển thị"
              value={profile.displayName ?? ''}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value => onEdit({ displayName: value })}
            />
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Field
              label="Ngày sinh YYYY-MM-DD (18+)"
              value={profile.dateOfBirth ?? ''}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value => onEdit({ dateOfBirth: value })}
            />
            <View style={styles.chipRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="-1 năm"
                disabled={busy}
                onPress={() =>
                  onEdit({
                    dateOfBirth: shiftBirthYear(profile.dateOfBirth ?? '', -1),
                  })
                }
                style={({ pressed }) => [
                  styles.pillChoice,
                  { backgroundColor: inputBg },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.pillChoiceText, { color: p.ink }]}>
                  -1 năm
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="+1 năm"
                disabled={busy}
                onPress={() =>
                  onEdit({
                    dateOfBirth: shiftBirthYear(profile.dateOfBirth ?? '', 1),
                  })
                }
                style={({ pressed }) => [
                  styles.pillChoice,
                  { backgroundColor: inputBg },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.pillChoiceText, { color: p.ink }]}>
                  +1 năm
                </Text>
              </Pressable>
              {BIRTH_YEAR_PRESETS.map(preset => {
                const active = profile.dateOfBirth?.startsWith(
                  preset.slice(0, 4),
                );
                return (
                  <Pressable
                    key={preset}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => onEdit({ dateOfBirth: preset })}
                    style={({ pressed }) => [
                      styles.pillChoice,
                      { backgroundColor: active ? p.primary : inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        { color: active ? p.onPrimary : p.ink },
                      ]}
                    >
                      {preset.slice(0, 4)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>Giới tính</Text>
            <JellyPillBar
              trackColor={inputBg}
              pillColor={p.primary}
              activeLabelColor={p.onPrimary}
              mutedLabelColor={mutedFg}
              pillHeight={40}
              activeKey={profile.gender}
              onSelect={value => {
                if (!busy) {
                  onEdit({ gender: value });
                }
              }}
              tabs={GENDER_OPTIONS.map(([value, label]) => ({
                key: value,
                label,
                accessibilityLabel: label,
              }))}
            />
          </View>
        </View>
      );
    }

    if (sheetKey === 'goal') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <Text style={[styles.hintText, { color: mutedFg }]}>
            Mục đích hẹn hò sẽ hiển thị nổi bật trên hồ sơ của bạn.
          </Text>
          <View style={styles.grid2}>
            {GOAL_CARDS.map(item => {
              const active = profile.datingGoal === item.value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  disabled={busy}
                  onPress={() => onEdit({ datingGoal: item.value })}
                  style={({ pressed }) => [
                    styles.goalCard,
                    { backgroundColor: active ? p.primary : cardBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <GoalIcon
                    kind={item.icon}
                    color={active ? '#FFFFFF' : p.accent}
                  />
                  <Text
                    style={[
                      styles.goalTitle,
                      { color: active ? '#FFFFFF' : p.ink },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.goalSub,
                      {
                        color: active ? 'rgba(255,255,255,0.88)' : mutedFg,
                      },
                    ]}
                  >
                    {item.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    }

    if (sheetKey === 'bio') {
      const len = (profile.bio ?? '').length;
      const ratio = Math.min(1, len / 200);
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Field
              label="Giới thiệu"
              value={profile.bio ?? ''}
              editable={!busy}
              multiline
              borderless
              backgroundColor={inputBg}
              onChangeText={value => onEdit({ bio: value })}
            />
            <View style={[styles.progressTrack, { backgroundColor: inputBg }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: p.primary,
                    width: `${Math.round(ratio * 100)}%`,
                  },
                ]}
              />
            </View>
            <Text style={[styles.hintText, { color: mutedFg }]}>
              {`${len} ký tự · Ngắn gọn, chân thành sẽ dễ gây thiện cảm hơn.`}
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>
              Gợi ý mở đầu nhanh
            </Text>
            <View style={styles.optionList}>
              {BIO_STARTERS.map(starter => (
                <Pressable
                  key={starter}
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => onEdit({ bio: starter })}
                  style={({ pressed }) => [
                    styles.starterRow,
                    { backgroundColor: inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <Quotes size={16} weight="fill" color={p.accent} />
                  <Text style={[styles.starterText, { color: p.ink }]}>
                    {starter}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      );
    }

    if (sheetKey === 'height') {
      const currentHeight = profile.advanced?.heightCm ?? null;
      const adjust = (delta: number) => {
        const base = currentHeight ?? 170;
        const next = Math.max(120, Math.min(230, base + delta));
        onEdit({ advanced: { ...profile.advanced, heightCm: next } });
      };

      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.heroCard, { backgroundColor: cardBg }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Giảm 1 cm"
              disabled={busy}
              onPress={() => adjust(-1)}
              style={({ pressed }) => [
                styles.stepperBtn,
                { backgroundColor: inputBg },
                pressed && styles.pressed,
              ]}
            >
              <Minus size={20} weight="bold" color={p.ink} />
            </Pressable>
            <View style={styles.heroCenter}>
              <Text style={[styles.heroNumber, { color: p.ink }]}>
                {currentHeight ? `${currentHeight}` : '—'}
              </Text>
              <Text style={[styles.heroUnit, { color: mutedFg }]}>cm</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tăng 1 cm"
              disabled={busy}
              onPress={() => adjust(1)}
              style={({ pressed }) => [
                styles.stepperBtn,
                { backgroundColor: inputBg },
                pressed && styles.pressed,
              ]}
            >
              <Plus size={20} weight="bold" color={p.ink} />
            </Pressable>
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>Chọn nhanh</Text>
            <View style={styles.chipRow}>
              {HEIGHT_PRESETS.map(cm => {
                const active = currentHeight === cm;
                return (
                  <Pressable
                    key={cm}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() =>
                      onEdit({
                        advanced: { ...profile.advanced, heightCm: cm },
                      })
                    }
                    style={({ pressed }) => [
                      styles.pillChoice,
                      { backgroundColor: active ? p.primary : inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        { color: active ? p.onPrimary : p.ink },
                      ]}
                    >
                      {`${cm} cm`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label="Chiều cao (cm, tuỳ chọn)"
              numeric
              pill
              borderless
              backgroundColor={inputBg}
              value={currentHeight != null ? String(currentHeight) : ''}
              editable={!busy}
              onChangeText={value => {
                const trimmed = value.trim();
                const parsed = trimmed ? Number(trimmed) : null;
                onEdit({
                  advanced: {
                    ...profile.advanced,
                    heightCm:
                      parsed !== null && Number.isFinite(parsed)
                        ? parsed
                        : null,
                  },
                });
              }}
            />
            {currentHeight != null && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xoá chiều cao"
                disabled={busy}
                onPress={() =>
                  onEdit({
                    advanced: { ...profile.advanced, heightCm: null },
                  })
                }
                style={({ pressed }) => [
                  styles.clearHeightBtn,
                  { backgroundColor: inputBg },
                  pressed && styles.pressed,
                ]}
              >
                <Trash size={17} weight="fill" color={p.error} />
                <Text style={[styles.clearHeightText, { color: p.error }]}>
                  Xoá chiều cao
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      );
    }

    if (sheetKey === 'hometown') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Field
              label="Đang sống tại"
              value={profile.advanced?.hometown ?? ''}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value => {
                setHometownCoords(null);
                onEdit({
                  advanced: { ...profile.advanced, hometown: value },
                });
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chọn trên bản đồ"
              disabled={busy}
              onPress={() => setHometownMapOpen(true)}
              style={({ pressed }) => [
                styles.mapPickBtn,
                { backgroundColor: p.primary },
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              <MapPin size={17} weight="fill" color={p.onPrimary} />
              <Text style={[styles.mapPickBtnText, { color: p.onPrimary }]}>
                Chọn trên bản đồ
              </Text>
            </Pressable>
          </View>

          <View style={styles.grid2}>
            {CITY_PRESETS.map(city => {
              const active =
                (profile.advanced?.hometown ?? '').trim().toLowerCase() ===
                city.toLowerCase();
              return (
                <Pressable
                  key={city}
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => {
                    setHometownCoords(null);
                    onEdit({
                      advanced: { ...profile.advanced, hometown: city },
                    });
                  }}
                  style={({ pressed }) => [
                    styles.cityTile,
                    { backgroundColor: active ? p.primary : cardBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <MapPin
                    size={16}
                    weight="fill"
                    color={active ? '#FFFFFF' : p.accent}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.cityText,
                      { color: active ? '#FFFFFF' : p.ink },
                    ]}
                  >
                    {city}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    }

    if (sheetKey === 'education') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Field
              label="Học vấn (tuỳ chọn)"
              value={profile.advanced?.education ?? ''}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value =>
                onEdit({
                  advanced: { ...profile.advanced, education: value },
                })
              }
            />
          </View>
          <View style={styles.optionList}>
            {EDUCATION_PRESETS.map(preset => {
              const active =
                (profile.advanced?.education ?? '').toLowerCase() ===
                preset.toLowerCase();
              return (
                <Pressable
                  key={preset}
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() =>
                    onEdit({
                      advanced: { ...profile.advanced, education: preset },
                    })
                  }
                  style={({ pressed }) => [
                    styles.optionRow,
                    { backgroundColor: active ? p.primary : cardBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <GraduationCap
                    size={20}
                    weight="fill"
                    color={active ? '#FFFFFF' : p.accent}
                  />
                  <Text
                    style={[
                      styles.optionTitle,
                      { color: active ? '#FFFFFF' : p.ink },
                    ]}
                  >
                    {preset}
                  </Text>
                  {active && (
                    <CheckCircle size={20} weight="fill" color="#FFFFFF" />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    }

    if (sheetKey === 'lifestyle') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>
              Cung hoàng đạo
            </Text>
            <View style={styles.chipRow}>
              {ZODIAC_PRESETS.map(sign => {
                const active =
                  (profile.lifestyle?.zodiac ?? '').trim().toLowerCase() ===
                  sign.toLowerCase();
                return (
                  <Pressable
                    key={sign}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() =>
                      onEdit({
                        lifestyle: {
                          ...profile.lifestyle,
                          zodiac: active ? '' : sign,
                        },
                      })
                    }
                    style={({ pressed }) => [
                      styles.pillChoice,
                      { backgroundColor: active ? p.primary : inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        { color: active ? p.onPrimary : p.ink },
                      ]}
                    >
                      {sign}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label="Cung hoàng đạo (tuỳ chọn)"
              value={profile.lifestyle?.zodiac ?? ''}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value =>
                onEdit({ lifestyle: { ...profile.lifestyle, zodiac: value } })
              }
            />
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>
              Hút thuốc
            </Text>
            {renderPillSelector(
              LIFESTYLE_FREQUENCY_OPTIONS,
              profile.lifestyle?.smoking ?? '',
              value =>
                onEdit({
                  lifestyle: {
                    ...profile.lifestyle,
                    smoking: value || undefined,
                  },
                }),
            )}
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>
              Uống rượu bia
            </Text>
            {renderPillSelector(
              LIFESTYLE_FREQUENCY_OPTIONS,
              profile.lifestyle?.drinking ?? '',
              value =>
                onEdit({
                  lifestyle: {
                    ...profile.lifestyle,
                    drinking: value || undefined,
                  },
                }),
            )}
          </View>
        </View>
      );
    }

    if (sheetKey === 'interests') {
      const cleaned = profile.interests
        .map(item => item.trim())
        .filter(Boolean);
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>
              {`Đã chọn ${cleaned.length} sở thích`}
            </Text>
            <View style={styles.chipRow}>
              {QUICK_INTERESTS.map(tag => {
                const selected = cleaned.some(
                  item => item.toLowerCase() === tag.toLowerCase(),
                );
                return (
                  <Pressable
                    key={tag}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => {
                      const next = selected
                        ? cleaned.filter(
                            item => item.toLowerCase() !== tag.toLowerCase(),
                          )
                        : [...cleaned, tag];
                      onEdit({ interests: next });
                    }}
                    style={({ pressed }) => [
                      styles.pillChoice,
                      { backgroundColor: selected ? p.primary : inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        { color: selected ? p.onPrimary : p.ink },
                      ]}
                    >
                      {tag}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Field
              label="Thêm sở thích khác (dấu phẩy)"
              value={profile.interests.join(', ')}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value =>
                onEdit({ interests: value.split(',').map(item => item.trim()) })
              }
            />
          </View>
        </View>
      );
    }

    if (sheetKey === 'family') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>Con cái</Text>
            {renderPillSelector(
              CHILDREN_OPTIONS,
              profile.advanced?.children ?? '',
              value =>
                onEdit({
                  advanced: { ...profile.advanced, children: value || null },
                }),
            )}
          </View>

          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardLabel, { color: mutedFg }]}>Tôn giáo</Text>
            <View style={styles.chipRow}>
              {RELIGION_PRESETS.map(item => {
                const active =
                  (profile.advanced?.religion ?? '').trim().toLowerCase() ===
                  item.toLowerCase();
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() =>
                      onEdit({
                        advanced: { ...profile.advanced, religion: item },
                      })
                    }
                    style={({ pressed }) => [
                      styles.pillChoice,
                      { backgroundColor: active ? p.primary : inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        { color: active ? p.onPrimary : p.ink },
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label="Tôn giáo (tuỳ chọn)"
              value={profile.advanced?.religion ?? ''}
              pill
              borderless
              backgroundColor={inputBg}
              editable={!busy}
              onChangeText={value =>
                onEdit({
                  advanced: { ...profile.advanced, religion: value },
                })
              }
            />
          </View>
        </View>
      );
    }

    if (sheetKey === 'music') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <MusicPickerSheetContent
            api={api}
            task={task}
            busy={busy}
            selectedTracks={selectedTracks}
            onChangeSelected={setSelectedTracks}
          />
        </View>
      );
    }

    if (sheetKey === 'mood') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <MoodSheetContent
            code={moodCode}
            label={moodLabel}
            hasMood={Boolean(profile.mood)}
            busy={busy || savingSheet}
            onSelect={(c, l) => {
              setMoodCode(c);
              setMoodLabel(l);
            }}
            onChangeLabel={setMoodLabel}
            onClear={() => {
              setSavingSheet(true);
              void task
                .run(async () => {
                  await deleteMood(api);
                  await onReload();
                  onClose();
                })
                .finally(() => setSavingSheet(false));
            }}
          />
        </View>
      );
    }

    if (sheetKey === 'mbti') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <MbtiSheetContent
            api={api}
            profile={profile}
            task={task}
            onReload={onReload}
          />
        </View>
      );
    }

    if (sheetKey === 'gate') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <GateSheetContent
            api={api}
            question={gateQuestion}
            answer={gateAnswer}
            hasGate={Boolean(profile.likeGate)}
            busy={busy || savingSheet}
            onLoaded={(q, a) => {
              setGateQuestion(q);
              setGateAnswer(a);
            }}
            onChangeQuestion={setGateQuestion}
            onChangeAnswer={setGateAnswer}
            onClear={() => {
              setSavingSheet(true);
              void task
                .run(async () => {
                  await deleteLikeGate(api);
                  await onReload();
                  onClose();
                })
                .finally(() => setSavingSheet(false));
            }}
          />
        </View>
      );
    }

    if (sheetKey === 'verification') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <SelfieVerificationPanel
            selfieCapability={selfieCapability}
            verification={verification}
            busy={busy}
            onCheck={() => {
              void onCheckVerification();
            }}
            onSendSelfie={() => {
              void onSendSelfie();
            }}
          />
        </View>
      );
    }

    if (sheetKey === 'location') {
      return (
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          <ProfileLocationSection
            busy={busy}
            onSaveGps={() => {
              void onSaveGps();
            }}
            onOpenSettings={() => {
              void task.run(openLocationSettings);
            }}
            onRevokeLocation={() => {
              void onRevokeLocation();
            }}
          />
        </View>
      );
    }

    // completion
    const missingItems = getMissingCompletionItems(profile);
    const completion = computeCompletion(profile);
    return (
      <View style={styles.sheetStack}>
        <Feedback task={task} />
        {missingItems.length === 0 ? (
          <View
            style={[
              styles.card,
              styles.completeRow,
              { backgroundColor: cardBg },
            ]}
          >
            <CheckCircle size={22} weight="fill" color="#10B981" />
            <Text style={[styles.completeText, { color: p.ink }]}>
              Hồ sơ của bạn đã hoàn thiện 100%!
            </Text>
          </View>
        ) : (
          <View style={styles.optionList}>
            <View
              style={[
                styles.card,
                styles.completionSummary,
                { backgroundColor: cardBg },
              ]}
            >
              <View style={styles.completionHeader}>
                <Text style={[styles.completionPercent, { color: p.ink }]}>
                  {`Hoàn thiện ${completion}%`}
                </Text>
                <Text style={[styles.completionCount, { color: mutedFg }]}>
                  {`Còn ${missingItems.length} mục`}
                </Text>
              </View>
              <View
                style={[styles.progressTrack, { backgroundColor: inputBg }]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: p.primary,
                      width: `${Math.max(0, Math.min(100, completion))}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.hintText, { color: mutedFg }]}>
                Chạm mục còn thiếu để điền ngay.
              </Text>
            </View>
            {missingItems.map((item, idx) => (
              <Pressable
                key={`${item.key}-${idx}`}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => onSelectSheet(item.key)}
                style={({ pressed }) => [
                  styles.completionRow,
                  { backgroundColor: cardBg },
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.completionIconCircle,
                    { backgroundColor: inputBg },
                  ]}
                >
                  {item.key === 'photos' ? (
                    <ImageSquare size={18} weight="fill" color={p.primary} />
                  ) : (
                    <SheetIcon sheet={item.key} color={p.primary} />
                  )}
                </View>
                <View style={styles.completionTextCol}>
                  <Text style={[styles.optionTitle, { color: p.ink }]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.completionSub, { color: mutedFg }]}>
                    {`+${item.points}%${item.required ? ' · Bắt buộc' : ''}`}
                  </Text>
                </View>
                <CaretRight size={16} weight="bold" color={mutedFg} />
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <>
      <BottomSheet
        visible={sheetKey !== null}
        useModal
        onClose={onClose}
        title={sheetKey ? SHEET_TITLES[sheetKey] : undefined}
        headerIcon={
          sheetKey ? <SheetIcon sheet={sheetKey} color={p.accent} /> : undefined
        }
        headerRight={
          showHeaderSave ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                sheetKey === 'music'
                  ? 'Lưu gu âm nhạc'
                  : sheetKey === 'mood'
                    ? 'Lưu tâm trạng'
                    : sheetKey === 'gate'
                      ? 'Lưu câu hỏi'
                      : 'Lưu hồ sơ'
              }
              accessibilityState={{ disabled: !canSave }}
              disabled={!canSave}
              onPress={handleSaveAndClose}
              style={({ pressed }) => [
                styles.headerSaveBtn,
                {
                  backgroundColor: savingSheet || canSave ? p.primary : inputBg,
                },
                pressed && styles.pressed,
              ]}
            >
              {savingSheet ? (
                <ActivityIndicator size="small" color={p.onPrimary} />
              ) : (
                <Text
                  style={[
                    styles.headerSaveText,
                    { color: canSave ? p.onPrimary : mutedFg },
                  ]}
                >
                  Lưu
                </Text>
              )}
            </Pressable>
          ) : undefined
        }
        initialHeightRatio={
          sheetKey === 'settings' || sheetKey === 'music' ? 0.78 : 0.66
        }
        expandedHeightRatio={0.92}
      >
        {renderBody()}
      </BottomSheet>
      <PlacePickerModal
        visible={hometownMapOpen}
        api={api}
        initialPlace={
          profile?.advanced?.hometown?.trim()
            ? {
                name: profile.advanced.hometown.trim(),
                ...(hometownCoords ?? {}),
              }
            : null
        }
        onClose={() => setHometownMapOpen(false)}
        onSelect={place => {
          const label = (place.name || place.address || '').trim();
          if (label && profile) {
            setHometownCoords({
              latitude: place.latitude,
              longitude: place.longitude,
            });
            onEdit({
              advanced: { ...profile.advanced, hometown: label },
            });
          }
          setHometownMapOpen(false);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sheetStack: {
    gap: 14,
    paddingTop: 4,
  },
  card: {
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  mapPickBtn: {
    height: 46,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mapPickBtnText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  disabled: {
    opacity: 0.55,
  },
  cardLabel: {
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  topGap: {
    marginTop: 6,
  },
  hintText: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  headerSaveBtn: {
    height: 34,
    minWidth: 62,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  menuCard: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderRadius: 14,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    flex: 1,
    fontFamily: fonts.strong,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillChoice: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  pillChoiceText: {
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  goalCard: {
    width: '48.2%',
    borderRadius: 20,
    padding: 16,
    gap: 8,
    minHeight: 124,
    justifyContent: 'space-between',
  },
  goalTitle: {
    fontFamily: fonts.strong,
    fontSize: 15,
    lineHeight: 20,
  },
  goalSub: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
  progressTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  optionList: {
    gap: 10,
  },
  starterRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
  },
  starterText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  heroCard: {
    borderRadius: 22,
    paddingVertical: 20,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCenter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  heroNumber: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 50,
  },
  heroUnit: {
    fontFamily: fonts.strong,
    fontSize: 18,
  },
  cityTile: {
    width: '48.2%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
  },
  cityText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    flex: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
  },
  optionTitle: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    flex: 1,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  settingCopy: { flex: 1, gap: 2 },
  settingTitle: { fontFamily: fonts.strong, fontSize: 14 },
  completeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  completeText: {
    flex: 1,
    fontFamily: fonts.strong,
    fontSize: 14,
    lineHeight: 20,
  },
  completionSummary: {
    gap: 10,
  },
  completionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  completionPercent: {
    fontFamily: fonts.strong,
    fontSize: 16,
    includeFontPadding: false,
  },
  completionCount: {
    fontFamily: fonts.body,
    fontSize: 13,
    includeFontPadding: false,
  },
  completionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
  },
  completionIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionTextCol: {
    flex: 1,
    gap: 2,
  },
  completionSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  clearHeightBtn: {
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  clearHeightText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.76 },
});
