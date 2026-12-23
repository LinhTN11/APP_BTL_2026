import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Api,
  ApiError,
  type BoostStatus,
  type CuratedPick,
  type EntitlementSummary,
  type Match,
  type PlansCatalogResponse,
  type SentLikeItem,
} from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Chip,
  Feedback,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  Title,
  confirmAction,
  useTask,
} from '../../../shared/ui';
import { ProfileCard } from '../../discovery/components/ProfileCard';
import { submitSwipe } from '../../discovery/discoveryApi';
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

function newPurchaseId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const r = Math.floor(Math.random() * 16);
    const v = char === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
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
  const task = useTask();
  const [tab, setTab] = useState<PremiumTab>(initialTab);
  const [catalog, setCatalog] = useState<PlansCatalogResponse | null>(null);
  const [entitlement, setEntitlement] = useState<EntitlementSummary | null>(
    null,
  );
  const [picks, setPicks] = useState<CuratedPick[]>([]);
  const [picksLocked, setPicksLocked] = useState<string | null>(null);
  const [sentLikes, setSentLikes] = useState<SentLikeItem[]>([]);
  const [sentLocked, setSentLocked] = useState<string | null>(null);
  const [boost, setBoost] = useState<BoostStatus | null>(null);

  const loadBase = useCallback(async () => {
    const [plansData, entData, boostData] = await Promise.all([
      getPlans(api),
      getMyEntitlements(api),
      getBoostStatus(api).catch(() => null),
    ]);
    setCatalog(plansData);
    setEntitlement(entData);
    setBoost(boostData);
  }, [api]);

  const loadPicks = useCallback(async () => {
    setPicksLocked(null);
    try {
      const items = await getCuratedPicks(api, 10);
      setPicks(items);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ENTITLEMENT_REQUIRED') {
        setPicks([]);
        setPicksLocked(error.message);
        return;
      }
      throw error;
    }
  }, [api]);

  const loadSentLikes = useCallback(async () => {
    setSentLocked(null);
    try {
      const items = await getSentLikes(api);
      setSentLikes(items);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ENTITLEMENT_REQUIRED') {
        setSentLikes([]);
        setSentLocked(error.message);
        return;
      }
      throw error;
    }
  }, [api]);

  useEffect(() => {
    void task.run(async () => {
      await loadBase();
      if (tab === 'picks') {
        await loadPicks();
      } else if (tab === 'sent') {
        await loadSentLikes();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, loadBase]);

  const handleDemoPurchase = (plan: 'plus' | 'gold', priceVnd = 0) => {
    const priceLabel = priceVnd.toLocaleString('vi-VN');
    const balanceLabel = (entitlement?.walletBalanceVnd ?? 500_000).toLocaleString('vi-VN');
    confirmAction(
      `Mua ${plan === 'gold' ? 'Gặp Gold' : 'Gặp Plus'} (${priceLabel}đ)?`,
      `Trừ ${priceLabel}đ từ ví trên app (số dư hiện tại: ${balanceLabel}đ). Không thu tiền thật.`,
      () => {
        void task.run(async () => {
          const result = await purchaseDemoPlan(api, plan, newPurchaseId());
          await loadBase();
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
      if (action === 'super_like') {
        const res = await sendSuperLike(api, targetUserId);
        setPicks(prev =>
          prev.filter(item => item.profile.userId !== targetUserId),
        );
        await loadBase();
        if (res.match && onMatch) {
          onMatch(res.match);
        } else {
          task.setNotice(
            `Đã gửi Super Like. Còn ${res.superLikesRemaining} lượt hôm nay.`,
          );
        }
        return;
      }
      const res = await submitSwipe(api, { targetUserId, action });
      setPicks(prev =>
        prev.filter(item => item.profile.userId !== targetUserId),
      );
      if (res.data.match && onMatch) {
        onMatch(res.data.match);
      } else {
        task.setNotice(
          action === 'like' ? 'Đã thích hồ sơ gợi ý.' : 'Đã bỏ qua hồ sơ.',
        );
      }
    });

  return (
    <Page>
      <View style={styles.header}>
        {onBack && <Button compact label="Quay lại" onPress={onBack} />}
        <Title>Gặp Plus & Gold</Title>
        <Label muted>
          Quyền lợi nâng cao, Lựa chọn gợi ý và Super Like được kiểm soát trực
          tiếp từ máy chủ.
        </Label>
      </View>

      <View style={styles.tabRow}>
        <Button
          compact
          pill
          primary={tab === 'plans'}
          secondary={tab !== 'plans'}
          label="Gói & Quyền lợi"
          onPress={() => setTab('plans')}
        />
        <Button
          compact
          pill
          primary={tab === 'picks'}
          secondary={tab !== 'picks'}
          label="Lựa chọn gợi ý"
          onPress={() => setTab('picks')}
        />
        <Button
          compact
          pill
          primary={tab === 'sent'}
          secondary={tab !== 'sent'}
          label="Like đã gửi"
          onPress={() => setTab('sent')}
        />
      </View>

      <Feedback task={task} />

      {entitlement && (
        <Panel style={styles.summaryCard}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: p.ink }]}>
              Gói hiện tại: {planLabels[entitlement.plan] ?? entitlement.plan}
            </Text>
            <Chip
              label={entitlement.mode === 'demo' ? 'Chế độ demo' : 'Server'}
              selected={entitlement.plan !== 'free'}
            />
          </View>
          <Label muted>
            {entitlement.expiresAt
              ? `Hết hạn: ${new Date(entitlement.expiresAt).toLocaleDateString('vi-VN')}`
              : 'Gói cơ bản miễn phí'}
          </Label>
          <Label muted>
            Super Like hôm nay: còn {entitlement.superLikesRemaining}/
            {entitlement.features.superLikeDailyQuota} lượt
          </Label>
          <View style={styles.boostRow}>
            <Label>
              Số dư ví trên app:{' '}
              {(entitlement.walletBalanceVnd ?? 500_000).toLocaleString(
                'vi-VN',
              )}
              đ
            </Label>
            <Label muted>
              Mỗi tài khoản mặc định có 500.000đ trên app để mua gói (mô phỏng,
              không thu tiền thật).
            </Label>
            {(entitlement.walletBalanceVnd ?? 500_000) < 500_000 && (
              <Button
                compact
                pill
                secondary
                disabled={task.busy}
                label="Nạp lại 500.000đ"
                onPress={() =>
                  task.run(async () => {
                    await resetDemoWallet(api);
                    await loadBase();
                    task.setNotice('Đã đặt lại số dư ví trên app về 500.000đ.');
                  })
                }
              />
            )}
          </View>
          {boost && (
            <View style={styles.boostRow}>
              <Label muted>
                Boost:{' '}
                {boost.active && boost.expiresAt
                  ? `Đang bật (${boost.tier}) đến ${new Date(boost.expiresAt).toLocaleTimeString('vi-VN')}`
                  : boost.mode === 'unavailable'
                    ? 'Yêu cầu gói Plus / Gold'
                    : 'Chưa kích hoạt'}
              </Label>
              {!boost.active && boost.mode !== 'unavailable' && (
                <Button
                  compact
                  pill
                  secondary
                  disabled={task.busy}
                  label="Kích hoạt Boost (30 phút)"
                  onPress={() =>
                    task.run(async () => {
                      const next = await activateBoost(api, 'boost');
                      setBoost(next);
                      task.setNotice('Đã kích hoạt Boost tăng hiển thị.');
                    })
                  }
                />
              )}
            </View>
          )}
        </Panel>
      )}

      {tab === 'plans' && catalog && (
        <View style={styles.sectionList}>
          <Panel style={styles.noticeCard}>
            <Label muted>{catalog.notice}</Label>
          </Panel>
          {catalog.plans.map(plan => {
            const isCurrent = entitlement?.plan === plan.id;
            return (
              <Panel key={plan.id} style={styles.planCard}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.planName, { color: p.ink }]}>
                    {plan.name}
                  </Text>
                  <View style={styles.priceBadgeRow}>
                    <Chip
                      label={
                        plan.priceVnd
                          ? `${plan.priceVnd.toLocaleString('vi-VN')}đ / ${plan.durationDays ?? 30} ngày`
                          : '0đ'
                      }
                    />
                    {isCurrent && <Chip label="Đang dùng" selected />}
                  </View>
                </View>
                <Label muted>{plan.description}</Label>
                <View style={styles.featureList}>
                  <Label>
                    • Bộ lọc nâng cao:{' '}
                    {plan.features.advancedFilters ? 'Có' : 'Không'}
                  </Label>
                  <Label>
                    • Lựa chọn gợi ý (Curated Picks):{' '}
                    {plan.features.curatedPicks ? 'Có' : 'Không'}
                  </Label>
                  <Label>
                    • Xem Like đã gửi:{' '}
                    {plan.features.sentLikes ? 'Có' : 'Không'}
                  </Label>
                  <Label>
                    • Super Like mỗi ngày: {plan.features.superLikeDailyQuota}{' '}
                    lượt
                  </Label>
                </View>
                {plan.id !== 'free' && !isCurrent && (
                  <Button
                    pill
                    primary={plan.id === 'gold'}
                    secondary={plan.id === 'plus'}
                    disabled={task.busy}
                    label={`Mua ${plan.name} (${(plan.priceVnd ?? 0).toLocaleString('vi-VN')}đ)`}
                    onPress={() =>
                      handleDemoPurchase(
                        plan.id as 'plus' | 'gold',
                        plan.priceVnd ?? 0,
                      )
                    }
                  />
                )}
              </Panel>
            );
          })}
        </View>
      )}

      {tab === 'picks' && (
        <View style={styles.sectionList}>
          <SectionHeader
            title="Lựa chọn gợi ý"
            subtitle="Xếp hạng theo sở thích chung, mục đích & lối sống"
            action={
              <Button
                compact
                pill
                label="Tải lại"
                disabled={task.busy}
                onPress={() => task.run(loadPicks)}
              />
            }
          />
          {picksLocked ? (
            <Panel style={styles.planCard}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                Yêu cầu gói Gặp Gold
              </Text>
              <Label muted>{picksLocked}</Label>
              <Button
                pill
                primary
                label="Xem gói Gặp Gold"
                onPress={() => setTab('plans')}
              />
            </Panel>
          ) : !picks.length && !task.busy ? (
            <EmptyState
              title="Chưa có gợi ý mới"
              detail="Hiện chưa có hồ sơ công khai mới phù hợp để gợi ý."
            />
          ) : (
            picks.map(pick => (
              <Panel key={pick.profile.userId} style={styles.pickWrapper}>
                <View style={styles.reasonRow}>
                  <Chip label={`Điểm phù hợp: ${pick.score}`} selected />
                  {pick.reasons.map(reason => (
                    <Chip key={reason} label={reason} />
                  ))}
                </View>
                <ProfileCard profile={pick.profile} api={api} />
                <View style={styles.pickActions}>
                  <View style={styles.flex1}>
                    <Button
                      pill
                      secondary
                      label="Bỏ qua"
                      disabled={task.busy}
                      onPress={() =>
                        handlePickAction(pick.profile.userId, 'pass')
                      }
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Button
                      pill
                      primary
                      label="Thích"
                      disabled={task.busy}
                      onPress={() =>
                        handlePickAction(pick.profile.userId, 'like')
                      }
                    />
                  </View>
                </View>
                <Button
                  compact
                  pill
                  secondary
                  label="Super Like"
                  disabled={task.busy}
                  onPress={() =>
                    handlePickAction(pick.profile.userId, 'super_like')
                  }
                />
              </Panel>
            ))
          )}
        </View>
      )}

      {tab === 'sent' && (
        <View style={styles.sectionList}>
          <SectionHeader
            title="Lượt thích đã gửi"
            subtitle="Chỉ hiển thị hồ sơ còn khả dụng và không bị chặn"
            action={
              <Button
                compact
                pill
                label="Tải lại"
                disabled={task.busy}
                onPress={() => task.run(loadSentLikes)}
              />
            }
          />
          {sentLocked ? (
            <Panel style={styles.planCard}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                Yêu cầu gói Gặp Gold
              </Text>
              <Label muted>{sentLocked}</Label>
              <Button
                pill
                primary
                label="Xem gói Gặp Gold"
                onPress={() => setTab('plans')}
              />
            </Panel>
          ) : !sentLikes.length && !task.busy ? (
            <EmptyState
              title="Chưa có lượt thích nào"
              detail="Khi bạn Thích hoặc Super Like ai đó, danh sách sẽ hiển thị ở đây."
            />
          ) : (
            sentLikes.map(item => (
              <Panel key={item.targetProfile.userId} style={styles.sentCard}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: p.ink }]}>
                    {item.targetProfile.displayName}, {item.targetProfile.age}
                  </Text>
                  <Chip
                    label={
                      item.action === 'super_like' ? 'Super Like' : 'Đã thích'
                    }
                    selected={item.action === 'super_like'}
                  />
                </View>
                <Text
                  style={[styles.previewText, { color: p.muted }]}
                  numberOfLines={2}
                >
                  {item.targetProfile.bio || 'Chưa có giới thiệu.'}
                </Text>
                <Label muted>
                  Gửi lúc: {new Date(item.createdAt).toLocaleString('vi-VN')}
                </Label>
              </Panel>
            ))
          )}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { gap: 8 },
  tabRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  summaryCard: { padding: 16, borderRadius: 20, gap: 6 },
  priceBadgeRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  boostRow: { gap: 6, paddingTop: 6 },
  noticeCard: { padding: 14, borderRadius: 16 },
  sectionList: { gap: 14 },
  planCard: { padding: 18, borderRadius: 22, gap: 10 },
  planName: { fontFamily: fonts.display, fontSize: 19 },
  cardTitle: { fontFamily: fonts.strong, fontSize: 15 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  featureList: { gap: 4 },
  pickWrapper: { padding: 14, borderRadius: 22, gap: 12 },
  reasonRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pickActions: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  sentCard: { padding: 16, borderRadius: 18, gap: 6 },
  previewText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
});
