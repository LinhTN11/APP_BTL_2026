import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  CalendarPlus,
  CaretRight,
  CheckCircle,
  Clock,
  MapPin,
  NavigationArrow,
  Note,
  PhoneCall,
  Plus,
  ShareNetwork,
  ShieldWarning,
  Star,
  User,
  XCircle,
} from 'phosphor-react-native';
import {
  Api,
  type CalendarStatus,
  type DatePlan,
  type Match,
} from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { currentLocation } from '../../../shared/services/location';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  DateTimePickerField,
  Feedback,
  Field,
  JellyPillBar,
  Palette,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import type { ScreenId } from '../../catalog/screenCatalog';
import { getActiveMatches } from '../../matches/matchesApi';
import { PlacePickerModal } from '../components/PlacePickerModal';
import { VenuesSection } from '../components/VenuesSection';
import {
  PLACE_IMAGE_HEADERS,
  buildGoogleCalendarUrl,
  buildGoogleMapsDirectionsUrl,
  createDatePlan,
  getCalendarStatus,
  getDatePlans,
  reversePlace,
  submitDatePlanReview,
  updateDatePlan,
} from '../datesApi';

type DateSectionTab = 'all' | 'plans' | 'venues' | 'sos';

interface DatesCacheEntry {
  plans: DatePlan[];
  matches: Match[];
  calendarStatus: CalendarStatus | null;
  selectedMatchId: string;
  userCoords: { lat: number; lon: number } | null;
}

const datesCacheByUser = new Map<string, DatesCacheEntry>();

function readDatesCache(userId: string): DatesCacheEntry | undefined {
  return datesCacheByUser.get(userId);
}

function writeDatesCache(userId: string, patch: Partial<DatesCacheEntry>) {
  const prev = datesCacheByUser.get(userId);
  datesCacheByUser.set(userId, {
    plans: patch.plans ?? prev?.plans ?? [],
    matches: patch.matches ?? prev?.matches ?? [],
    calendarStatus:
      patch.calendarStatus !== undefined
        ? patch.calendarStatus
        : (prev?.calendarStatus ?? null),
    selectedMatchId:
      patch.selectedMatchId !== undefined
        ? patch.selectedMatchId
        : (prev?.selectedMatchId ?? ''),
    userCoords:
      patch.userCoords !== undefined
        ? patch.userCoords
        : (prev?.userCoords ?? null),
  });
}

const statusLabels: Record<string, string> = {
  proposed: 'Đang chờ',
  accepted: 'Đã chấp nhận',
  declined: 'Đã từ chối',
  cancelled: 'Đã hủy',
};

function defaultTomorrowIso() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return d.toISOString();
}

