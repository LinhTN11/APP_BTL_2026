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
  Lightning,
  PencilSimple,
  SlidersHorizontal,
} from 'phosphor-react-native';
import {
  Api,
  type ExploreTaxonomyResponse,
  type Match,
  type Preferences,
} from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { openLocationSettings } from '../../../shared/services/location';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Feedback,
  Label,
  Palette,
  SkeletonBox,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { ProfilePreviewModal } from '../../profile/components/ProfilePreviewModal';
import { SafetyActions } from '../../safety/Safety';
import { DiscoveryActionDock } from '../components/DiscoveryActionDock';
import { DiscoveryFilterScreen } from '../components/DiscoveryFilterScreen';
import {
  DEFAULT_EXPLORE_TOPICS,
  DEFAULT_EXPLORE_VIBES,
  QuickExploreSheet,
} from '../components/DiscoveryFilterSheets';
import { IncompleteProfileBanner } from '../components/IncompleteProfileBanner';
import { SwipeDeck } from '../components/SwipeDeck';
import { getExploreTaxonomy } from '../discoveryApi';
import { useDiscovery } from '../hooks/useDiscovery';

export { ProfileCard } from '../components/ProfileCard';

function TopTabPill({
  label,
  active,
  editable,
  disabled,
  onPress,
}: {
  label: string;
  active: boolean;
  editable?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const activeBorder = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(27,29,36,0.24)';
  const activeBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(27,29,36,0.06)';
  const inactiveFg = isDark ? 'rgba(245,246,250,0.68)' : p.muted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.topPill,
        active && {
          borderWidth: 1,
          borderColor: activeBorder,
          backgroundColor: activeBg,
        },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.topPillText,
          { color: active ? p.ink : inactiveFg },
          active && styles.topPillTextActive,
        ]}
      >
        {label}
      </Text>
      {editable && (
        <PencilSimple
          size={13}
          weight="fill"
          color={active ? p.ink : inactiveFg}
        />
      )}
    </Pressable>
  );
}

