import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CalendarBlank,
  Clock,
  MapPin,
  Note,
  Plus,
} from 'phosphor-react-native';
import type { Api, DatePlan, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  DateTimePickerField,
  Feedback,
  Field,
  Palette,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import {
  buildGoogleCalendarUrl,
  createDatePlan,
  getDatePlans,
  updateDatePlan,
} from '../datesApi';

const statusLabels: Record<string, string> = {
  proposed: 'Đang chờ phản hồi',
  accepted: 'Đã chấp nhận',
  declined: 'Đã từ chối',
  cancelled: 'Đã hủy',
};

function defaultTomorrowIso() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return d.toISOString();
}

export function ChatDatePlanPanel({
  api,
  match,
  userId,
  disabled,
  embedded = false,
}: {
  api: Api;
  match: Match;
  userId: string;
  disabled?: boolean;
  embedded?: boolean;
}) {
  const p = React.useContext(Palette);
  const { isDark, accentSoft } = useSemanticColors();
  const task = useTask();
  const [plans, setPlans] = useState<DatePlan[]>([]);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultTomorrowIso);
  const [locationName, setLocationName] = useState('');
  const [notes, setNotes] = useState('');

  const cardBg = isDark ? '#14161C' : p.surface;
  const inputBg = isDark ? '#1B1E26' : p.soft;
  const softPillBg = isDark ? '#1F222B' : p.soft;

  const load = useCallback(async () => {
    const items = await getDatePlans(api, match.id);
    setPlans(items);
  }, [api, match.id]);

  useEffect(() => {
    void task.run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const handleCreate = () =>
    task.run(async () => {
      if (!title.trim()) {
        return;
      }
      const created = await createDatePlan(api, {
        matchId: match.id,
        title: title.trim(),
        scheduledAt: scheduledAt.trim(),
        durationMinutes: 90,
        timezone:
          Intl.DateTimeFormat().resolvedOptions().timeZone ||
          'Asia/Ho_Chi_Minh',
        locationName: locationName.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setPlans(prev => [created, ...prev]);
      setCreating(false);
      setTitle('');
      setLocationName('');
      setNotes('');
      task.setNotice('Đã đề xuất lịch hẹn trong cuộc trò chuyện.');
    });

  const handleAction = (id: string, action: 'accept' | 'decline' | 'cancel') =>
    task.run(async () => {
      const updated = await updateDatePlan(api, id, { action });
      setPlans(prev => prev.map(item => (item.id === id ? updated : item)));
      task.setNotice('Đã cập nhật trạng thái lịch hẹn.');
    });

  return (
    <View style={styles.root}>
      <View style={styles.rowBetween}>
        <Text style={[styles.heading, { color: p.ink }]}>
          {embedded ? 'Danh sách lịch hẹn' : 'Lịch hẹn trong chat'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={creating ? 'Đóng form' : 'Đề xuất hẹn'}
          disabled={disabled || task.busy}
          onPress={() => setCreating(v => !v)}
          style={({ pressed }) => [
            styles.togglePill,
            { backgroundColor: creating ? softPillBg : p.primary },
            (pressed || disabled || task.busy) && styles.pressed,
          ]}
        >
          {!creating && <Plus size={14} color={p.onPrimary} weight="bold" />}
          <Text
            style={[
              styles.togglePillText,
              { color: creating ? p.ink : p.onPrimary },
            ]}
          >
            {creating ? 'Đóng form' : 'Đề xuất'}
          </Text>
        </Pressable>
      </View>

      <Feedback task={task} />

      {creating && (
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg },
            !isDark && [styles.lightBorder, { borderColor: p.border }],
          ]}
        >
          <View style={styles.form}>
            <Field
              label="Tiêu đề buổi hẹn"
              value={title}
              compact
              pill
              borderless
              backgroundColor={inputBg}
              editable={!task.busy}
              onChangeText={setTitle}
            />
            <DateTimePickerField
              label="Thời gian hẹn"
              value={scheduledAt}
              disabled={task.busy}
              onChange={setScheduledAt}
            />
            <Field
              label="Địa điểm (tuỳ chọn)"
              value={locationName}
              compact
              pill
              borderless
              backgroundColor={inputBg}
              editable={!task.busy}
              onChangeText={setLocationName}
            />
            <Field
              label="Ghi chú (tuỳ chọn)"
              value={notes}
              compact
              pill
              borderless
              backgroundColor={inputBg}
              editable={!task.busy}
              onChangeText={setNotes}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gửi đề xuất lịch hẹn"
              disabled={task.busy || !title.trim() || !scheduledAt.trim()}
              onPress={handleCreate}
              style={({ pressed }) => [
                styles.primaryCta,
                { backgroundColor: p.primary },
                (pressed || task.busy || !title.trim() || !scheduledAt.trim()) &&
                  styles.pressed,
              ]}
            >
              {task.busy ? (
                <ActivityIndicator size="small" color={p.onPrimary} />
              ) : (
                <Text style={[styles.primaryCtaText, { color: p.onPrimary }]}>
                  Gửi đề xuất lịch hẹn
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      )}

      {!plans.length && !task.busy && !creating && (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: cardBg },
            !isDark && [styles.lightBorder, { borderColor: p.border }],
          ]}
        >
          <View style={[styles.emptyIconCircle, { backgroundColor: accentSoft }]}>
            <CalendarBlank size={26} color={p.accent} weight="fill" />
          </View>
          <Text style={[styles.emptyTitle, { color: p.ink }]}>
            Chưa có lịch hẹn nào
          </Text>
          <Text style={[styles.emptyDesc, { color: p.muted }]}>
            {`Chưa có lịch hẹn nào với ${match.otherUser.displayName}. Nhấn "Đề xuất" để chọn giờ và địa điểm gặp gỡ.`}
          </Text>
        </View>
      )}

      {plans.map(plan => {
        const accepted = plan.status === 'accepted';
        const canRespond =
          plan.status === 'proposed' && plan.proposerId !== userId;
        const canCancel =
          plan.status === 'proposed' || plan.status === 'accepted';
        const canExport =
          plan.status === 'proposed' || plan.status === 'accepted';
        return (
          <View
            key={plan.id}
            style={[
              styles.card,
              { backgroundColor: cardBg },
              !isDark && [styles.lightBorder, { borderColor: p.border }],
            ]}
          >
            <View style={styles.rowBetween}>
              <Text
                numberOfLines={2}
                style={[styles.planTitle, { color: p.ink }]}
              >
                {plan.title}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: accepted ? accentSoft : softPillBg },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: accepted ? p.accent : p.muted },
                  ]}
                >
                  {statusLabels[plan.status] ?? plan.status}
                </Text>
              </View>
            </View>

            <View style={styles.metaList}>
              <View style={styles.metaRow}>
                <Clock size={15} color={p.muted} weight="fill" />
                <Text style={[styles.metaText, { color: p.muted }]}>
                  {`${new Date(plan.scheduledAt).toLocaleString('vi-VN')} · ${plan.durationMinutes} phút`}
                </Text>
              </View>
              {!!plan.locationName && (
                <View style={styles.metaRow}>
                  <MapPin size={15} color={p.accent} weight="fill" />
                  <Text style={[styles.metaText, { color: p.ink }]}>
                    {plan.locationName}
                  </Text>
                </View>
              )}
              {!!plan.notes && (
                <View style={styles.metaRow}>
                  <Note size={15} color={p.muted} weight="fill" />
                  <Text style={[styles.metaText, { color: p.muted }]}>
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
                    disabled={disabled || task.busy}
                    onPress={() => handleAction(plan.id, 'accept')}
                    style={({ pressed }) => [
                      styles.actionPill,
                      { backgroundColor: p.primary },
                      (pressed || disabled || task.busy) && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[styles.actionPillText, { color: p.onPrimary }]}
                    >
                      Chấp nhận
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={disabled || task.busy}
                    onPress={() => handleAction(plan.id, 'decline')}
                    style={({ pressed }) => [
                      styles.actionPill,
                      { backgroundColor: softPillBg },
                      (pressed || disabled || task.busy) && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.actionPillText, { color: p.ink }]}>
                      Từ chối
                    </Text>
                  </Pressable>
                </>
              )}
              {canCancel && (
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled || task.busy}
                  onPress={() => handleAction(plan.id, 'cancel')}
                  style={({ pressed }) => [
                    styles.actionPill,
                    { backgroundColor: softPillBg },
                    (pressed || disabled || task.busy) && styles.pressed,
                  ]}
                >
                  <Text style={[styles.actionPillText, { color: p.ink }]}>
                    Hủy lịch
                  </Text>
                </Pressable>
              )}
              {canExport && (
                <Pressable
                  accessibilityRole="button"
                  disabled={task.busy}
                  onPress={() => {
                    Linking.openURL(buildGoogleCalendarUrl(plan)).catch(
                      () => {},
                    );
                  }}
                  style={({ pressed }) => [
                    styles.actionPill,
                    { backgroundColor: softPillBg },
                    (pressed || task.busy) && styles.pressed,
                  ]}
                >
                  <Text style={[styles.actionPillText, { color: p.ink }]}>
                    Google Calendar
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  heading: { fontFamily: fonts.strong, fontSize: 15.5, flex: 1 },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 999,
  },
  togglePillText: { fontFamily: fonts.strong, fontSize: 13 },
  card: {
    borderRadius: 20,
    padding: 14,
    gap: 12,
  },
  lightBorder: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  form: { gap: 10 },
  primaryCta: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  primaryCtaText: { fontFamily: fonts.strong, fontSize: 14.5 },
  emptyCard: {
    borderRadius: 20,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  planTitle: { fontFamily: fonts.strong, fontSize: 15, flex: 1 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: { fontFamily: fonts.strong, fontSize: 11.5 },
  metaList: { gap: 6 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionPill: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: { fontFamily: fonts.strong, fontSize: 12.5 },
  pressed: { opacity: 0.6 },
});
