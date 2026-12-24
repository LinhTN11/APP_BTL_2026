import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, MapPin, Minus, Plus } from 'phosphor-react-native';
import type {
  ExploreTopic,
  ExploreVibe,
  OwnLocationStatus,
  Preferences,
} from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Button,
  Field,
  Palette,
  useSemanticColors,
} from '../../../shared/ui';
import {
  CHILDREN_OPTIONS,
  DATING_GOAL_OPTIONS,
  EDUCATION_PRESETS,
} from '../../profile/constants/profileOptions';

export type FilterSheetKey =
  | null
  | 'gender'
  | 'location'
  | 'age'
  | 'radius'
  | 'topic'
  | 'vibe'
  | 'mbti'
  | 'music'
  | 'datingGoal'
  | 'education'
  | 'children'
  | 'height'
  | 'hometown'
  | 'religion';

export const DEFAULT_EXPLORE_TOPICS: ReadonlyArray<ExploreTopic> = [
  { id: 'coffee', label: 'Cà phê & Sách', keywords: [] },
  { id: 'sport', label: 'Thể thao', keywords: [] },
  { id: 'music', label: 'Âm nhạc & Indie', keywords: [] },
  { id: 'travel', label: 'Du lịch', keywords: [] },
  { id: 'food', label: 'Ẩm thực', keywords: [] },
];

export const DEFAULT_EXPLORE_VIBES: ReadonlyArray<ExploreVibe> = [
  { id: 'warm', label: 'Ấm áp & Chân thành', datingGoals: ['relationship'] },
  { id: 'playful', label: 'Vui vẻ & Nhẹ nhàng', datingGoals: ['casual', 'friendship'] },
  { id: 'deep', label: 'Sâu sắc & Lâu dài', datingGoals: ['relationship'] },
  { id: 'open', label: 'Cởi mở & Kết bạn', datingGoals: ['friendship', 'unsure'] },
];

export const MBTI_OPTIONS: ReadonlyArray<string> = [
  'INFP',
  'ENFP',
  'INFJ',
  'ENFJ',
  'INTJ',
  'INTP',
  'ENTP',
  'ISFJ',
  'ESFJ',
  'ISTJ',
  'ESFP',
  'ISFP',
];

const AGE_PRESETS: ReadonlyArray<[number, number]> = [
  [18, 25],
  [20, 30],
  [22, 35],
  [18, 45],
];

const RADIUS_PRESETS: ReadonlyArray<number> = [5, 15, 30, 50, 80, 100];

const SHEET_TITLES: Record<Exclude<FilterSheetKey, null>, string> = {
  gender: 'Quan Tâm Tới',
  location: 'Địa điểm',
  age: 'Độ tuổi',
  radius: 'Khoảng cách tối đa',
  topic: 'Sở thích & Chủ đề',
  vibe: 'Vibe hẹn hò',
  mbti: 'Tính cách MBTI',
  music: 'Gu âm nhạc',
  datingGoal: 'Đang tìm kiếm',
  education: 'Giáo dục',
  children: 'Gia đình tương lai',
  height: 'Chiều cao',
  hometown: 'Quê quán',
  religion: 'Tôn giáo',
};

