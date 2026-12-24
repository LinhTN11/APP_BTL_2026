import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Brain,
  CaretRight,
  Compass,
  Eye,
  GraduationCap,
  Heart,
  House,
  MusicNotes,
  Plus,
  Ruler,
  Sparkle,
  SquaresFour,
  Users,
} from 'phosphor-react-native';
import type {
  EntitlementSummary,
  ExploreTopic,
  ExploreVibe,
  OwnLocationStatus,
  Preferences,
} from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Feedback,
  Label,
  Palette,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import {
  CHILDREN_LABELS,
  DATING_GOAL_LABELS,
} from '../../profile/constants/profileOptions';
import {
  DEFAULT_EXPLORE_TOPICS,
  DEFAULT_EXPLORE_VIBES,
  DiscoveryFilterSheets,
  type FilterSheetKey,
} from './DiscoveryFilterSheets';

function formatGendersSummary(genders: string[]): string {
  if (!genders.length) {
    return 'Chọn giới tính';
  }
  if (
    genders.includes('male') &&
    genders.includes('female') &&
    genders.includes('other')
  ) {
    return 'Mọi người';
  }
  const map: Record<string, string> = {
    female: 'Nữ',
    male: 'Nam',
    other: 'Phi nhị nguyên',
  };
  return genders.map(g => map[g] ?? g).join(', ');
}

function CriteriaChip({
  icon,
  label,
  value,
  locked,
  disabled,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
  locked?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const hasValue = !!value;
  const bg = hasValue
    ? isDark
      ? '#FFFFFF'
      : '#141519'
    : isDark
      ? '#171920'
      : p.soft;
  const fg = hasValue ? (isDark ? '#111216' : '#FFFFFF') : p.ink;
  const metaFg = hasValue
    ? isDark
      ? '#3F4554'
      : 'rgba(255,255,255,0.75)'
    : p.muted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: hasValue, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.criteriaChip,
        { backgroundColor: bg },
        locked && styles.criteriaChipLocked,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {icon}
      <Text numberOfLines={1} style={[styles.criteriaChipLabel, { color: fg }]}>
        {value ? value : label}
      </Text>
      {!hasValue && <Plus size={14} weight="bold" color={metaFg} />}
    </Pressable>
  );
}