export default function Discover({
  api,
  active = true,
  onMatch,
  onEditProfile,
  onOpenPremium,
  onDetailVisibilityChange,
}: {
  api: Api;
  active?: boolean;
  onMatch: (match: Match) => void;
  onEditProfile?: () => void;
  onOpenPremium?: () => void;
  onDetailVisibilityChange?: (open: boolean) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const { isDark } = semantic;
  const task = useTask();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [taxonomy, setTaxonomy] = useState<ExploreTaxonomyResponse | null>(null);
  const [quickExplore, setQuickExplore] = useState<
    'topic' | 'vibe' | 'mbti' | 'music' | null
  >(null);
  const state = useDiscovery({ api, task, onMatch });

  useEffect(() => {
    if (active) {
      onDetailVisibilityChange?.(detailOpen || filtersOpen);
    }
  }, [active, detailOpen, filtersOpen, onDetailVisibilityChange]);

  useEffect(
    () => () => {
      onDetailVisibilityChange?.(false);
    },
    [onDetailVisibilityChange],
  );

  useEffect(() => {
    if (!active || !detailOpen) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setDetailOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [active, detailOpen]);

  const lazyLoadTaxonomy = () => {
    if (taxonomy) {
      return;
    }
    void getExploreTaxonomy(api)
      .then(result => setTaxonomy(result))
      .catch(() => null);
  };

  const applyExplorePatch = (next: {
    topic?: string;
    vibe?: string;
    mbti?: string;
    music?: string;
  }) => {
    state
      .applyExploreFilter(
        next.topic !== undefined ? next.topic : state.topic,
        next.vibe !== undefined ? next.vibe : state.vibe,
        next.mbti !== undefined ? next.mbti : state.mbti,
        next.music !== undefined ? next.music : state.music,
      )
      .catch(() => {});
  };

  const openFilters = () => {
    if (task.busy || !state.appliedPreferences) {
      return;
    }
    lazyLoadTaxonomy();
    setFiltersOpen(true);
  };

  const autoSavePreferences = (next?: Preferences) => {
    void task.run(async () => {
      await state.savePreferences(next);
    });
  };

  if (filtersOpen && state.appliedPreferences) {
    return (
      <DiscoveryFilterScreen
        preferences={state.preferences}
        appliedPreferences={state.appliedPreferences}
        locationStatus={state.locationStatus}
        radiusReason={state.loaded && !task.error ? state.radiusReason : undefined}
        entitlement={state.entitlement}
        topics={taxonomy?.topics ?? DEFAULT_EXPLORE_TOPICS}
        vibes={taxonomy?.vibes ?? DEFAULT_EXPLORE_VIBES}
        topic={state.topic}
        vibe={state.vibe}
        mbti={state.mbti}
        music={state.music}
        draftDiffers={state.draftDiffers}
        task={task}
        onClose={() => setFiltersOpen(false)}
        onToggleGender={state.toggleGender}
        onSetGenders={state.setGenders}
        onChangeNumber={state.changePreferenceNumber}
        onChangeAdvanced={state.changeAdvancedFilter}
        onAutoSave={autoSavePreferences}
        onApplyExplore={applyExplorePatch}
        onUpdateLocation={() => {
          void state.updateLocation();
        }}
        onOpenSettings={() => {
          void task.run(openLocationSettings);
        }}
        onOpenPremium={() => {
          setFiltersOpen(false);
          onOpenPremium?.();
        }}
        onRefresh={() => {
          void task.run(state.refresh);
        }}
      />
    );
  }

  const availableTopics = taxonomy?.topics?.length
    ? taxonomy.topics
    : DEFAULT_EXPLORE_TOPICS;
  const availableVibes = taxonomy?.vibes?.length
    ? taxonomy.vibes
    : DEFAULT_EXPLORE_VIBES;
  const barTopics = availableTopics.filter(t => t.id !== 'music');
  const isForYouActive =
    !state.topic && !state.vibe && !state.mbti && !state.music;
  const activeVibeLabel = state.vibe
    ? availableVibes.find(v => v.id === state.vibe)?.label ?? 'Theo Vibe'
    : 'Theo Vibe';
  const showFeedback = task.busy || !!task.error || !!task.notice;
  const rootBg = isDark ? '#0B0C0F' : p.bg;

  return (
    <View style={[styles.root, { backgroundColor: rootBg }]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bộ lọc cơ bản"
          accessibilityState={{
            disabled: task.busy || !state.appliedPreferences,
          }}
          disabled={task.busy || !state.appliedPreferences}
          hitSlop={6}
          onPress={openFilters}
          style={({ pressed }) => [
            styles.iconBtn,
            (task.busy || !state.appliedPreferences) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <SlidersHorizontal size={23} weight="bold" color={p.ink} />
          {state.draftDiffers && (
            <View
              style={[styles.draftDot, { backgroundColor: semantic.warning }]}
            />
          )}
        </Pressable>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topTabsContent}
          style={styles.topTabsScroll}
        >
          <TopTabPill
            label="Dành Cho Bạn"
            active={isForYouActive}
            disabled={task.busy}
            onPress={() => {
              if (!isForYouActive) {
                applyExplorePatch({
                  topic: '',
                  vibe: '',
                  mbti: '',
                  music: '',
                });
              }
            }}
          />
          <TopTabPill
            label={activeVibeLabel}
            active={!!state.vibe}
            editable={!!state.vibe}
            disabled={task.busy}
            onPress={() => {
              lazyLoadTaxonomy();
              setQuickExplore('vibe');
            }}
          />
          <TopTabPill
            label={state.mbti ? state.mbti : 'MBTI'}
            active={!!state.mbti}
            editable={!!state.mbti}
            disabled={task.busy}
            onPress={() => setQuickExplore('mbti')}
          />
          <TopTabPill
            label={state.music ? state.music : 'Âm Nhạc'}
            active={!!state.music}
            editable={!!state.music}
            disabled={task.busy}
            onPress={() => setQuickExplore('music')}
          />
          {barTopics.map(item => (
            <TopTabPill
              key={item.id}
              label={item.label}
              active={state.topic === item.id}
              disabled={task.busy}
              onPress={() =>
                applyExplorePatch({
                  topic: state.topic === item.id ? '' : item.id,
                })
              }
            />
          ))}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Boost & Gặp Plus"
          hitSlop={6}
          onPress={() => onOpenPremium?.()}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <Lightning size={22} weight="fill" color="#E879F9" />
        </Pressable>
      </View>

      {(showFeedback || state.draftDiffers || !state.ownProfileComplete) && (
        <View style={styles.noticesWrap}>
          {showFeedback && <Feedback task={task} />}
          {!!task.error && (state.profile || state.cursor) && (
            <View style={styles.retryRow}>
              <Button
                compact
                pill
                label="Tải lại khám phá"
                disabled={task.busy}
                onPress={() => task.run(state.refresh)}
              />
            </View>
          )}
          {state.draftDiffers && (
            <View
              style={[
                styles.alertNotice,
                {
                  backgroundColor: semantic.warningSoft,
                  borderColor: semantic.warning,
                },
              ]}
            >
              <Label>
                Bản nháp bộ lọc chưa áp dụng. Khám phá vẫn dùng bộ lọc đã lưu
                trên máy chủ.
              </Label>
            </View>
          )}
          {!state.ownProfileComplete && (
            <IncompleteProfileBanner
              missingRequirements={state.missingRequirements}
              busy={task.busy}
              onEditProfile={onEditProfile}
            />
          )}
        </View>
      )}

      <View style={styles.stage}>
        {!state.profile && !state.cursor && !state.loaded && !task.error ? (
          <View style={styles.skeletonStage}>
            <SkeletonBox width="100%" height="100%" borderRadius={28} />
            <View style={styles.skeletonOverlay}>
              <View style={styles.skeletonMeta}>
                <SkeletonBox width="38%" height={24} borderRadius={999} />
                <SkeletonBox width="64%" height={34} borderRadius={12} />
                <SkeletonBox width="48%" height={18} borderRadius={999} />
              </View>
              <View style={styles.skeletonActions}>
                <SkeletonBox width={60} height={60} borderRadius={30} />
                <SkeletonBox width={54} height={54} borderRadius={27} />
                <SkeletonBox width={60} height={60} borderRadius={30} />
              </View>
            </View>
          </View>
        ) : state.profile ? (
          <SwipeDeck
            api={api}
            profile={state.profile}
            nextProfile={state.profiles[1]}
            task={task}
            ownProfileComplete={state.ownProfileComplete}
            entitlement={state.entitlement}
            onSwipe={state.swipe}
            onSuperLike={state.superLike}
            onRewind={
              state.entitlement && state.entitlement.plan !== 'free'
                ? state.rewind
                : undefined
            }
            onOpenPremium={onOpenPremium}
            onOpenProfile={() => setDetailOpen(true)}
            onEnded={targetId =>
              state.removeProfile(targetId ?? state.profile.userId)
            }
          />
        ) : !state.profiles.length && state.cursor ? (
          <View style={styles.centeredState}>
            <Label muted>
              Còn trang khám phá để kiểm tra. Tải trang kế tiếp để tiếp tục.
            </Label>
            <Button
              pill
              primary
              label="Trang khám phá kế tiếp"
              disabled={task.busy}
              onPress={() => task.run(() => state.load(state.cursor ?? undefined))}
            />
          </View>
        ) : state.loaded ||
          !!state.appliedPreferences ||
          !!state.locationStatus ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.emptyScroll}
          >
            {state.loaded && !state.cursor && !task.busy && !task.error && (
              <EmptyState
                title="Chưa có hồ sơ phù hợp với bộ lọc hiện tại"
                detail={
                  state.emptyReason ??
                  (state.locationStatus?.hasLocation
                    ? `Bán kính đã áp dụng: ${state.appliedPreferences?.radiusKm} km quanh vị trí đã lưu. Bạn có thể cập nhật GPS hoặc thay đổi bộ lọc rồi thử lại.`
                    : 'Bạn chưa lưu vị trí riêng để lọc theo bán kính. Có thể cập nhật GPS và đồng ý lưu hoặc kiểm tra bộ lọc hiện tại.')
                }
              />
            )}
            <View style={styles.emptyMeta}>
              {state.appliedPreferences && (
                <Text style={[styles.emptyMetaText, { color: p.muted }]}>
                  {`Bán kính đã lưu: ${state.appliedPreferences.radiusKm} km`}
                  {state.locationStatus
                    ? state.locationStatus.hasLocation
                      ? state.locationStatus.updatedAt
                        ? ` · ${new Date(state.locationStatus.updatedAt).toLocaleString('vi-VN')}`
                        : ' · Đã lưu vị trí riêng'
                      : ' · Chưa áp dụng bán kính vì bạn chưa lưu vị trí riêng.'
                    : ''}
                </Text>
              )}
              {state.loaded && !task.error && !!state.radiusReason && (
                <Text style={[styles.emptyMetaText, { color: p.muted }]}>
                  {state.radiusReason}
                </Text>
              )}
              {!state.appliedPreferences && !task.busy && (
                <Text style={[styles.emptyMetaText, { color: p.muted }]}>
                  Tải lại khám phá để lấy bộ lọc đã lưu trước khi chỉnh sửa.
                </Text>
              )}
            </View>
            <View style={styles.emptyActions}>
              {state.appliedPreferences && (
                <Button
                  pill
                  primary
                  label="Tiêu chí của tôi"
                  disabled={task.busy}
                  onPress={openFilters}
                />
              )}
              <Button
                compact
                pill
                label="Cập nhật vị trí"
                disabled={task.busy}
                onPress={() => {
                  void state.updateLocation();
                }}
              />
              <Button
                compact
                pill
                secondary
                label="Tải lại khám phá"
                disabled={task.busy}
                onPress={() => task.run(state.refresh)}
              />
              {onEditProfile && (
                <Button
                  compact
                  pill
                  ghost
                  label="Xem hồ sơ của tôi"
                  onPress={onEditProfile}
                />
              )}
            </View>
          </ScrollView>
        ) : task.error ? (
          <View style={styles.centeredState}>
            <Label muted>
              Tải lại khám phá để lấy bộ lọc đã lưu trước khi chỉnh sửa.
            </Label>
            <Button
              compact
              pill
              label="Tải lại khám phá"
              disabled={task.busy}
              onPress={() => task.run(state.refresh)}
            />
          </View>
        ) : null}
      </View>

      <QuickExploreSheet
        activeKind={quickExplore}
        topics={availableTopics}
        vibes={availableVibes}
        topic={state.topic}
        vibe={state.vibe}
        mbti={state.mbti}
        music={state.music}
        busy={task.busy}
        onClose={() => setQuickExplore(null)}
        onApply={applyExplorePatch}
      />

      <ProfilePreviewModal
        visible={detailOpen && Boolean(state.profile)}
        api={api}
        profile={state.profile ?? null}
        initialExpanded
        headerTitle={state.profile?.displayName || 'Hồ sơ'}
        onClose={() => setDetailOpen(false)}
        footerExtra={
          state.profile ? (
            <View style={styles.previewFooterStack}>
              <DiscoveryActionDock
                disabled={task.busy}
                swipeDisabled={task.busy || !state.ownProfileComplete}
                likeDisabled={
                  task.busy ||
                  !state.ownProfileComplete ||
                  !!state.profile.likeGate
                }
                canRewind={
                  !!(state.entitlement && state.entitlement.plan !== 'free')
                }
                superLikesRemaining={state.entitlement?.superLikesRemaining}
                superLikeQuota={
                  state.entitlement?.features?.superLikeDailyQuota
                }
                surfaceMode={isDark ? 'dark' : 'light'}
                onRewind={() => {
                  if (state.entitlement && state.entitlement.plan !== 'free') {
                    setDetailOpen(false);
                    void state.rewind();
                  } else {
                    setDetailOpen(false);
                    onOpenPremium?.();
                  }
                }}
                onPass={() => {
                  setDetailOpen(false);
                  void state.swipe('pass');
                }}
                onSuperLike={() => {
                  if (
                    (state.entitlement?.features?.superLikeDailyQuota ?? 0) <= 0
                  ) {
                    setDetailOpen(false);
                    onOpenPremium?.();
                    return;
                  }
                  setDetailOpen(false);
                  void state.superLike();
                }}
                onLike={() => {
                  setDetailOpen(false);
                  void state.swipe('like');
                }}
                onBoost={() => {
                  setDetailOpen(false);
                  onOpenPremium?.();
                }}
              />
              <SafetyActions
                api={api}
                task={task}
                targetId={state.profile.userId}
                targetName={state.profile.displayName}
                onEnded={() => {
                  state.removeProfile(state.profile.userId);
                  setDetailOpen(false);
                }}
              />
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  draftDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topTabsScroll: {
    flex: 1,
  },
  topTabsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    minHeight: 34,
  },
  topPillText: {
    fontFamily: fonts.body,
    fontSize: 14,
    includeFontPadding: false,
  },
  topPillTextActive: {
    fontFamily: fonts.strong,
  },
  noticesWrap: {
    paddingHorizontal: 12,
    paddingBottom: 6,
    gap: 6,
  },
  retryRow: {
    alignSelf: 'flex-start',
  },
  alertNotice: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  stage: {
    flex: 1,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 96,
    gap: 12,
  },
  emptyScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 112,
    gap: 14,
  },
  emptyMeta: {
    alignItems: 'center',
    gap: 4,
  },
  emptyMetaText: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  emptyActions: {
    gap: 8,
    alignItems: 'stretch',
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.72,
  },
  previewFooterStack: {
    gap: 10,
  },
  skeletonStage: {
    flex: 1,
    position: 'relative',
    marginBottom: 88,
  },
  skeletonOverlay: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 20,
    gap: 20,
  },
  skeletonMeta: {
    gap: 10,
  },
  skeletonActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 22,
  },
});
