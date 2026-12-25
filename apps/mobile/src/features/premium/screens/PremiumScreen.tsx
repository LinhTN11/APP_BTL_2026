import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Check, Flame, X } from 'phosphor-react-native';
import {
  Api,
  ApiError,
  type BoostStatus,
  type CuratedPick,
  type EntitlementSummary,
  type Match,
  type PlanDefinition,
  type PlansCatalogResponse,
  type Profile,
  type SentLikeItem,
} from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import {
  Chip,
  Feedback,
  JellyPillBar,
  Palette,
  confirmAction,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { submitSwipe } from '../../discovery/discoveryApi';
import { ProfilePreviewModal } from '../../profile/components/ProfilePreviewModal';
import { PremiumPicksDeck } from '../components/PremiumPicksDeck';
import { SentLikesDeck } from '../components/SentLikesDeck';
import {
  activateBoost,
  getBoostStatus,
  getCuratedPicks,
  getMyEntitlements,
  getPlans,
  getSentLikes,
  purchaseDemoPlan,
  resetDemoWallet,
  sendSuperLike,
} from '../premiumApi';

type PremiumTab = 'plans' | 'picks' | 'sent';

const planLabels: Record<string, string> = {
  free: 'Miễn phí',
  plus: 'Gặp Plus',
  gold: 'Gặp Gold',
};

const GOLD_COLOR = '#EAB308';
const PLUS_COLOR = '#FF4B7F';

interface BenefitRow {
  title: string;
  detail?: string;
}

function getPlanBenefits(plan: PlanDefinition): BenefitRow[] {
  const rows: BenefitRow[] = [];
  if (plan.features.advancedFilters) {
    rows.push({
      title: 'Bộ lọc nâng cao',
      detail: 'Lọc theo mục đích hẹn hò, chiều cao, học vấn, con cái, tôn giáo và quê quán.',
    });
  }
  if (plan.features.curatedPicks) {
    rows.push({
      title: 'Lựa chọn gợi ý (Curated Picks)',
      detail: 'Xem danh sách hồ sơ có điểm tương hợp cao nhất mỗi ngày.',
    });
  }
  if (plan.features.sentLikes) {
    rows.push({
      title: 'Xem danh sách Like đã gửi',
      detail: 'Theo dõi lại các hồ sơ bạn đã Thích và Super Like.',
    });
  }
  if (plan.features.superLikeDailyQuota > 0) {
    rows.push({
      title: `${plan.features.superLikeDailyQuota} lượt Super Like mỗi ngày`,
      detail:
        plan.id === 'gold'
          ? 'Nổi bật hơn khi muốn gây ấn tượng ngay.'
          : 'Tạo ấn tượng nổi bật với người bạn thích.',
    });
  }
  rows.push(
    {
      title: 'Hoàn tác lượt bỏ qua (Rewind)',
      detail: 'Quay lại hồ sơ vừa lỡ tay bỏ qua.',
    },
    {
      title: 'Kích hoạt Boost (30 phút)',
      detail: 'Đẩy hồ sơ lên đầu danh sách Khám phá.',
    },
    {
      title: 'Chế độ ẩn danh (Incognito)',
      detail: 'Chỉ hiển thị hồ sơ với người bạn đã Thích.',
    },
  );
  return rows;
}

function newPurchaseId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const r = Math.floor(Math.random() * 16);
    const v = char === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatVnd(amount: number) {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

const PREMIUM_CACHE_TTL_MS = 120_000;

type PremiumCacheEntry = {
  catalog: PlansCatalogResponse | null;
  entitlement: EntitlementSummary | null;
  boost: BoostStatus | null;
  picks: CuratedPick[];
  picksLocked: string | null;
  sentLikes: SentLikeItem[];
  sentLocked: string | null;
  baseAt: number;
  picksAt: number;
  sentAt: number;
};

const premiumCacheByApi = new WeakMap<Api, PremiumCacheEntry>();

function getOrCreatePremiumCache(api: Api): PremiumCacheEntry {
  let entry = premiumCacheByApi.get(api);
  if (!entry) {
    entry = {
      catalog: null,
      entitlement: null,
      boost: null,
      picks: [],
      picksLocked: null,
      sentLikes: [],
      sentLocked: null,
      baseAt: 0,
      picksAt: 0,
      sentAt: 0,
    };
    premiumCacheByApi.set(api, entry);
  }
  return entry;
}

export default function PremiumScreen({
  api,
  initialTab = 'plans',
  onBack,
  onMatch,
}: {
  api: Api;
  initialTab?: PremiumTab;
  onBack?: () => void;
  onMatch?: (match: Match) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const task = useTask();

  const cached = getOrCreatePremiumCache(api);
  const [tab, setTab] = useState<PremiumTab>(initialTab);
  const [catalog, setCatalog] = useState<PlansCatalogResponse | null>(
    cached.catalog,
  );
  const [entitlement, setEntitlement] = useState<EntitlementSummary | null>(
    cached.entitlement,
  );
  const [selectedPlanId, setSelectedPlanId] = useState<'gold' | 'plus'>('gold');
  const [isCompactBar, setIsCompactBar] = useState(false);
  const [picks, setPicks] = useState<CuratedPick[]>(cached.picks);
  const [picksLocked, setPicksLocked] = useState<string | null>(
    cached.picksLocked,
  );
  const [sentLikes, setSentLikes] = useState<SentLikeItem[]>(cached.sentLikes);
  const [sentLocked, setSentLocked] = useState<string | null>(
    cached.sentLocked,
  );
  const [boost, setBoost] = useState<BoostStatus | null>(cached.boost);
  const [previewProfile, setPreviewProfile] = useState<Profile | null>(null);

  const scrollY = useRef(new Animated.Value(0)).current;
  const compactThresholdRef = useRef(false);

  const loadBase = useCallback(
    async (force = false) => {
      const entry = getOrCreatePremiumCache(api);
      if (
        !force &&
        entry.baseAt > 0 &&
        Date.now() - entry.baseAt < PREMIUM_CACHE_TTL_MS
      ) {
        return;
      }
      const [plansData, entData, boostData] = await Promise.all([
        getPlans(api),
        getMyEntitlements(api),
        getBoostStatus(api).catch(() => null),
      ]);
      entry.catalog = plansData;
      entry.entitlement = entData;
      entry.boost = boostData;
      entry.baseAt = Date.now();
      setCatalog(plansData);
      setEntitlement(entData);
      setBoost(boostData);
    },
    [api],
  );

  const loadPicks = useCallback(
    async (force = false) => {
      const entry = getOrCreatePremiumCache(api);
      if (
        !force &&
        entry.picksAt > 0 &&
        Date.now() - entry.picksAt < PREMIUM_CACHE_TTL_MS
      ) {
        return;
      }
      if (force && typeof api.invalidateCache === 'function') {
        api.invalidateCache('/v1/me/curated-picks');
      }
      setPicksLocked(null);
      try {
        const items = await getCuratedPicks(api, 10);
        entry.picks = items;
        entry.picksLocked = null;
        entry.picksAt = Date.now();
        setPicks(items);
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.code === 'ENTITLEMENT_REQUIRED'
        ) {
          entry.picks = [];
          entry.picksLocked = error.message;
          entry.picksAt = Date.now();
          setPicks([]);
          setPicksLocked(error.message);
          return;
        }
        throw error;
      }
    },
    [api],
  );

  const loadSentLikes = useCallback(
    async (force = false) => {
      const entry = getOrCreatePremiumCache(api);
      if (
        !force &&
        entry.sentAt > 0 &&
        Date.now() - entry.sentAt < PREMIUM_CACHE_TTL_MS
      ) {
        return;
      }
      if (force && typeof api.invalidateCache === 'function') {
        api.invalidateCache('/v1/me/sent-likes');
      }
      setSentLocked(null);
      try {
        const items = await getSentLikes(api);
        entry.sentLikes = items;
        entry.sentLocked = null;
        entry.sentAt = Date.now();
        setSentLikes(items);
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.code === 'ENTITLEMENT_REQUIRED'
        ) {
          entry.sentLikes = [];
          entry.sentLocked = error.message;
          entry.sentAt = Date.now();
          setSentLikes([]);
          setSentLocked(error.message);
          return;
        }
        throw error;
      }
    },
    [api],
  );

  useEffect(() => {
    const entry = getOrCreatePremiumCache(api);
    const needBase =
      entry.baseAt === 0 || Date.now() - entry.baseAt >= PREMIUM_CACHE_TTL_MS;
    const needPicks =
      tab === 'picks' &&
      (entry.picksAt === 0 ||
        Date.now() - entry.picksAt >= PREMIUM_CACHE_TTL_MS);
    const needSent =
      tab === 'sent' &&
      (entry.sentAt === 0 || Date.now() - entry.sentAt >= PREMIUM_CACHE_TTL_MS);
    if (!needBase && !needPicks && !needSent) {
      return;
    }
    void task.run(async () => {
      if (needBase) {
        await loadBase(true);
      }
      if (needPicks) {
        await loadPicks(true);
      } else if (needSent) {
        await loadSentLikes(true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, loadBase]);

  const handleDemoPurchase = (plan: 'plus' | 'gold', priceVnd = 0) => {
    const priceLabel = priceVnd.toLocaleString('vi-VN');
    const balanceLabel = (entitlement?.walletBalanceVnd ?? 500_000).toLocaleString(
      'vi-VN',
    );
    confirmAction(
      `Mua ${plan === 'gold' ? 'Gặp Gold' : 'Gặp Plus'} (${priceLabel}đ)?`,
      `Trừ ${priceLabel}đ từ ví trên app (số dư hiện tại: ${balanceLabel}đ). Không thu tiền thật.`,
      () => {
        void task.run(async () => {
          const result = await purchaseDemoPlan(api, plan, newPurchaseId());
          const entry = getOrCreatePremiumCache(api);
          entry.picksAt = 0;
          entry.sentAt = 0;
          await loadBase(true);
          task.setNotice(
            `Đã kích hoạt ${plan === 'gold' ? 'Gặp Gold' : 'Gặp Plus'}. Số dư ví còn ${(result.walletBalanceVnd ?? 0).toLocaleString('vi-VN')}đ.`,
          );
        });
      },
    );
  };

  const handlePickAction = (
    targetUserId: string,
    action: 'like' | 'pass' | 'super_like',
  ) =>
    task.run(async () => {
      const removeCachedPick = () => {
        const entry = getOrCreatePremiumCache(api);
        entry.picks = entry.picks.filter(
          item => item.profile.userId !== targetUserId,
        );
        if (action !== 'pass') {
          entry.sentAt = 0;
        }
        setPicks(entry.picks);
      };
      if (action === 'super_like') {
        const res = await sendSuperLike(api, targetUserId);
        removeCachedPick();
        await loadBase(true);
        if (res.match && onMatch) {
          onMatch(res.match);
        }
        return;
      }
      const res = await submitSwipe(api, { targetUserId, action });
      removeCachedPick();
      if (res.data.match && onMatch) {
        onMatch(res.data.match);
      }
    });

  const paidPlans = (catalog?.plans ?? []).filter(
    (pl): pl is PlanDefinition & { id: 'gold' | 'plus' } =>
      pl.id === 'gold' || pl.id === 'plus',
  );
  // Put Gold first by default to match screenshot prominence.
  const orderedPaidPlans = [...paidPlans].sort((a, b) =>
    a.id === 'gold' ? -1 : b.id === 'gold' ? 1 : 0,
  );
  const selectedPlan =
    orderedPaidPlans.find(pl => pl.id === selectedPlanId) ??
    orderedPaidPlans[0] ??
    null;

  const isGold = (selectedPlan?.id ?? selectedPlanId) === 'gold';
  const tierColor = isGold ? GOLD_COLOR : PLUS_COLOR;
  const screenBg = isDark ? '#0B0C0F' : p.bg;
  const cardBg = isDark ? '#14161D' : '#FFFFFF';
  const cardBorder = isDark ? 'rgba(255,255,255,0.14)' : p.border;
  const mutedFg = isDark ? '#A5AAB8' : p.muted;
  const ctaBg = isDark ? '#FFFFFF' : '#141519';
  const ctaFg = isDark ? '#111216' : '#FFFFFF';
  const chipTrackBg = isDark ? '#1A1C24' : p.soft;

  const cardWidth = Math.min(280, Math.max(220, windowWidth - 76));

  const fullCtaOpacity = reducedMotion
    ? isCompactBar
      ? 0
      : 1
    : scrollY.interpolate({
        inputRange: [110, 200],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      });
  const fullCtaTranslateY = reducedMotion
    ? 0
    : scrollY.interpolate({
        inputRange: [110, 200],
        outputRange: [0, -8],
        extrapolate: 'clamp',
      });
  const compactCtaOpacity = reducedMotion
    ? isCompactBar
      ? 1
      : 0
    : scrollY.interpolate({
        inputRange: [110, 200],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      });
  const compactCtaTranslateY = reducedMotion
    ? 0
    : scrollY.interpolate({
        inputRange: [110, 200],
        outputRange: [8, 0],
        extrapolate: 'clamp',
      });

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    {
      useNativeDriver: true,
      listener: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
        const y = event.nativeEvent.contentOffset.y;
        const nextCompact = y > 155;
        if (nextCompact !== compactThresholdRef.current) {
          compactThresholdRef.current = nextCompact;
          setIsCompactBar(nextCompact);
        }
      },
    },
  );

  const selectedPrice = selectedPlan?.priceVnd ?? 0;
  const isSelectedCurrent =
    Boolean(selectedPlan) && entitlement?.plan === selectedPlan?.id;

  return (
    <View style={[styles.root, { backgroundColor: screenBg }]}>
      <View style={styles.topHeader}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng"
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <X size={24} weight="bold" color={p.ink} />
          </Pressable>
        ) : (
          <View style={styles.closeSpacer} />
        )}

        <View style={styles.brandCenter}>
          <Text style={[styles.brandWord, { color: p.ink }]}>GẶP</Text>
          <View style={[styles.brandBadge, { backgroundColor: tierColor }]}>
            <Text style={styles.brandBadgeText}>
              {isGold ? 'GOLD' : 'PLUS'}
            </Text>
          </View>
        </View>

        <View style={styles.closeSpacer} />
      </View>

      <View style={styles.modeSwitchWrap}>
        <JellyPillBar
          trackColor={chipTrackBg}
          pillColor={isDark ? '#2A2D38' : '#FFFFFF'}
          activeLabelColor={p.ink}
          mutedLabelColor={mutedFg}
          pillHeight={36}
          activeKey={tab}
          onSelect={key => setTab(key as PremiumTab)}
          tabs={[
            { key: 'plans', label: 'Gói & Quyền lợi' },
            { key: 'picks', label: 'Lựa chọn gợi ý' },
            { key: 'sent', label: 'Like đã gửi' },
          ]}
        />
      </View>

      {tab === 'plans' ? (
        <View style={styles.flex1}>
          <Animated.ScrollView
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={handleScroll}
            contentContainerStyle={styles.plansScrollContent}
          >
            <Text style={[styles.screenSubtitle, { color: mutedFg }]}>
              Gặp Plus &amp; Gold
            </Text>
            <Text style={[styles.heroHeadline, { color: p.ink }]}>
              {isGold
                ? 'Xem ai thích bạn và tương hợp ngay lập tức với Gặp Gold.'
                : 'Mở khóa bộ lọc nâng cao và kết nối chủ động hơn với Gặp Plus.'}
            </Text>

            <Feedback task={task} />

            {entitlement && (
              <View
                style={[
                  styles.walletStrip,
                  { backgroundColor: cardBg },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.walletTitle, { color: p.ink }]}>
                    Gói hiện tại:{' '}
                    {planLabels[entitlement.plan] ?? entitlement.plan}
                  </Text>
                  <Text style={[styles.walletBalance, { color: tierColor }]}>
                    Số dư: {(entitlement.walletBalanceVnd ?? 500_000).toLocaleString('vi-VN')}đ
                  </Text>
                </View>
                <Text style={[styles.walletMeta, { color: mutedFg }]}>
                  {entitlement.expiresAt
                    ? `Hết hạn: ${new Date(entitlement.expiresAt).toLocaleDateString('vi-VN')} · `
                    : ''}
                  Super Like hôm nay: {entitlement.superLikesRemaining}/
                  {entitlement.features.superLikeDailyQuota}
                </Text>
                <View style={styles.walletActionRow}>
                  {(entitlement.walletBalanceVnd ?? 500_000) < 500_000 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Nạp lại 500.000đ"
                      disabled={task.busy}
                      onPress={() =>
                        task.run(async () => {
                          await resetDemoWallet(api);
                          await loadBase(true);
                          task.setNotice(
                            'Đã đặt lại số dư ví trên app về 500.000đ.',
                          );
                        })
                      }
                      style={({ pressed }) => [
                        styles.solidActionPill,
                        { backgroundColor: p.primary },
                        task.busy && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.solidActionPillText}>
                        Nạp lại 500.000đ
                      </Text>
                    </Pressable>
                  )}
                  {boost && !boost.active && boost.mode !== 'unavailable' && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Kích hoạt Boost (30 phút)"
                      disabled={task.busy}
                      onPress={() =>
                        task.run(async () => {
                          const next = await activateBoost(api, 'boost');
                          setBoost(next);
                          task.setNotice('Đã kích hoạt Boost tăng hiển thị.');
                        })
                      }
                      style={({ pressed }) => [
                        styles.solidActionPill,
                        { backgroundColor: p.primary },
                        task.busy && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.solidActionPillText}>
                        Kích hoạt Boost (30 phút)
                      </Text>
                    </Pressable>
                  )}
                  {boost?.active && boost.expiresAt && (
                    <Chip
                      selected
                      label={`Boost đang bật đến ${new Date(boost.expiresAt).toLocaleTimeString('vi-VN')}`}
                    />
                  )}
                </View>
              </View>
            )}

            <View style={styles.carouselSection}>
              <Text style={[styles.sectionLabel, { color: p.ink }]}>
                Chọn một Gói
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={cardWidth + 12}
                decelerationRate="fast"
                contentContainerStyle={styles.carouselContent}
              >
                {orderedPaidPlans.map(plan => {
                  const active = selectedPlan?.id === plan.id;
                  const isCurrent = entitlement?.plan === plan.id;
                  const accent = plan.id === 'gold' ? GOLD_COLOR : PLUS_COLOR;
                  const weeks = Math.max(1, (plan.durationDays ?? 30) / 7);
                  const perWeek = Math.round((plan.priceVnd ?? 0) / weeks);
                  return (
                    <Pressable
                      key={plan.id}
                      accessibilityRole="button"
                      accessibilityLabel={plan.name}
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedPlanId(plan.id)}
                      style={({ pressed }) => [
                        styles.tierCard,
                        {
                          width: cardWidth,
                          backgroundColor: cardBg,
                          borderColor: active ? accent : cardBorder,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text
                          style={[
                            styles.tierBadgeText,
                            { color: active ? accent : mutedFg },
                          ]}
                        >
                          {plan.id === 'gold' ? 'Phổ biến nhất' : 'Tiết kiệm'}
                        </Text>
                        {active && (
                          <Check size={18} weight="bold" color={accent} />
                        )}
                      </View>

                      <Text style={[styles.tierName, { color: p.ink }]}>
                        {plan.name} · 1 Tháng
                      </Text>

                      <View style={styles.tierPriceRow}>
                        <Text style={[styles.tierPerWeek, { color: p.ink }]}>
                          ~{perWeek.toLocaleString('vi-VN')} đ/tuần
                        </Text>
                        <View
                          style={[
                            styles.tierChip,
                            { backgroundColor: chipTrackBg },
                          ]}
                        >
                          <Text style={[styles.tierChipText, { color: p.ink }]}>
                            {isCurrent ? 'Đang dùng' : formatVnd(plan.priceVnd ?? 0)}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.paginationRow}>
                {orderedPaidPlans.map(plan => {
                  const active = selectedPlan?.id === plan.id;
                  return (
                    <View
                      key={plan.id}
                      style={[
                        styles.paginationDot,
                        active
                          ? [styles.paginationDotActive, { backgroundColor: tierColor }]
                          : [styles.paginationDotInactive, { backgroundColor: mutedFg }],
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {selectedPlan && (
              <View style={styles.benefitsOuter}>
                <View
                  style={[
                    styles.benefitsBox,
                    { backgroundColor: cardBg, borderColor: cardBorder },
                  ]}
                >
                  <View
                    style={[
                      styles.benefitsTitlePill,
                      { backgroundColor: screenBg, borderColor: cardBorder },
                    ]}
                  >
                    <Text
                      style={[styles.benefitsTitleText, { color: p.ink }]}
                    >
                      {`Đã bao gồm trong ${selectedPlan.name}`}
                    </Text>
                  </View>

                  <View style={styles.benefitsList}>
                    {getPlanBenefits(selectedPlan).map(item => (
                      <View key={item.title} style={styles.benefitRow}>
                        <View style={styles.benefitCheck}>
                          <Check size={17} weight="bold" color={tierColor} />
                        </View>
                        <View style={styles.benefitCopy}>
                          <Text
                            style={[styles.benefitTitle, { color: p.ink }]}
                          >
                            {item.title}
                          </Text>
                          {!!item.detail && (
                            <Text
                              style={[styles.benefitDetail, { color: mutedFg }]}
                            >
                              {item.detail}
                            </Text>
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}
          </Animated.ScrollView>

          {selectedPlan && (
            <View
              style={[
                styles.checkoutFooter,
                { backgroundColor: screenBg, borderTopColor: cardBorder },
              ]}
            >
              <Text style={[styles.disclaimerText, { color: mutedFg }]}>
                Khi nhấn Tiếp tục, gói đăng ký sẽ được kích hoạt ngay bằng số
                dư trên ứng dụng và bạn đồng ý với Điều khoản sử dụng của Gặp.
              </Text>

              <View style={styles.ctaStage}>
                <Animated.View
                  pointerEvents={isCompactBar ? 'none' : 'auto'}
                  style={[
                    styles.ctaLayer,
                    {
                      opacity: fullCtaOpacity,
                      transform: [{ translateY: fullCtaTranslateY }],
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isSelectedCurrent
                        ? 'Đang sử dụng gói này'
                        : `Tiếp tục với giá tổng ${formatVnd(selectedPrice)}`
                    }
                    disabled={task.busy || isSelectedCurrent}
                    onPress={() =>
                      handleDemoPurchase(selectedPlan.id, selectedPrice)
                    }
                    style={({ pressed }) => [
                      styles.fullCtaBtn,
                      { backgroundColor: ctaBg },
                      (task.busy || isSelectedCurrent) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.fullCtaText, { color: ctaFg }]}>
                      {isSelectedCurrent
                        ? 'Đang sử dụng gói này'
                        : `Tiếp tục với giá tổng ${formatVnd(selectedPrice)}`}
                    </Text>
                  </Pressable>
                </Animated.View>

                <Animated.View
                  pointerEvents={isCompactBar ? 'auto' : 'none'}
                  style={[
                    styles.ctaLayer,
                    styles.compactRow,
                    {
                      opacity: compactCtaOpacity,
                      transform: [{ translateY: compactCtaTranslateY }],
                    },
                  ]}
                >
                  <View style={styles.compactInfo}>
                    <Flame size={24} weight="fill" color={tierColor} />
                    <View style={styles.compactTextCol}>
                      <Text style={[styles.compactPlanName, { color: p.ink }]}>
                        {selectedPlan.name} · 1 Tháng
                      </Text>
                      <Text style={[styles.compactPrice, { color: mutedFg }]}>
                        {`Tổng ${formatVnd(selectedPrice)}`}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isSelectedCurrent ? 'Đang dùng' : 'Tiếp tục'
                    }
                    disabled={task.busy || isSelectedCurrent}
                    onPress={() =>
                      handleDemoPurchase(selectedPlan.id, selectedPrice)
                    }
                    style={({ pressed }) => [
                      styles.compactCtaBtn,
                      { backgroundColor: ctaBg },
                      (task.busy || isSelectedCurrent) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.compactCtaText, { color: ctaFg }]}>
                      {isSelectedCurrent ? 'Đang dùng' : 'Tiếp tục'}
                    </Text>
                  </Pressable>
                </Animated.View>
              </View>
            </View>
          )}
        </View>
      ) : tab === 'picks' ? (
        <View style={styles.flex1}>
          <View style={styles.tabFeedbackWrap}>
            <Feedback task={task} />
          </View>
          <PremiumPicksDeck
            api={api}
            picks={picks}
            picksLocked={picksLocked}
            busy={task.busy}
            entitlement={entitlement}
            onRefresh={() => {
              void task.run(() => loadPicks(true));
            }}
            onAction={handlePickAction}
            onGoToPlans={() => {
              setSelectedPlanId('gold');
              setTab('plans');
            }}
            onOpenProfile={prof => setPreviewProfile(prof)}
          />
        </View>
      ) : (
        <View style={styles.flex1}>
          <View style={styles.tabFeedbackWrap}>
            <Feedback task={task} />
          </View>
          <SentLikesDeck
            api={api}
            items={sentLikes}
            locked={sentLocked}
            busy={task.busy}
            onRefresh={() => {
              void task.run(() => loadSentLikes(true));
            }}
            onGoToPlans={() => {
              setSelectedPlanId('gold');
              setTab('plans');
            }}
            onOpenProfile={prof => setPreviewProfile(prof)}
          />
        </View>
      )}

      <ProfilePreviewModal
        visible={Boolean(previewProfile)}
        api={api}
        profile={previewProfile}
        initialExpanded
        headerTitle={previewProfile?.displayName || 'Hồ sơ'}
        onClose={() => setPreviewProfile(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeSpacer: {
    width: 40,
  },
  brandCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandWord: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: 0.4,
  },
  brandBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  brandBadgeText: {
    color: '#141519',
    fontFamily: fonts.strong,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  modeSwitchWrap: {
    marginHorizontal: 16,
    marginBottom: 8,
  },
  plansScrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 32,
    gap: 18,
  },
  screenSubtitle: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    letterSpacing: 0.3,
  },
  heroHeadline: {
    fontFamily: fonts.display,
    fontSize: 27,
    lineHeight: 33,
    letterSpacing: -0.3,
    marginTop: -10,
  },
  walletStrip: {
    borderRadius: 18,
    borderWidth: 0,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  walletTitle: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  walletBalance: {
    fontFamily: fonts.strong,
    fontSize: 14,
  },
  walletMeta: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  walletActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  solidActionPill: {
    borderRadius: 999,
    borderWidth: 0,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidActionPillText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  carouselSection: {
    gap: 12,
  },
  sectionLabel: {
    fontFamily: fonts.strong,
    fontSize: 16,
  },
  carouselContent: {
    gap: 12,
    paddingRight: 18,
  },
  tierCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 18,
    gap: 14,
    justifyContent: 'space-between',
    minHeight: 132,
  },
  tierBadgeText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
  },
  tierName: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
  },
  tierPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tierPerWeek: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  tierChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tierChipText: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  paginationDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  paginationDotActive: {
    width: 16,
  },
  paginationDotInactive: {
    opacity: 0.35,
  },
  benefitsOuter: {
    paddingTop: 12,
  },
  benefitsBox: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 26,
    paddingBottom: 20,
    position: 'relative',
  },
  benefitsTitlePill: {
    position: 'absolute',
    top: -13,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  benefitsTitleText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  benefitsList: {
    gap: 16,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  benefitCheck: {
    paddingTop: 2,
  },
  benefitCopy: {
    flex: 1,
    gap: 3,
  },
  benefitTitle: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
    lineHeight: 21,
  },
  benefitDetail: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  checkoutFooter: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  disclaimerText: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
  },
  ctaStage: {
    height: 54,
    position: 'relative',
    justifyContent: 'center',
  },
  ctaLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  fullCtaBtn: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fullCtaText: {
    fontFamily: fonts.strong,
    fontSize: 16,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  compactInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  compactTextCol: {
    flex: 1,
    minWidth: 0,
  },
  compactPlanName: {
    fontFamily: fonts.strong,
    fontSize: 14,
  },
  compactPrice: {
    fontFamily: fonts.body,
    fontSize: 13,
  },
  compactCtaBtn: {
    height: 48,
    minWidth: 132,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  compactCtaText: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
  },
  tabFeedbackWrap: {
    paddingHorizontal: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.72,
  },
});
