import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Api,
  type ExploreTaxonomyResponse,
  type Match,
} from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { FilterIcon } from '../../../shared/icons';
import { openLocationSettings } from '../../../shared/services/location';
import {
  Button,
  Choice,
  Feedback,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { DiscoveryFiltersPanel } from '../components/DiscoveryFiltersPanel';
import { IncompleteProfileBanner } from '../components/IncompleteProfileBanner';
import { LocationStrip } from '../components/LocationStrip';
import { SwipeDeck } from '../components/SwipeDeck';
import { getExploreTaxonomy } from '../discoveryApi';
import { useDiscovery } from '../hooks/useDiscovery';

export { ProfileCard } from '../components/ProfileCard';

export default function Discover({
  api,
  onMatch,
  onEditProfile,
  onOpenPremium,
}: {
  api: Api;
  onMatch: (match: Match) => void;
  onEditProfile?: () => void;
  onOpenPremium?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const task = useTask();
  const [filters, setFilters] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [taxonomy, setTaxonomy] = useState<ExploreTaxonomyResponse | null>(null);
  const state = useDiscovery({ api, task, onMatch });

  return (
    <Page>
      <View style={styles.topHeader}>
        <SectionHeader
          title="Khám phá"
          subtitle={
            state.appliedPreferences
              ? `${state.appliedPreferences.minAge}–${state.appliedPreferences.maxAge} tuổi · ${state.appliedPreferences.radiusKm} km`
              : 'Tìm người cùng nhịp'
          }
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.headerActionRow}
        >
          <Button
            compact
            pill
            secondary={filters}
            icon={<FilterIcon size={15} color={filters ? p.accent : p.ink} />}
            label="Bộ lọc cơ bản"
            disabled={task.busy || !state.appliedPreferences}
            onPress={() => {
              if (task.busy || !state.appliedPreferences) {
                return;
              }
              setFilters(value => !value);
            }}
          />
          <Button
            compact
            pill
            secondary={exploreOpen || !!state.topic || !!state.vibe}
            label="Chủ đề & Vibe"
            disabled={task.busy}
            onPress={() => {
              const next = !exploreOpen;
              setExploreOpen(next);
              if (next && !taxonomy) {
                void task.run(async () => {
                  setTaxonomy(await getExploreTaxonomy(api));
                });
              }
            }}
          />
          {onOpenPremium && (
            <Button
              compact
              pill
              secondary
              label={
                state.entitlement?.plan === 'gold'
                  ? 'Gặp Gold · Picks'
                  : state.entitlement?.plan === 'plus'
                    ? 'Gặp Plus'
                    : 'Plus / Gold'
              }
              onPress={onOpenPremium}
            />
          )}
          <Button
            compact
            pill
            label="Tải lại khám phá"
            disabled={task.busy}
            onPress={() => task.run(state.refresh)}
          />
        </ScrollView>
      </View>

      <Feedback task={task} />

      <LocationStrip
        appliedPreferences={state.appliedPreferences}
        locationStatus={state.locationStatus}
        busy={task.busy}
        onUpdateLocation={state.updateLocation}
        onOpenSettings={() => task.run(openLocationSettings)}
      />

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
            Bản nháp bộ lọc chưa áp dụng. Khám phá vẫn dùng bộ lọc đã lưu trên
            máy chủ.
          </Label>
        </View>
      )}

      {!state.appliedPreferences && !task.busy && (
        <Label muted>
          Tải lại khám phá để lấy bộ lọc đã lưu trước khi chỉnh sửa.
        </Label>
      )}

      {filters && state.appliedPreferences && (
        <DiscoveryFiltersPanel
          preferences={state.preferences}
          entitlement={state.entitlement}
          busy={task.busy}
          onToggleGender={state.toggleGender}
          onChangeNumber={state.changePreferenceNumber}
          onChangeAdvanced={state.changeAdvancedFilter}
          onOpenPremium={onOpenPremium}
          onSave={() =>
            task.run(async () => {
              if (await state.savePreferences()) {
                setFilters(false);
              }
            })
          }
        />
      )}

      {exploreOpen && taxonomy && (
        <Panel style={styles.explorePanel}>
          <Choice
            label="Khám phá theo chủ đề (S50)"
            value={state.topic}
            disabled={task.busy}
            options={[
              ['', 'Tất cả'],
              ...taxonomy.topics.map(t => [t.id, t.label] as [string, string]),
            ]}
            onChange={nextTopic => {
              state.applyExploreFilter(nextTopic, state.vibe).catch(() => {});
            }}
          />
          <Choice
            label="Tìm theo Vibe (S51)"
            value={state.vibe}
            disabled={task.busy}
            options={[
              ['', 'Tất cả'],
              ...taxonomy.vibes.map(v => [v.id, v.label] as [string, string]),
            ]}
            onChange={nextVibe => {
              state.applyExploreFilter(state.topic, nextVibe).catch(() => {});
            }}
          />
          {(state.topic || state.vibe) && (
            <Button
              compact
              pill
              secondary
              label="Xóa lọc chủ đề / Vibe"
              onPress={() => {
                state.applyExploreFilter('', '').catch(() => {});
              }}
            />
          )}
        </Panel>
      )}

      {!state.ownProfileComplete && (
        <IncompleteProfileBanner
          missingRequirements={state.missingRequirements}
          busy={task.busy}
          onEditProfile={onEditProfile}
        />
      )}

      {state.profile ? (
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
          onEnded={() => state.removeProfile(state.profile.userId)}
        />
      ) : (
        state.loaded &&
        !state.cursor &&
        !task.busy &&
        !task.error && (
          <View style={styles.emptyWrap}>
            <EmptyState
              title="Chưa có hồ sơ phù hợp với bộ lọc hiện tại"
              detail={
                state.emptyReason ??
                (state.locationStatus?.hasLocation
                  ? `Bán kính đã áp dụng: ${state.appliedPreferences?.radiusKm} km quanh vị trí đã lưu. Bạn có thể cập nhật GPS hoặc thay đổi bộ lọc rồi thử lại.`
                  : 'Bạn chưa lưu vị trí riêng để lọc theo bán kính. Có thể cập nhật GPS và đồng ý lưu hoặc kiểm tra bộ lọc hiện tại.')
              }
            />
            {onEditProfile && (
              <Button
                pill
                label="Xem hồ sơ của tôi"
                onPress={onEditProfile}
              />
            )}
          </View>
        )
      )}

      {state.loaded && !task.error && <Label muted>{state.radiusReason}</Label>}
      {!state.profiles.length && state.cursor && (
        <View style={styles.paginationWrap}>
          <Label muted>
            Còn trang khám phá để kiểm tra. Tải trang kế tiếp để tiếp tục.
          </Label>
          <Button
            pill
            label="Trang khám phá kế tiếp"
            disabled={task.busy}
            onPress={() => task.run(() => state.load(state.cursor ?? undefined))}
          />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  topHeader: { gap: 8 },
  headerActionRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  alertNotice: { padding: 12, borderRadius: 14, borderWidth: 1 },
  explorePanel: { padding: 16, borderRadius: 20, gap: 10 },
  emptyWrap: { gap: 14, alignItems: 'center' },
  paginationWrap: { gap: 8 },
});