export function DiscoveryFilterScreen({
  preferences,
  appliedPreferences,
  locationStatus,
  radiusReason,
  entitlement,
  topics,
  vibes,
  topic,
  vibe,
  mbti,
  music,
  draftDiffers,
  task,
  onClose,
  onToggleGender,
  onSetGenders,
  onChangeNumber,
  onChangeAdvanced,
  onAutoSave,
  onApplyExplore,
  onUpdateLocation,
  onOpenSettings,
  onOpenPremium,
  onRefresh,
}: {
  preferences: Preferences;
  appliedPreferences: Preferences | null;
  locationStatus: OwnLocationStatus | null;
  radiusReason?: string;
  entitlement?: EntitlementSummary | null;
  topics?: ReadonlyArray<ExploreTopic> | null;
  vibes?: ReadonlyArray<ExploreVibe> | null;
  topic: string;
  vibe: string;
  mbti: string;
  music: string;
  draftDiffers: boolean;
  task: Task;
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
  onOpenPremium?: () => void;
  onRefresh?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const { isDark } = semantic;
  const [activeSheet, setActiveSheet] = useState<FilterSheetKey>(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeSheet) {
        setActiveSheet(null);
        return true;
      }
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [activeSheet, onClose]);

  const canUseAdvanced = !!entitlement?.features?.advancedFilters;
  const adv = preferences.advancedFilters ?? {};
  const availableTopics = topics?.length ? topics : DEFAULT_EXPLORE_TOPICS;
  const availableVibes = vibes?.length ? vibes : DEFAULT_EXPLORE_VIBES;

  const activeTopicLabel = topic
    ? availableTopics.find(t => t.id === topic)?.label ?? topic
    : null;
  const activeVibeLabel = vibe
    ? availableVibes.find(v => v.id === vibe)?.label ?? vibe
    : null;
  const heightSummary =
    adv.minHeightCm != null || adv.maxHeightCm != null
      ? `${adv.minHeightCm ?? '…'}–${adv.maxHeightCm ?? '…'} cm`
      : null;

  const screenBg = isDark ? '#0B0C0F' : p.bg;
  const inlinePillBg = isDark ? '#1A1C23' : p.soft;
  const inlinePillFg = p.ink;
  const upsellCardBg = isDark ? '#14161D' : p.surface;
  const unlockBtnBg = isDark ? '#FFFFFF' : '#141519';
  const unlockBtnFg = isDark ? '#111216' : '#FFFFFF';
  const medallionBg1 = isDark ? '#2A2D37' : '#E9ECF2';
  const medallionBg2 = isDark ? '#242731' : '#DDE2EC';
  const medallionBg3 = isDark ? '#1F222C' : '#D3D9E6';
  const iconColor = (active: boolean) =>
    active ? (isDark ? '#111216' : '#FFFFFF') : p.muted;

  const openPremiumOrSheet = (key: FilterSheetKey) => {
    if (!canUseAdvanced) {
      onOpenPremium?.();
      return;
    }
    setActiveSheet(key);
  };

  const hasExploreFilter = !!(topic || vibe || mbti || music);

  return (
    <View style={[styles.root, { backgroundColor: screenBg }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại khám phá"
          hitSlop={8}
          onPress={onClose}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <ArrowLeft size={22} weight="bold" color={p.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: p.ink }]}>
          Tiêu chí của tôi
        </Text>
        {onRefresh ? (
          <Button
            compact
            pill
            ghost
            label="Tải lại khám phá"
            disabled={task.busy}
            onPress={onRefresh}
          />
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Feedback task={task} />

        <View style={styles.sentenceBlock}>
          <View style={styles.sentenceRow}>
            <Text style={[styles.sentenceText, { color: p.ink }]}>
              Đang tìm
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quan Tâm Tới"
              disabled={task.busy}
              onPress={() => setActiveSheet('gender')}
              style={({ pressed }) => [
                styles.inlinePill,
                { backgroundColor: inlinePillBg },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.inlinePillText, { color: inlinePillFg }]}>
                {formatGendersSummary(preferences.genders)}
              </Text>
              <CaretRight size={13} weight="bold" color={p.muted} />
            </Pressable>

            <Text style={[styles.sentenceText, { color: p.ink }]}>ở</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Địa điểm"
              disabled={task.busy}
              onPress={() => setActiveSheet('location')}
              style={({ pressed }) => [
                styles.inlinePill,
                { backgroundColor: inlinePillBg },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.inlinePillText, { color: inlinePillFg }]}>
                {locationStatus?.hasLocation
                  ? 'Vị trí hiện tại'
                  : 'Chưa có vị trí'}
              </Text>
              <CaretRight size={13} weight="bold" color={p.muted} />
            </Pressable>

            <Text style={[styles.sentenceText, { color: p.ink }]}>
              , độ tuổi
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Độ tuổi"
              disabled={task.busy}
              onPress={() => setActiveSheet('age')}
              style={({ pressed }) => [
                styles.inlinePill,
                { backgroundColor: inlinePillBg },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.inlinePillText, { color: inlinePillFg }]}>
                {`${preferences.minAge} - ${preferences.maxAge}`}
              </Text>
              <CaretRight size={13} weight="bold" color={p.muted} />
            </Pressable>

            <Text style={[styles.sentenceText, { color: p.ink }]}>
              , cách xa không quá
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Khoảng cách tối đa"
              disabled={task.busy}
              onPress={() => setActiveSheet('radius')}
              style={({ pressed }) => [
                styles.inlinePill,
                { backgroundColor: inlinePillBg },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.inlinePillText, { color: inlinePillFg }]}>
                {`${preferences.radiusKm}km.`}
              </Text>
              <CaretRight size={13} weight="bold" color={p.muted} />
            </Pressable>
          </View>

          <View style={styles.statusCaptionWrap}>
            {appliedPreferences && (
              <Text style={[styles.statusCaption, { color: p.muted }]}>
                {`Bán kính đã lưu: ${appliedPreferences.radiusKm} km`}
                {locationStatus
                  ? locationStatus.hasLocation
                    ? locationStatus.updatedAt
                      ? ` · ${new Date(locationStatus.updatedAt).toLocaleString('vi-VN')}`
                      : ' · Đã lưu vị trí riêng'
                    : ' · Chưa áp dụng bán kính vì bạn chưa lưu vị trí riêng.'
                  : ''}
              </Text>
            )}
            {!!radiusReason && (
              <Text style={[styles.statusCaption, { color: p.muted }]}>
                {radiusReason}
              </Text>
            )}
          </View>
        </View>

        <View
          style={[
            styles.goldCard,
            { backgroundColor: upsellCardBg },
          ]}
        >
          <View style={styles.goldBrandRow}>
            <Text style={[styles.goldWordmark, { color: p.ink }]}>GẶP</Text>
            <View style={styles.goldBadge}>
              <Text style={styles.goldBadgeText}>GOLD</Text>
            </View>
          </View>
          <Text style={[styles.goldHeadline, { color: p.ink }]}>
            Tương hợp đúng ý bạn hơn với các tiêu chí lựa chọn cao cấp.
          </Text>
          <Text style={[styles.goldSubtext, { color: p.muted }]}>
            Đặt các tiêu chí lựa chọn cao cấp để xem các hồ sơ hợp vibe hơn với
            Gặp Plus &amp; Gold.
          </Text>
          <View style={styles.goldFooterRow}>
            <View style={styles.medallionRow}>
              <View style={[styles.medallion, { backgroundColor: medallionBg1 }]}>
                <Heart size={18} weight="fill" color={p.accent} />
              </View>
              <View
                style={[
                  styles.medallion,
                  styles.medallionOverlap,
                  { backgroundColor: medallionBg2 },
                ]}
              >
                <Sparkle size={18} weight="fill" color="#EAB308" />
              </View>
              <View
                style={[
                  styles.medallion,
                  styles.medallionOverlap,
                  { backgroundColor: medallionBg3 },
                ]}
              >
                <Compass size={18} weight="fill" color="#60A5FA" />
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={canUseAdvanced ? 'Đã mở khóa' : 'Mở khóa'}
              onPress={onOpenPremium}
              style={({ pressed }) => [
                styles.unlockPill,
                { backgroundColor: unlockBtnBg },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.unlockPillText, { color: unlockBtnFg }]}>
                {canUseAdvanced ? 'Đã mở khóa' : 'Mở khóa'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: p.ink }]}>
            Thông tin cơ bản
          </Text>
          <View style={styles.chipWrap}>
            <CriteriaChip
              icon={
                <SquaresFour
                  size={15}
                  weight="fill"
                  color={iconColor(!!activeTopicLabel)}
                />
              }
              label="Sở thích"
              value={activeTopicLabel}
              disabled={task.busy}
              onPress={() => setActiveSheet('topic')}
            />
            <CriteriaChip
              icon={
                <Eye
                  size={15}
                  weight="fill"
                  color={iconColor(!!adv.datingGoal)}
                />
              }
              label="Đang tìm kiếm"
              value={
                adv.datingGoal
                  ? DATING_GOAL_LABELS[adv.datingGoal] ?? adv.datingGoal
                  : null
              }
              locked={!canUseAdvanced}
              disabled={task.busy}
              onPress={() => openPremiumOrSheet('datingGoal')}
            />
            <CriteriaChip
              icon={
                <GraduationCap
                  size={15}
                  weight="fill"
                  color={iconColor(!!adv.education)}
                />
              }
              label="Giáo dục"
              value={adv.education}
              locked={!canUseAdvanced}
              disabled={task.busy}
              onPress={() => openPremiumOrSheet('education')}
            />
            <CriteriaChip
              icon={
                <Users
                  size={15}
                  weight="fill"
                  color={iconColor(!!adv.children)}
                />
              }
              label="Gia đình tương lai"
              value={
                adv.children
                  ? CHILDREN_LABELS[adv.children] ?? adv.children
                  : null
              }
              locked={!canUseAdvanced}
              disabled={task.busy}
              onPress={() => openPremiumOrSheet('children')}
            />
            <CriteriaChip
              icon={
                <Ruler
                  size={15}
                  weight="bold"
                  color={iconColor(!!heightSummary)}
                />
              }
              label="Chiều cao"
              value={heightSummary}
              locked={!canUseAdvanced}
              disabled={task.busy}
              onPress={() => openPremiumOrSheet('height')}
            />
            <CriteriaChip
              icon={
                <House
                  size={15}
                  weight="fill"
                  color={iconColor(!!adv.hometown)}
                />
              }
              label="Quê quán"
              value={adv.hometown}
              locked={!canUseAdvanced}
              disabled={task.busy}
              onPress={() => openPremiumOrSheet('hometown')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: p.ink }]}>
            Phong cách sống
          </Text>
          <View style={styles.chipWrap}>
            <CriteriaChip
              icon={
                <Compass
                  size={15}
                  weight="fill"
                  color={iconColor(!!activeVibeLabel)}
                />
              }
              label="Vibe hẹn hò"
              value={activeVibeLabel}
              disabled={task.busy}
              onPress={() => setActiveSheet('vibe')}
            />
            <CriteriaChip
              icon={
                <Brain size={15} weight="fill" color={iconColor(!!mbti)} />
              }
              label="Tính cách MBTI"
              value={mbti || null}
              disabled={task.busy}
              onPress={() => setActiveSheet('mbti')}
            />
            <CriteriaChip
              icon={
                <MusicNotes
                  size={15}
                  weight="fill"
                  color={iconColor(!!music)}
                />
              }
              label="Gu âm nhạc"
              value={music || null}
              disabled={task.busy}
              onPress={() => setActiveSheet('music')}
            />
            <CriteriaChip
              icon={
                <Sparkle
                  size={15}
                  weight="fill"
                  color={iconColor(!!adv.religion)}
                />
              }
              label="Tôn giáo"
              value={adv.religion}
              locked={!canUseAdvanced}
              disabled={task.busy}
              onPress={() => openPremiumOrSheet('religion')}
            />
          </View>
        </View>

        {draftDiffers && (
          <View
            style={[
              styles.draftBanner,
              {
                backgroundColor: semantic.warningSoft,
                borderColor: semantic.warning,
              },
            ]}
          >
            <Label>
              Bản nháp bộ lọc chưa áp dụng. Khám phá vẫn dùng bộ lọc đã lưu trên
              máy chủ.
            </Label>
          </View>
        )}

        {hasExploreFilter && (
          <View style={styles.clearExploreWrap}>
            <Button
              compact
              pill
              secondary
              label="Xóa lọc khám phá"
              disabled={task.busy}
              onPress={() =>
                onApplyExplore({ topic: '', vibe: '', mbti: '', music: '' })
              }
            />
          </View>
        )}
      </ScrollView>

      <DiscoveryFilterSheets
        activeSheet={activeSheet}
        preferences={preferences}
        appliedPreferences={appliedPreferences}
        locationStatus={locationStatus}
        topics={availableTopics}
        vibes={availableVibes}
        topic={topic}
        vibe={vibe}
        mbti={mbti}
        music={music}
        busy={task.busy}
        onClose={() => setActiveSheet(null)}
        onToggleGender={onToggleGender}
        onSetGenders={onSetGenders}
        onChangeNumber={onChangeNumber}
        onChangeAdvanced={onChangeAdvanced}
        onAutoSave={onAutoSave}
        onApplyExplore={onApplyExplore}
        onUpdateLocation={onUpdateLocation}
        onOpenSettings={onOpenSettings}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: fonts.strong,
    fontSize: 18,
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 42,
    gap: 24,
  },
  sentenceBlock: {
    gap: 10,
  },
  sentenceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  sentenceText: {
    fontFamily: fonts.body,
    fontSize: 18,
    lineHeight: 30,
  },
  inlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  inlinePillText: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
    includeFontPadding: false,
  },
  statusCaptionWrap: {
    gap: 3,
  },
  statusCaption: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
  goldCard: {
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  goldBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goldWordmark: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  goldBadge: {
    backgroundColor: '#EAB308',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  goldBadgeText: {
    color: '#141519',
    fontFamily: fonts.strong,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  goldHeadline: {
    fontFamily: fonts.strong,
    fontSize: 17,
    lineHeight: 23,
  },
  goldSubtext: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  goldFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  medallionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  medallion: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionOverlap: {
    marginLeft: -10,
  },
  unlockPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  unlockPillText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  criteriaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  criteriaChipLocked: {
    opacity: 0.72,
  },
  criteriaChipLabel: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  clearExploreWrap: {
    alignItems: 'flex-start',
  },
  draftBanner: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.72,
  },
});