export function DatesScreen({
  api,
  userId,
}: {
  api: Api;
  userId: string;
  onOpenScreen?: (id: ScreenId) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const task = useTask();
  const initialCache = readDatesCache(userId);
  const [plans, setPlans] = useState<DatePlan[]>(
    () => initialCache?.plans ?? [],
  );
  const [matches, setMatches] = useState<Match[]>(
    () => initialCache?.matches ?? [],
  );
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(
    () => initialCache?.calendarStatus ?? null,
  );
  const [section, setSection] = useState<DateSectionTab>('all');
  const [creating, setCreating] = useState(false);
  const [creatingBusy, setCreatingBusy] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState(
    () => initialCache?.selectedMatchId ?? '',
  );
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultTomorrowIso);
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [selectedPlace, setSelectedPlace] = useState<{
    name: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    imageUrl?: string | null;
  } | null>(null);
  const [placePickerOpen, setPlacePickerOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(() => initialCache?.userCoords ?? null);
  const [locationReady, setLocationReady] = useState(
    () => initialCache?.userCoords != null,
  );

  const [sosPreview, setSosPreview] = useState<string | null>(null);
  const [reviewingPlanId, setReviewingPlanId] = useState<string | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [revPunctual, setRevPunctual] = useState(true);
  const [revAccurate, setRevAccurate] = useState(true);
  const [revRespectful, setRevRespectful] = useState(true);
  const [revNote, setRevNote] = useState('');

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#8E94A3' : p.muted;

  const load = useCallback(async () => {
    const [planList, matchList, calRes] = await Promise.all([
      getDatePlans(api),
      getActiveMatches(api).catch(() => [] as Match[]),
      getCalendarStatus(api).catch(() => null),
    ]);
    setPlans(planList);
    const activeMatches = matchList.filter(m => m.status === 'active');
    setMatches(activeMatches);
    const fallbackMatchId = activeMatches[0]?.id ?? '';
    if (fallbackMatchId) {
      setSelectedMatchId(prev => prev || fallbackMatchId);
    }
    setCalendarStatus(calRes);
    writeDatesCache(userId, {
      plans: planList,
      matches: activeMatches,
      calendarStatus: calRes,
      selectedMatchId:
        readDatesCache(userId)?.selectedMatchId || fallbackMatchId,
    });
  }, [api, userId]);

  useEffect(() => {
    if (readDatesCache(userId)) {
      void load().catch(() => {});
    } else {
      void task.run(load);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    let alive = true;
    void Promise.resolve(currentLocation())
      .then(loc => {
        if (
          alive &&
          loc &&
          Number.isFinite(loc.latitude) &&
          Number.isFinite(loc.longitude)
        ) {
          const next = { lat: loc.latitude, lon: loc.longitude };
          setUserCoords(prev =>
            prev &&
            prev.lat.toFixed(4) === next.lat.toFixed(4) &&
            prev.lon.toFixed(4) === next.lon.toFixed(4)
              ? prev
              : next,
          );
          writeDatesCache(userId, { userCoords: next });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) {
          setLocationReady(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const canCreate = Boolean(selectedMatchId && title.trim() && !creatingBusy && !task.busy);

  const handleCreate = () => {
    if (!canCreate) {
      return;
    }
    setCreatingBusy(true);
    void task
      .run(async () => {
        const parsedDuration = Number(durationMinutes);
        const created = await createDatePlan(api, {
          matchId: selectedMatchId,
          title: title.trim(),
          scheduledAt: scheduledAt.trim(),
          durationMinutes:
            Number.isFinite(parsedDuration) && parsedDuration >= 15
              ? Math.round(parsedDuration)
              : 90,
          timezone:
            Intl.DateTimeFormat().resolvedOptions().timeZone ||
            'Asia/Ho_Chi_Minh',
          locationName: selectedPlace?.name || undefined,
          ...(typeof selectedPlace?.latitude === 'number'
            ? { locationLat: selectedPlace.latitude }
            : {}),
          ...(typeof selectedPlace?.longitude === 'number'
            ? { locationLng: selectedPlace.longitude }
            : {}),
          ...(selectedPlace?.imageUrl
            ? { locationImageUrl: selectedPlace.imageUrl }
            : {}),
          notes: notes.trim() || undefined,
        });
        setPlans(prev => {
          const next = [created, ...prev];
          writeDatesCache(userId, { plans: next });
          return next;
        });
        setCreating(false);
        setTitle('');
        setSelectedPlace(null);
        setNotes('');
        task.setNotice('Đã tạo kế hoạch hẹn mới.');
      })
      .finally(() => setCreatingBusy(false));
  };

  const handleAction = (id: string, action: 'accept' | 'decline' | 'cancel') =>
    task.run(async () => {
      const updated = await updateDatePlan(api, id, { action });
      setPlans(prev => {
        const next = prev.map(item => (item.id === id ? updated : item));
        writeDatesCache(userId, { plans: next });
        return next;
      });
      task.setNotice('Đã cập nhật trạng thái kế hoạch hẹn.');
    });

  const sharePlan = (plan: DatePlan) => {
    const matchName =
      matches.find(m => m.id === plan.matchId)?.otherUser.displayName ??
      'người kết nối';
    const text = [
      `Kế hoạch hẹn trên Gặp: ${plan.title}`,
      `Với: ${matchName}`,
      `Thời gian: ${new Date(plan.scheduledAt).toLocaleString('vi-VN')} (${plan.timezone})`,
      plan.locationName ? `Địa điểm: ${plan.locationName}` : null,
      plan.notes ? `Ghi chú: ${plan.notes}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    void Share.share({ message: text }).catch(() => {});
  };

  const buildSosPreview = () =>
    task.run(async () => {
      const sections: string[] = [
        'Mình đang đi hẹn và gửi trước thông tin để bạn yên tâm nắm được lịch trình của mình nhé.',
      ];

      try {
        const loc = await currentLocation();
        const latStr = loc.latitude.toFixed(5);
        const lonStr = loc.longitude.toFixed(5);
        const place = await reversePlace(
          api,
          loc.latitude,
          loc.longitude,
        ).catch(() => null);
        const placeLabel = place?.address || place?.name;
        const mapsLink = `https://maps.google.com/?q=${latStr},${lonStr}`;
        sections.push(
          [
            placeLabel
              ? `Vị trí hiện tại của mình:\n${placeLabel}`
              : 'Vị trí hiện tại của mình:',
            `Bản đồ: ${mapsLink}`,
          ].join('\n'),
        );
      } catch {
        sections.push('Vị trí hiện tại: Hiện chưa lấy được tín hiệu GPS.');
      }

      const nextPlan = plans.find(
        item => item.status === 'accepted' || item.status === 'proposed',
      );
      if (nextPlan) {
        const matchName =
          matches.find(m => m.id === nextPlan.matchId)?.otherUser.displayName ??
          'người mới quen trên Gặp';
        const d = new Date(nextPlan.scheduledAt);
        const timeText = d.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        });
        const dateText = d.toLocaleDateString('vi-VN');
        const durationText =
          nextPlan.durationMinutes && nextPlan.durationMinutes > 0
            ? ` (dự kiến ${nextPlan.durationMinutes} phút)`
            : '';
        const planLines: string[] = [
          `Thông tin buổi hẹn:`,
          `• Buổi hẹn: ${nextPlan.title}`,
          `• Đi cùng: ${matchName}`,
          `• Thời gian: ${timeText} · ${dateText}${durationText}`,
        ];
        if (nextPlan.locationName) {
          planLines.push(`• Địa điểm: ${nextPlan.locationName}`);
        }
        if (
          typeof nextPlan.locationLat === 'number' &&
          typeof nextPlan.locationLng === 'number'
        ) {
          planLines.push(
            `• Bản đồ quán: https://maps.google.com/?q=${nextPlan.locationLat.toFixed(5)},${nextPlan.locationLng.toFixed(5)}`,
          );
        }
        sections.push(planLines.join('\n'));
      }

      sections.push(
        'Nếu quá giờ hẹn mà chưa thấy mình nhắn lại, bạn gọi điện hoặc kiểm tra giúp mình nhé. Cảm ơn bạn!',
      );
      setSosPreview(sections.join('\n\n'));
    });

  const statusTone = (status: string) => {
    if (status === 'accepted') {
      return {
        bg: isDark ? 'rgba(34, 197, 94, 0.16)' : '#DCFCE7',
        fg: isDark ? '#4ADE80' : '#15803D',
      };
    }
    if (status === 'proposed') {
      return {
        bg: isDark ? 'rgba(255, 75, 127, 0.16)' : '#FFE4EC',
        fg: p.primary,
      };
    }
    return {
      bg: inputBg,
      fg: mutedFg,
    };
  };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={task.busy}
            onRefresh={() => {
              void task.run(load);
            }}
            tintColor={p.primary}
            colors={[p.primary]}
          />
        }
      >
        <JellyPillBar
          trackColor={cardBg}
          pillColor={p.primary}
          activeLabelColor={p.onPrimary}
          mutedLabelColor={mutedFg}
          pillHeight={36}
          activeKey={section}
          onSelect={key => setSection(key as DateSectionTab)}
          tabs={[
            { key: 'all', label: 'Tất cả' },
            { key: 'plans', label: 'Lịch hẹn' },
            { key: 'venues', label: 'Địa điểm' },
            { key: 'sos', label: 'SOS' },
          ]}
        />

        <Feedback task={task} />

        {(section === 'all' || section === 'plans') && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.headerTextCol}>
                <Text style={[styles.sectionTitle, { color: p.ink }]}>
                  Kế hoạch hẹn của bạn
                </Text>
                <Text style={[styles.sectionSub, { color: mutedFg }]}>
                  Đồng bộ trạng thái hai chiều trong chat
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tạo kế hoạch hẹn"
                disabled={task.busy}
                onPress={() => setCreating(true)}
                style={({ pressed }) => [
                  styles.createPill,
                  { backgroundColor: p.primary },
                  pressed && styles.pressed,
                ]}
              >
                <Plus size={15} weight="bold" color={p.onPrimary} />
                <Text style={[styles.createPillText, { color: p.onPrimary }]}>
                  Tạo hẹn
                </Text>
              </Pressable>
            </View>

            {!plans.length && !task.busy ? (
              <EmptyState
                title="Chưa có kế hoạch hẹn nào"
                detail="Tạo kế hoạch hẹn với người bạn đã kết nối hoặc đề xuất trực tiếp trong cuộc trò chuyện."
              />
            ) : (
              <View style={styles.listStack}>
                {plans.map(plan => {
                  const matchName =
                    matches.find(m => m.id === plan.matchId)?.otherUser
                      .displayName ?? 'Kết nối';
                  const canRespond =
                    plan.status === 'proposed' && plan.proposerId !== userId;
                  const canCancel =
                    plan.status === 'proposed' || plan.status === 'accepted';
                  const canExport =
                    plan.status === 'proposed' || plan.status === 'accepted';
                  const tone = statusTone(plan.status);

                  return (
                    <View
                      key={plan.id}
                      style={[styles.card, { backgroundColor: cardBg }]}
                    >
                      {plan.locationImageUrl ? (
                        <Image
                          source={{
                            uri: plan.locationImageUrl,
                            headers: PLACE_IMAGE_HEADERS,
                          }}
                          style={styles.planBannerImg}
                          resizeMode="cover"
                        />
                      ) : null}
                      <View style={styles.rowBetween}>
                        <Text
                          numberOfLines={2}
                          style={[styles.cardTitle, { color: p.ink }]}
                        >
                          {plan.title}
                        </Text>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: tone.bg },
                          ]}
                        >
                          <Text
                            style={[styles.statusText, { color: tone.fg }]}
                          >
                            {statusLabels[plan.status] ?? plan.status}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.metaStack}>
                        <View style={styles.metaRow}>
                          <User size={15} weight="fill" color={mutedFg} />
                          <Text style={[styles.metaText, { color: p.ink }]}>
                            {`Cùng ${matchName}`}
                          </Text>
                        </View>
                        <View style={styles.metaRow}>
                          <Clock size={15} weight="fill" color={mutedFg} />
                          <Text style={[styles.metaText, { color: mutedFg }]}>
                            {`${new Date(plan.scheduledAt).toLocaleString(
                              'vi-VN',
                            )} · ${plan.durationMinutes} phút`}
                          </Text>
                        </View>
                        {!!plan.locationName && (
                          <View style={styles.metaRow}>
                            <MapPin size={15} weight="fill" color={p.primary} />
                            <Text
                              numberOfLines={2}
                              style={[styles.metaText, { color: p.ink }]}
                            >
                              {plan.locationName}
                            </Text>
                          </View>
                        )}
                        {!!plan.notes && (
                          <View style={styles.metaRow}>
                            <Note size={15} weight="fill" color={mutedFg} />
                            <Text style={[styles.metaText, { color: mutedFg }]}>
                              {plan.notes}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.actionRow}>
                        {canRespond && (
                          <>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Chấp nhận"
                              disabled={task.busy}
                              onPress={() => handleAction(plan.id, 'accept')}
                              style={({ pressed }) => [
                                styles.actionPill,
                                { backgroundColor: p.primary },
                                pressed && styles.pressed,
                              ]}
                            >
                              <CheckCircle
                                size={14}
                                weight="fill"
                                color={p.onPrimary}
                              />
                              <Text
                                style={[
                                  styles.actionPillText,
                                  { color: p.onPrimary },
                                ]}
                              >
                                Chấp nhận
                              </Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Từ chối"
                              disabled={task.busy}
                              onPress={() => handleAction(plan.id, 'decline')}
                              style={({ pressed }) => [
                                styles.actionPill,
                                { backgroundColor: inputBg },
                                pressed && styles.pressed,
                              ]}
                            >
                              <XCircle
                                size={14}
                                weight="fill"
                                color={mutedFg}
                              />
                              <Text
                                style={[
                                  styles.actionPillText,
                                  { color: p.ink },
                                ]}
                              >
                                Từ chối
                              </Text>
                            </Pressable>
                          </>
                        )}
                        {canExport && (
                          <>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Mở Google Calendar"
                              disabled={task.busy}
                              onPress={() => {
                                Linking.openURL(
                                  buildGoogleCalendarUrl(plan),
                                ).catch(() => {});
                              }}
                              style={({ pressed }) => [
                                styles.actionPill,
                                { backgroundColor: inputBg },
                                pressed && styles.pressed,
                              ]}
                            >
                              <Calendar
                                size={14}
                                weight="fill"
                                color={p.ink}
                              />
                              <Text
                                style={[
                                  styles.actionPillText,
                                  { color: p.ink },
                                ]}
                              >
                                Google Calendar
                              </Text>
                            </Pressable>
                            {(plan.locationName ||
                              (typeof plan.locationLat === 'number' &&
                                typeof plan.locationLng === 'number')) && (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Chỉ đường"
                                onPress={() => {
                                  Linking.openURL(
                                    buildGoogleMapsDirectionsUrl(plan),
                                  ).catch(() => {});
                                }}
                                style={({ pressed }) => [
                                  styles.actionPill,
                                  { backgroundColor: inputBg },
                                  pressed && styles.pressed,
                                ]}
                              >
                                <NavigationArrow
                                  size={14}
                                  weight="fill"
                                  color={p.primary}
                                />
                                <Text
                                  style={[
                                    styles.actionPillText,
                                    { color: p.ink },
                                  ]}
                                >
                                  Chỉ đường
                                </Text>
                              </Pressable>
                            )}
                          </>
                        )}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Chia sẻ"
                          onPress={() => sharePlan(plan)}
                          style={({ pressed }) => [
                            styles.actionPill,
                            { backgroundColor: inputBg },
                            pressed && styles.pressed,
                          ]}
                        >
                          <ShareNetwork
                            size={14}
                            weight="fill"
                            color={p.ink}
                          />
                          <Text
                            style={[styles.actionPillText, { color: p.ink }]}
                          >
                            Chia sẻ
                          </Text>
                        </Pressable>
                        {plan.status === 'accepted' && (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Đánh giá sau hẹn"
                            onPress={() =>
                              setReviewingPlanId(
                                reviewingPlanId === plan.id ? null : plan.id,
                              )
                            }
                            style={({ pressed }) => [
                              styles.actionPill,
                              { backgroundColor: inputBg },
                              pressed && styles.pressed,
                            ]}
                          >
                            <Star size={14} weight="fill" color="#F59E0B" />
                            <Text
                              style={[styles.actionPillText, { color: p.ink }]}
                            >
                              Đánh giá
                            </Text>
                          </Pressable>
                        )}
                        {canCancel && (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Hủy lịch"
                            disabled={task.busy}
                            onPress={() => handleAction(plan.id, 'cancel')}
                            style={({ pressed }) => [
                              styles.actionPill,
                              { backgroundColor: inputBg },
                              pressed && styles.pressed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionPillText,
                                { color: p.error },
                              ]}
                            >
                              Hủy lịch
                            </Text>
                          </Pressable>
                        )}
                      </View>

                      {reviewingPlanId === plan.id && (
                        <View
                          style={[
                            styles.nestedBox,
                            { backgroundColor: inputBg },
                          ]}
                        >
                          <Text
                            style={[styles.nestedHint, { color: mutedFg }]}
                          >
                            Đánh giá riêng tư sau hẹn (chỉ dùng cho an toàn,
                            không lộ danh tính)
                          </Text>
                          <View style={styles.toggleRow}>
                            {(
                              [
                                [revPunctual, () => setRevPunctual(v => !v), 'Đúng giờ'],
                                [
                                  revAccurate,
                                  () => setRevAccurate(v => !v),
                                  'Giống ảnh hồ sơ',
                                ],
                                [
                                  revRespectful,
                                  () => setRevRespectful(v => !v),
                                  'Lịch sự, tôn trọng',
                                ],
                              ] as const
                            ).map(([checked, onToggle, label]) => (
                              <Pressable
                                key={label}
                                accessibilityRole="button"
                                accessibilityLabel={label}
                                accessibilityState={{ selected: checked }}
                                onPress={onToggle}
                                style={({ pressed }) => [
                                  styles.togglePill,
                                  {
                                    backgroundColor: checked
                                      ? p.primary
                                      : cardBg,
                                  },
                                  pressed && styles.pressed,
                                ]}
                              >
                                <CheckCircle
                                  size={14}
                                  weight="fill"
                                  color={checked ? p.onPrimary : mutedFg}
                                />
                                <Text
                                  style={[
                                    styles.toggleText,
                                    { color: checked ? p.onPrimary : p.ink },
                                  ]}
                                >
                                  {label}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                          <Field
                            label="Ghi chú riêng tư (tuỳ chọn)"
                            value={revNote}
                            pill
                            borderless
                            backgroundColor={cardBg}
                            onChangeText={setRevNote}
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Gửi đánh giá sau hẹn"
                            disabled={task.busy || reviewBusy}
                            onPress={() => {
                              setReviewBusy(true);
                              void task
                                .run(async () => {
                                  await submitDatePlanReview(api, plan.id, {
                                    punctual: revPunctual,
                                    accuratePhotos: revAccurate,
                                    respectful: revRespectful,
                                    note: revNote.trim() || undefined,
                                  });
                                  setReviewingPlanId(null);
                                  setRevNote('');
                                  task.setNotice(
                                    'Đã ghi nhận đánh giá sau hẹn riêng tư.',
                                  );
                                })
                                .finally(() => setReviewBusy(false));
                            }}
                            style={({ pressed }) => [
                              styles.fullPrimaryBtn,
                              { backgroundColor: p.primary },
                              pressed && styles.pressed,
                            ]}
                          >
                            {reviewBusy ? (
                              <ActivityIndicator
                                size="small"
                                color={p.onPrimary}
                              />
                            ) : (
                              <Text
                                style={[
                                  styles.fullPrimaryBtnText,
                                  { color: p.onPrimary },
                                ]}
                              >
                                Gửi đánh giá sau hẹn
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {(section === 'all' || section === 'sos') && (
          <View style={styles.sectionBlock}>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <View style={styles.rowBetween}>
                <View style={styles.eyebrowRow}>
                  <ShieldWarning size={18} weight="fill" color={p.error} />
                  <Text style={[styles.cardTitle, { color: p.ink }]}>
                    Bản xem trước SOS
                  </Text>
                </View>
                <View
                  style={[styles.statusPill, { backgroundColor: inputBg }]}
                >
                  <Text style={[styles.statusText, { color: mutedFg }]}>
                    Không tự gửi
                  </Text>
                </View>
              </View>

              <Text style={[styles.sectionSub, { color: mutedFg }]}>
                Chỉ tạo bản xem trước để bạn tự kiểm tra và chia sẻ khi cần.
                Không tự gửi tin nhắn hay tự gọi cứu hộ.
              </Text>

              <View style={styles.dualBtnRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tạo bản xem trước SOS"
                  disabled={task.busy}
                  onPress={buildSosPreview}
                  style={({ pressed }) => [
                    styles.halfBtn,
                    { backgroundColor: inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <ShieldWarning size={16} weight="fill" color={p.ink} />
                  <Text style={[styles.halfBtnText, { color: p.ink }]}>
                    Tạo bản nháp
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Gọi 113"
                  onPress={() => {
                    Linking.openURL('tel:113').catch(() => {});
                  }}
                  style={({ pressed }) => [
                    styles.halfBtn,
                    { backgroundColor: p.error },
                    pressed && styles.pressed,
                  ]}
                >
                  <PhoneCall size={16} weight="fill" color="#FFFFFF" />
                  <Text style={[styles.halfBtnText, styles.whiteText]}>
                    Gọi 113
                  </Text>
                </Pressable>
              </View>

              {sosPreview && (
                <View
                  style={[styles.nestedBox, { backgroundColor: inputBg }]}
                >
                  <Text style={[styles.previewBody, { color: p.ink }]}>
                    {sosPreview}
                  </Text>
                  <View style={styles.dualBtnRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Chia sẻ bản xem trước"
                      onPress={() => {
                        Share.share({ message: sosPreview }).catch(() => {});
                      }}
                      style={({ pressed }) => [
                        styles.halfBtn,
                        { backgroundColor: p.primary },
                        pressed && styles.pressed,
                      ]}
                    >
                      <ShareNetwork
                        size={16}
                        weight="fill"
                        color={p.onPrimary}
                      />
                      <Text
                        style={[styles.halfBtnText, { color: p.onPrimary }]}
                      >
                        Chia sẻ
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ẩn"
                      onPress={() => setSosPreview(null)}
                      style={({ pressed }) => [
                        styles.halfBtn,
                        { backgroundColor: cardBg },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.halfBtnText, { color: p.ink }]}>
                        Ẩn
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            {calendarStatus && (
              <View style={[styles.card, { backgroundColor: cardBg }]}>
                <View style={styles.eyebrowRow}>
                  <Calendar size={17} weight="fill" color={mutedFg} />
                  <Text style={[styles.eyebrowTitle, { color: mutedFg }]}>
                    Trạng thái đồng bộ lịch
                  </Text>
                </View>
                <Text style={[styles.calText, { color: p.ink }]}>
                  {`• Xuất .ics: ${calendarStatus.exportIcs.notice}`}
                </Text>
                <Text style={[styles.calText, { color: mutedFg }]}>
                  {`• Google Calendar: ${calendarStatus.googleCalendarSync.reason}`}
                </Text>
                <Text style={[styles.calText, { color: mutedFg }]}>
                  {`• Apple Calendar: ${calendarStatus.appleCalendarSync.reason}`}
                </Text>
              </View>
            )}
          </View>
        )}

        {(section === 'all' || section === 'venues') && (
          <VenuesSection
            api={api}
            userCoords={userCoords}
            locationReady={locationReady}
            onSelectVenue={venue => {
              setSelectedPlace({
                name: venue.name,
                address: venue.address,
                latitude: venue.latitude,
                longitude: venue.longitude,
                imageUrl: venue.imageUrl,
              });
              setCreating(true);
            }}
            onSelectVenueName={name => {
              setSelectedPlace({ name });
              setCreating(true);
            }}
          />
        )}
      </ScrollView>

      <BottomSheet
        visible={creating && !placePickerOpen}
        useModal
        onClose={() => {
          if (!creatingBusy) {
            setCreating(false);
          }
        }}
        title="Kế hoạch hẹn mới"
        headerIcon={<CalendarPlus size={18} weight="fill" color={p.primary} />}
        headerRight={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lưu kế hoạch hẹn"
            disabled={!canCreate}
            onPress={handleCreate}
            style={({ pressed }) => [
              styles.headerSaveBtn,
              {
                backgroundColor:
                  creatingBusy || canCreate ? p.primary : inputBg,
              },
              pressed && styles.pressed,
            ]}
          >
            {creatingBusy ? (
              <ActivityIndicator size="small" color={p.onPrimary} />
            ) : (
              <Text
                style={[
                  styles.headerSaveText,
                  { color: canCreate ? p.onPrimary : mutedFg },
                ]}
              >
                Lưu
              </Text>
            )}
          </Pressable>
        }
        initialHeightRatio={0.76}
        expandedHeightRatio={0.92}
      >
        <View style={styles.sheetStack}>
          <Feedback task={task} />
          {matches.length === 0 ? (
            <View style={[styles.sheetCard, { backgroundColor: cardBg }]}>
              <Text style={[styles.sectionSub, { color: mutedFg }]}>
                Bạn cần có ít nhất một kết nối đang hoạt động để đặt lịch hẹn.
              </Text>
            </View>
          ) : (
            <View style={[styles.sheetCard, { backgroundColor: cardBg }]}>
              <Text style={[styles.fieldEyebrow, { color: mutedFg }]}>
                Người hẹn
              </Text>
              <View style={styles.matchPillRow}>
                {matches.map(m => {
                  const active = selectedMatchId === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      accessibilityRole="button"
                      accessibilityLabel={m.otherUser.displayName}
                      accessibilityState={{ selected: active }}
                      disabled={creatingBusy}
                      onPress={() => setSelectedMatchId(m.id)}
                      style={({ pressed }) => [
                        styles.matchPill,
                        { backgroundColor: active ? p.primary : inputBg },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.matchPillText,
                          { color: active ? p.onPrimary : p.ink },
                        ]}
                      >
                        {m.otherUser.displayName}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Field
                label="Tiêu đề buổi hẹn"
                value={title}
                pill
                borderless
                backgroundColor={inputBg}
                editable={!creatingBusy}
                onChangeText={setTitle}
              />
              <DateTimePickerField
                label="Thời gian buổi hẹn"
                value={scheduledAt}
                disabled={creatingBusy}
                onChange={setScheduledAt}
              />
              <Field
                label="Thời lượng (phút, 15–480)"
                numeric
                pill
                borderless
                backgroundColor={inputBg}
                value={durationMinutes}
                editable={!creatingBusy}
                onChangeText={setDurationMinutes}
              />
              <Text style={[styles.fieldEyebrow, { color: mutedFg }]}>
                Địa điểm hẹn
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chọn địa điểm trên bản đồ"
                disabled={creatingBusy}
                onPress={() => setPlacePickerOpen(true)}
                style={({ pressed }) => [
                  styles.placePickerRow,
                  { backgroundColor: inputBg },
                  pressed && styles.pressed,
                ]}
              >
                {selectedPlace?.imageUrl ? (
                  <Image
                    source={{
                      uri: selectedPlace.imageUrl,
                      headers: PLACE_IMAGE_HEADERS,
                    }}
                    style={styles.placeThumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.placeThumbFallback,
                      { backgroundColor: cardBg },
                    ]}
                  >
                    <MapPin size={18} weight="fill" color={p.primary} />
                  </View>
                )}
                <View style={styles.placeTextCol}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.placeName,
                      { color: selectedPlace ? p.ink : mutedFg },
                    ]}
                  >
                    {selectedPlace?.name || 'Chọn địa điểm trên bản đồ'}
                  </Text>
                  {selectedPlace?.address ? (
                    <Text
                      numberOfLines={1}
                      style={[styles.placeAddr, { color: mutedFg }]}
                    >
                      {selectedPlace.address}
                    </Text>
                  ) : null}
                </View>
                <CaretRight size={16} weight="bold" color={mutedFg} />
              </Pressable>
              <Field
                label="Ghi chú (tuỳ chọn)"
                value={notes}
                pill
                borderless
                backgroundColor={inputBg}
                editable={!creatingBusy}
                onChangeText={setNotes}
              />
            </View>
          )}
        </View>
      </BottomSheet>

      <PlacePickerModal
        visible={placePickerOpen}
        api={api}
        initialPlace={selectedPlace}
        userCoords={userCoords}
        onClose={() => setPlacePickerOpen(false)}
        onSelect={place => {
          setSelectedPlace({
            name: place.name,
            address: place.address,
            latitude: place.latitude,
            longitude: place.longitude,
            imageUrl: place.imageUrl,
          });
          setPlacePickerOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 108,
    gap: 18,
  },
  sectionBlock: { gap: 12 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 17,
    includeFontPadding: false,
  },
  sectionSub: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  createPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  createPillText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  listStack: { gap: 12 },
  card: {
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  planBannerImg: {
    width: '100%',
    height: 144,
    borderRadius: 14,
  },
  placePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 16,
    padding: 10,
  },
  placeThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  placeThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeTextCol: {
    flex: 1,
    gap: 2,
  },
  placeName: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  placeAddr: {
    fontFamily: fonts.body,
    fontSize: 12,
    includeFontPadding: false,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  eyebrowTitle: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  cardTitle: {
    fontFamily: fonts.strong,
    fontSize: 16,
    flexShrink: 1,
    includeFontPadding: false,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusText: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  metaStack: { gap: 7 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  metaText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  actionPillText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  nestedBox: {
    borderRadius: 16,
    padding: 13,
    gap: 10,
  },
  nestedHint: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  toggleText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  dualBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  halfBtnText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  whiteText: { color: '#FFFFFF' },
  previewBody: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  calText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  fullPrimaryBtn: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullPrimaryBtnText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  sheetStack: {
    gap: 12,
    paddingTop: 4,
  },
  sheetCard: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  fieldEyebrow: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  matchPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  matchPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  matchPillText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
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
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
});