function OptionPill({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const activeBg = isDark ? '#FFFFFF' : '#141519';
  const activeFg = isDark ? '#111216' : '#FFFFFF';
  const idleBorder = isDark ? 'rgba(255,255,255,0.28)' : p.border;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionPill,
        selected
          ? { backgroundColor: activeBg, borderColor: activeBg }
          : { backgroundColor: 'transparent', borderColor: idleBorder },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.optionPillText,
          { color: selected ? activeFg : p.ink },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function PresetPill({
  label,
  active,
  disabled,
  onPress,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const inputBg = isDark ? '#242733' : '#F1F3F8';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pillChoice,
        { backgroundColor: active ? p.primary : inputBg },
        disabled && styles.disabled,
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
}

export function QuickExploreSheet({
  activeKind,
  topics,
  vibes,
  topic,
  vibe,
  mbti,
  music,
  busy,
  onClose,
  onApply,
}: {
  activeKind: 'topic' | 'vibe' | 'mbti' | 'music' | null;
  topics: ReadonlyArray<ExploreTopic>;
  vibes: ReadonlyArray<ExploreVibe>;
  topic: string;
  vibe: string;
  mbti: string;
  music: string;
  busy: boolean;
  onClose: () => void;
  onApply: (next: {
    topic?: string;
    vibe?: string;
    mbti?: string;
    music?: string;
  }) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const [musicDraft, setMusicDraft] = useState(music);

  useEffect(() => {
    if (activeKind === 'music') {
      setMusicDraft(music);
    }
  }, [activeKind, music]);

  if (!activeKind) {
    return null;
  }

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  return (
    <BottomSheet
      visible={!!activeKind}
      useModal
      expandable={false}
      initialHeightRatio={activeKind === 'music' ? 0.44 : 0.48}
      title={SHEET_TITLES[activeKind]}
      onClose={onClose}
    >
      <View style={styles.sheetBody}>
        {activeKind === 'topic' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!topic}
              disabled={busy}
              onPress={() => {
                onApply({ topic: '' });
                onClose();
              }}
            />
            {topics.map(item => (
              <OptionPill
                key={item.id}
                label={item.label}
                selected={topic === item.id}
                disabled={busy}
                onPress={() => {
                  onApply({ topic: topic === item.id ? '' : item.id });
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeKind === 'vibe' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!vibe}
              disabled={busy}
              onPress={() => {
                onApply({ vibe: '' });
                onClose();
              }}
            />
            {vibes.map(item => (
              <OptionPill
                key={item.id}
                label={item.label}
                selected={vibe === item.id}
                disabled={busy}
                onPress={() => {
                  onApply({ vibe: vibe === item.id ? '' : item.id });
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeKind === 'mbti' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!mbti}
              disabled={busy}
              onPress={() => {
                onApply({ mbti: '' });
                onClose();
              }}
            />
            {MBTI_OPTIONS.map(code => (
              <OptionPill
                key={code}
                label={code}
                selected={mbti === code}
                disabled={busy}
                onPress={() => {
                  onApply({ mbti: mbti === code ? '' : code });
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeKind === 'music' && (
          <View style={styles.formStack}>
            <Text style={[styles.sheetHint, { color: mutedFg }]}>
              Tìm theo nghệ sĩ hoặc thể loại nhạc trong hồ sơ người khác.
            </Text>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Field
                label="Nghệ sĩ / thể loại"
                value={musicDraft}
                editable={!busy}
                pill
                borderless
                backgroundColor={inputBg}
                onChangeText={setMusicDraft}
              />
            </View>
            <View style={styles.inlineBtnRow}>
              <View style={styles.flex1}>
                <Button
                  compact
                  pill
                  primary
                  label="Áp dụng lọc nhạc"
                  disabled={busy}
                  onPress={() => {
                    onApply({ music: musicDraft.trim() });
                    onClose();
                  }}
                />
              </View>
              {!!music && (
                <Button
                  compact
                  pill
                  secondary
                  label="Xóa tiêu chí"
                  disabled={busy}
                  onPress={() => {
                    setMusicDraft('');
                    onApply({ music: '' });
                    onClose();
                  }}
                />
              )}
            </View>
          </View>
        )}
      </View>
    </BottomSheet>
  );
}

export function DiscoveryFilterSheets({
  activeSheet,
  preferences,
  appliedPreferences,
  locationStatus,
  topics,
  vibes,
  topic,
  vibe,
  mbti,
  music,
  busy,
  onClose,
  onToggleGender,
  onSetGenders,
  onChangeNumber,
  onChangeAdvanced,
  onAutoSave,
  onApplyExplore,
  onUpdateLocation,
  onOpenSettings,
}: {
  activeSheet: FilterSheetKey;
  preferences: Preferences;
  appliedPreferences: Preferences | null;
  locationStatus: OwnLocationStatus | null;
  topics: ReadonlyArray<ExploreTopic>;
  vibes: ReadonlyArray<ExploreVibe>;
  topic: string;
  vibe: string;
  mbti: string;
  music: string;
  busy: boolean;
  onClose: () => void;
  onToggleGender: (value: string) => Preferences;
  onSetGenders: (next: string[]) => Preferences;
  onChangeNumber: (
    key: 'minAge' | 'maxAge' | 'radiusKm',
    value: number,
  ) => Preferences;
  onChangeAdvanced: (
    patch: NonNullable<Preferences['advancedFilters']>,
  ) => Preferences;
  onAutoSave?: (next?: Preferences) => void;
  onApplyExplore: (next: {
    topic?: string;
    vibe?: string;
    mbti?: string;
    music?: string;
  }) => void;
  onUpdateLocation: () => void;
  onOpenSettings: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const [musicDraft, setMusicDraft] = useState(music);
  const [hometownDraft, setHometownDraft] = useState(
    preferences.advancedFilters?.hometown ?? '',
  );
  const [religionDraft, setReligionDraft] = useState(
    preferences.advancedFilters?.religion ?? '',
  );
  const [educationDraft, setEducationDraft] = useState(
    preferences.advancedFilters?.education ?? '',
  );

  useEffect(() => {
    if (activeSheet === 'music') {
      setMusicDraft(music);
    } else if (activeSheet === 'hometown') {
      setHometownDraft(preferences.advancedFilters?.hometown ?? '');
    } else if (activeSheet === 'religion') {
      setReligionDraft(preferences.advancedFilters?.religion ?? '');
    } else if (activeSheet === 'education') {
      setEducationDraft(preferences.advancedFilters?.education ?? '');
    }
  }, [activeSheet, music, preferences.advancedFilters]);

  if (!activeSheet) {
    return null;
  }

  const allSelected =
    preferences.genders.includes('male') &&
    preferences.genders.includes('female') &&
    preferences.genders.includes('other');
  const adv = preferences.advancedFilters ?? {};
  const contrastBtnBg = isDark ? '#FFFFFF' : '#141519';
  const contrastBtnFg = isDark ? '#111216' : '#FFFFFF';
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  const commitIfNumericSheet = () => {
    if (
      activeSheet === 'age' ||
      activeSheet === 'radius' ||
      activeSheet === 'height'
    ) {
      onAutoSave?.();
    }
    onClose();
  };

  const adjustAge = (key: 'minAge' | 'maxAge', delta: number) => {
    const raw = preferences[key] + delta;
    if (key === 'minAge') {
      const clamped = Math.max(18, Math.min(preferences.maxAge, raw));
      const next = onChangeNumber('minAge', clamped);
      onAutoSave?.(next);
    } else {
      const clamped = Math.max(preferences.minAge, Math.min(100, raw));
      const next = onChangeNumber('maxAge', clamped);
      onAutoSave?.(next);
    }
  };

  const adjustRadius = (delta: number) => {
    const clamped = Math.max(1, Math.min(1000, preferences.radiusKm + delta));
    const next = onChangeNumber('radiusKm', clamped);
    onAutoSave?.(next);
  };

  return (
    <BottomSheet
      visible={!!activeSheet}
      useModal
      expandable={false}
      initialHeightRatio={
        activeSheet === 'gender' || activeSheet === 'location'
          ? 0.44
          : activeSheet === 'age'
            ? 0.62
            : activeSheet === 'radius'
              ? 0.56
              : 0.48
      }
      title={SHEET_TITLES[activeSheet]}
      onClose={commitIfNumericSheet}
    >
      <View style={styles.sheetBody}>
        {activeSheet === 'gender' && (
          <View style={styles.formStack}>
            <Text style={[styles.sheetLead, { color: p.ink }]}>
              Chọn tất cả lựa chọn đúng với bạn để giúp chúng tôi đề xuất cho
              bạn người phù hợp.
            </Text>
            <View style={styles.pillWrap}>
              <OptionPill
                label="Nam"
                selected={preferences.genders.includes('male')}
                disabled={busy}
                onPress={() => {
                  const next = onToggleGender('male');
                  if (next.genders.length > 0) {
                    onAutoSave?.(next);
                  }
                }}
              />
              <OptionPill
                label="Nữ"
                selected={preferences.genders.includes('female')}
                disabled={busy}
                onPress={() => {
                  const next = onToggleGender('female');
                  if (next.genders.length > 0) {
                    onAutoSave?.(next);
                  }
                }}
              />
              <OptionPill
                label="Nằm ngoài hệ nhị nguyên giới"
                selected={preferences.genders.includes('other')}
                disabled={busy}
                onPress={() => {
                  const next = onToggleGender('other');
                  if (next.genders.length > 0) {
                    onAutoSave?.(next);
                  }
                }}
              />
              <OptionPill
                label="Mọi người"
                selected={allSelected}
                disabled={busy}
                onPress={() => {
                  const next = onSetGenders(['male', 'female', 'other']);
                  onAutoSave?.(next);
                }}
              />
            </View>
            <Text style={[styles.inclusivityNote, { color: mutedFg }]}>
              Nhiệm vụ của chúng tôi là đảm bảo Gặp trở thành một không gian an
              toàn và hòa nhập cho tất cả mọi người.
            </Text>
          </View>
        )}

        {activeSheet === 'location' && (
          <View style={styles.formStack}>
            <Text style={[styles.subHeading, { color: p.ink }]}>
              Địa điểm hiện tại
            </Text>
            <View style={[styles.locationCard, { backgroundColor: cardBg }]}>
              <MapPin size={22} weight="fill" color="#EF4444" />
              <View style={styles.locationCardBody}>
                <Text style={[styles.locationCardTitle, { color: p.ink }]}>
                  {locationStatus?.hasLocation
                    ? 'Vị trí hiện tại'
                    : 'Chưa lưu vị trí riêng'}
                </Text>
                <Text style={[styles.locationCardSub, { color: mutedFg }]}>
                  {locationStatus?.hasLocation
                    ? locationStatus.updatedAt
                      ? new Date(locationStatus.updatedAt).toLocaleString(
                          'vi-VN',
                        )
                      : 'Chưa có thời điểm lưu.'
                    : 'Chưa áp dụng bán kính vì bạn chưa lưu vị trí riêng.'}
                </Text>
                {appliedPreferences && (
                  <Text style={[styles.locationCardSub, { color: mutedFg }]}>
                    {`Bán kính đã lưu: ${appliedPreferences.radiusKm} km`}
                  </Text>
                )}
              </View>
              {locationStatus?.hasLocation && (
                <Check size={20} weight="bold" color="#EF4444" />
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cập nhật vị trí"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={onUpdateLocation}
              style={({ pressed }) => [
                styles.contrastPillBtn,
                { backgroundColor: contrastBtnBg },
                busy && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[styles.contrastPillBtnText, { color: contrastBtnFg }]}
              >
                Cập nhật vị trí
              </Text>
            </Pressable>

            <Button
              compact
              pill
              ghost
              label="Mở cài đặt vị trí"
              disabled={busy}
              onPress={onOpenSettings}
            />
          </View>
        )}

        {activeSheet === 'age' && (
          <View style={styles.formStack}>
            <View style={styles.twoCol}>
              <View style={[styles.ageStepperCard, { backgroundColor: cardBg }]}>
                <Text style={[styles.cardLabel, { color: mutedFg }]}>
                  Từ tuổi
                </Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Giảm tuổi tối thiểu"
                    disabled={busy}
                    onPress={() => adjustAge('minAge', -1)}
                    style={({ pressed }) => [
                      styles.stepperBtnSm,
                      { backgroundColor: inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Minus size={16} weight="bold" color={p.ink} />
                  </Pressable>
                  <Text style={[styles.ageHeroNum, { color: p.ink }]}>
                    {preferences.minAge}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Tăng tuổi tối thiểu"
                    disabled={busy}
                    onPress={() => adjustAge('minAge', 1)}
                    style={({ pressed }) => [
                      styles.stepperBtnSm,
                      { backgroundColor: inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Plus size={16} weight="bold" color={p.ink} />
                  </Pressable>
                </View>
              </View>

              <View style={[styles.ageStepperCard, { backgroundColor: cardBg }]}>
                <Text style={[styles.cardLabel, { color: mutedFg }]}>
                  Đến tuổi
                </Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Giảm tuổi tối đa"
                    disabled={busy}
                    onPress={() => adjustAge('maxAge', -1)}
                    style={({ pressed }) => [
                      styles.stepperBtnSm,
                      { backgroundColor: inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Minus size={16} weight="bold" color={p.ink} />
                  </Pressable>
                  <Text style={[styles.ageHeroNum, { color: p.ink }]}>
                    {preferences.maxAge}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Tăng tuổi tối đa"
                    disabled={busy}
                    onPress={() => adjustAge('maxAge', 1)}
                    style={({ pressed }) => [
                      styles.stepperBtnSm,
                      { backgroundColor: inputBg },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Plus size={16} weight="bold" color={p.ink} />
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Text style={[styles.cardLabel, { color: mutedFg }]}>
                Chọn nhanh
              </Text>
              <View style={styles.pillWrap}>
                {AGE_PRESETS.map(([min, max]) => (
                  <PresetPill
                    key={`${min}-${max}`}
                    label={`${min}–${max}`}
                    active={
                      preferences.minAge === min && preferences.maxAge === max
                    }
                    disabled={busy}
                    onPress={() => {
                      onChangeNumber('minAge', min);
                      const next = onChangeNumber('maxAge', max);
                      onAutoSave?.(next);
                    }}
                  />
                ))}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Text style={[styles.cardLabel, { color: mutedFg }]}>
                Nhập trực tiếp
              </Text>
              <View style={styles.twoCol}>
                <View style={styles.flex1}>
                  <Field
                    label="Tuổi tối thiểu"
                    numeric
                    pill
                    borderless
                    backgroundColor={inputBg}
                    editable={!busy}
                    value={String(preferences.minAge)}
                    onChangeText={text =>
                      onChangeNumber('minAge', Number(text))
                    }
                  />
                </View>
                <View style={styles.flex1}>
                  <Field
                    label="Tuổi tối đa"
                    numeric
                    pill
                    borderless
                    backgroundColor={inputBg}
                    editable={!busy}
                    value={String(preferences.maxAge)}
                    onChangeText={text =>
                      onChangeNumber('maxAge', Number(text))
                    }
                  />
                </View>
              </View>
            </View>
          </View>
        )}

        {activeSheet === 'radius' && (
          <View style={styles.formStack}>
            <View style={[styles.heroCard, { backgroundColor: cardBg }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Giảm 5 km"
                disabled={busy}
                onPress={() => adjustRadius(-5)}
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
                  {String(preferences.radiusKm)}
                </Text>
                <Text style={[styles.heroUnit, { color: mutedFg }]}>km</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tăng 5 km"
                disabled={busy}
                onPress={() => adjustRadius(5)}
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
              <Text style={[styles.cardLabel, { color: mutedFg }]}>
                Chọn nhanh
              </Text>
              <View style={styles.pillWrap}>
                {RADIUS_PRESETS.map(km => (
                  <PresetPill
                    key={km}
                    label={`${km} km`}
                    active={preferences.radiusKm === km}
                    disabled={busy}
                    onPress={() => {
                      const next = onChangeNumber('radiusKm', km);
                      onAutoSave?.(next);
                    }}
                  />
                ))}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Field
                label="Bán kính km"
                numeric
                pill
                borderless
                backgroundColor={inputBg}
                editable={!busy}
                value={String(preferences.radiusKm)}
                onChangeText={text => onChangeNumber('radiusKm', Number(text))}
              />
            </View>
          </View>
        )}

        {activeSheet === 'topic' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!topic}
              disabled={busy}
              onPress={() => {
                onApplyExplore({ topic: '' });
                onClose();
              }}
            />
            {topics.map(item => (
              <OptionPill
                key={item.id}
                label={item.label}
                selected={topic === item.id}
                disabled={busy}
                onPress={() => {
                  onApplyExplore({ topic: topic === item.id ? '' : item.id });
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeSheet === 'vibe' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!vibe}
              disabled={busy}
              onPress={() => {
                onApplyExplore({ vibe: '' });
                onClose();
              }}
            />
            {vibes.map(item => (
              <OptionPill
                key={item.id}
                label={item.label}
                selected={vibe === item.id}
                disabled={busy}
                onPress={() => {
                  onApplyExplore({ vibe: vibe === item.id ? '' : item.id });
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeSheet === 'mbti' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!mbti}
              disabled={busy}
              onPress={() => {
                onApplyExplore({ mbti: '' });
                onClose();
              }}
            />
            {MBTI_OPTIONS.map(code => (
              <OptionPill
                key={code}
                label={code}
                selected={mbti === code}
                disabled={busy}
                onPress={() => {
                  onApplyExplore({ mbti: mbti === code ? '' : code });
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeSheet === 'music' && (
          <View style={styles.formStack}>
            <Text style={[styles.sheetHint, { color: mutedFg }]}>
              Tìm theo nghệ sĩ hoặc thể loại nhạc trong hồ sơ người khác.
            </Text>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Field
                label="Nghệ sĩ / thể loại"
                pill
                borderless
                backgroundColor={inputBg}
                value={musicDraft}
                editable={!busy}
                onChangeText={setMusicDraft}
              />
            </View>
            <View style={styles.inlineBtnRow}>
              <View style={styles.flex1}>
                <Button
                  compact
                  pill
                  primary
                  label="Áp dụng lọc nhạc"
                  disabled={busy}
                  onPress={() => {
                    onApplyExplore({ music: musicDraft.trim() });
                    onClose();
                  }}
                />
              </View>
              {!!music && (
                <Button
                  compact
                  pill
                  secondary
                  label="Xóa tiêu chí"
                  disabled={busy}
                  onPress={() => {
                    setMusicDraft('');
                    onApplyExplore({ music: '' });
                    onClose();
                  }}
                />
              )}
            </View>
          </View>
        )}

        {activeSheet === 'datingGoal' && (
          <View style={styles.pillWrap}>
            <OptionPill
              label="Tất cả"
              selected={!adv.datingGoal}
              disabled={busy}
              onPress={() => {
                const next = onChangeAdvanced({ datingGoal: null });
                onAutoSave?.(next);
                onClose();
              }}
            />
            {DATING_GOAL_OPTIONS.map(([code, label]) => (
              <OptionPill
                key={code}
                label={label}
                selected={adv.datingGoal === code}
                disabled={busy}
                onPress={() => {
                  const next = onChangeAdvanced({
                    datingGoal: adv.datingGoal === code ? null : code,
                  });
                  onAutoSave?.(next);
                  onClose();
                }}
              />
            ))}
          </View>
        )}

        {activeSheet === 'education' && (
          <View style={styles.formStack}>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Text style={[styles.cardLabel, { color: mutedFg }]}>
                Chọn nhanh
              </Text>
              <View style={styles.pillWrap}>
                {EDUCATION_PRESETS.map(edu => (
                  <PresetPill
                    key={edu}
                    label={edu}
                    active={educationDraft === edu}
                    disabled={busy}
                    onPress={() => {
                      setEducationDraft(edu);
                      const next = onChangeAdvanced({ education: edu });
                      onAutoSave?.(next);
                      onClose();
                    }}
                  />
                ))}
              </View>
            </View>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Field
                label="Học vấn"
                pill
                borderless
                backgroundColor={inputBg}
                value={educationDraft}
                editable={!busy}
                onChangeText={setEducationDraft}
              />
            </View>
            <View style={styles.inlineBtnRow}>
              <View style={styles.flex1}>
                <Button
                  compact
                  pill
                  primary
                  label="Áp dụng"
                  disabled={busy}
                  onPress={() => {
                    const next = onChangeAdvanced({
                      education: educationDraft.trim() || null,
                    });
                    onAutoSave?.(next);
                    onClose();
                  }}
                />
              </View>
              <Button
                compact
                pill
                secondary
                label="Xóa tiêu chí"
                disabled={busy}
                onPress={() => {
                  setEducationDraft('');
                  const next = onChangeAdvanced({ education: null });
                  onAutoSave?.(next);
                  onClose();
                }}
              />
            </View>
          </View>
        )}

        {activeSheet === 'children' && (
          <View style={styles.pillWrap}>
            {CHILDREN_OPTIONS.filter(([code]) => code !== 'prefer_not_to_say').map(
              ([code, label]) => (
                <OptionPill
                  key={code || 'all'}
                  label={code ? label : 'Tất cả'}
                  selected={code ? adv.children === code : !adv.children}
                  disabled={busy}
                  onPress={() => {
                    const next = onChangeAdvanced({ children: code || null });
                    onAutoSave?.(next);
                    onClose();
                  }}
                />
              ),
            )}
          </View>
        )}

        {activeSheet === 'height' && (
          <View style={styles.formStack}>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <View style={styles.twoCol}>
                <View style={styles.flex1}>
                  <Field
                    label="Chiều cao tối thiểu (cm)"
                    numeric
                    pill
                    borderless
                    backgroundColor={inputBg}
                    editable={!busy}
                    value={adv.minHeightCm != null ? String(adv.minHeightCm) : ''}
                    onChangeText={text => {
                      const n = text.trim() ? Number(text) : null;
                      onChangeAdvanced({
                        minHeightCm: n !== null && Number.isFinite(n) ? n : null,
                      });
                    }}
                  />
                </View>
                <View style={styles.flex1}>
                  <Field
                    label="Chiều cao tối đa (cm)"
                    numeric
                    pill
                    borderless
                    backgroundColor={inputBg}
                    editable={!busy}
                    value={adv.maxHeightCm != null ? String(adv.maxHeightCm) : ''}
                    onChangeText={text => {
                      const n = text.trim() ? Number(text) : null;
                      onChangeAdvanced({
                        maxHeightCm: n !== null && Number.isFinite(n) ? n : null,
                      });
                    }}
                  />
                </View>
              </View>
            </View>
            <Button
              compact
              pill
              secondary
              label="Xóa tiêu chí"
              disabled={busy}
              onPress={() => {
                const next = onChangeAdvanced({
                  minHeightCm: null,
                  maxHeightCm: null,
                });
                onAutoSave?.(next);
                onClose();
              }}
            />
          </View>
        )}

        {activeSheet === 'hometown' && (
          <View style={styles.formStack}>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Field
                label="Quê quán"
                pill
                borderless
                backgroundColor={inputBg}
                value={hometownDraft}
                editable={!busy}
                onChangeText={setHometownDraft}
              />
            </View>
            <View style={styles.inlineBtnRow}>
              <View style={styles.flex1}>
                <Button
                  compact
                  pill
                  primary
                  label="Áp dụng"
                  disabled={busy}
                  onPress={() => {
                    const next = onChangeAdvanced({
                      hometown: hometownDraft.trim() || null,
                    });
                    onAutoSave?.(next);
                    onClose();
                  }}
                />
              </View>
              <Button
                compact
                pill
                secondary
                label="Xóa tiêu chí"
                disabled={busy}
                onPress={() => {
                  setHometownDraft('');
                  const next = onChangeAdvanced({ hometown: null });
                  onAutoSave?.(next);
                  onClose();
                }}
              />
            </View>
          </View>
        )}

        {activeSheet === 'religion' && (
          <View style={styles.formStack}>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <Field
                label="Tôn giáo"
                pill
                borderless
                backgroundColor={inputBg}
                value={religionDraft}
                editable={!busy}
                onChangeText={setReligionDraft}
              />
            </View>
            <View style={styles.inlineBtnRow}>
              <View style={styles.flex1}>
                <Button
                  compact
                  pill
                  primary
                  label="Áp dụng"
                  disabled={busy}
                  onPress={() => {
                    const next = onChangeAdvanced({
                      religion: religionDraft.trim() || null,
                    });
                    onAutoSave?.(next);
                    onClose();
                  }}
                />
              </View>
              <Button
                compact
                pill
                secondary
                label="Xóa tiêu chí"
                disabled={busy}
                onPress={() => {
                  setReligionDraft('');
                  const next = onChangeAdvanced({ religion: null });
                  onAutoSave?.(next);
                  onClose();
                }}
              />
            </View>
          </View>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetBody: {
    paddingTop: 4,
    paddingBottom: 18,
  },
  formStack: {
    gap: 12,
  },
  card: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  cardLabel: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    padding: 16,
  },
  heroCenter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  heroNumber: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
  },
  heroUnit: {
    fontFamily: fonts.strong,
    fontSize: 16,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageStepperCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
    gap: 10,
    alignItems: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  stepperBtnSm: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageHeroNum: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 32,
  },
  pillChoice: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillChoiceText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  sheetLead: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  sheetHint: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  subHeading: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionPill: {
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPillText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  inclusivityNote: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    padding: 16,
  },
  locationCardBody: {
    flex: 1,
    gap: 2,
  },
  locationCardTitle: {
    fontFamily: fonts.strong,
    fontSize: 15,
  },
  locationCardSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  contrastPillBtn: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  contrastPillBtnText: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  inlineBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.72,
  },
});
