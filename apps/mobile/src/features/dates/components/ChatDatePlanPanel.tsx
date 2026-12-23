import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';
import type { Api, DatePlan, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Chip,
  DateTimePickerField,
  Feedback,
  Field,
  Label,
  Palette,
  Panel,
  useTask,
} from '../../../shared/ui';
import {
  buildGoogleCalendarUrl,
  createDatePlan,
  fetchDatePlanIcs,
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
}: {
  api: Api;
  match: Match;
  userId: string;
  disabled?: boolean;
}) {
  const p = React.useContext(Palette);
  const task = useTask();
  const [plans, setPlans] = useState<DatePlan[]>([]);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultTomorrowIso);
  const [locationName, setLocationName] = useState('');
  const [notes, setNotes] = useState('');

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

  const handleExportIcs = (plan: DatePlan) =>
    task.run(async () => {
      const ics = await fetchDatePlanIcs(api, plan.id);
      await Share.share({
        title: `${plan.title}.ics`,
        message: ics,
      });
    });

  return (
    <Panel style={styles.panel}>
      <View style={styles.rowBetween}>
        <Text style={[styles.heading, { color: p.ink }]}>
          Lịch hẹn trong chat
        </Text>
        <Button
          compact
          pill
          secondary
          label={creating ? 'Đóng form' : '+ Đề xuất hẹn'}
          disabled={disabled || task.busy}
          onPress={() => setCreating(v => !v)}
        />
      </View>

      <Feedback task={task} />

      {creating && (
        <View style={styles.form}>
          <Field
            label="Tiêu đề buổi hẹn"
            value={title}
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
            editable={!task.busy}
            onChangeText={setLocationName}
          />
          <Field
            label="Ghi chú (tuỳ chọn)"
            value={notes}
            editable={!task.busy}
            onChangeText={setNotes}
          />
          <Button
            pill
            primary
            label="Gửi đề xuất lịch hẹn"
            disabled={task.busy || !title.trim() || !scheduledAt.trim()}
            onPress={handleCreate}
          />
        </View>
      )}

      {!plans.length && !task.busy && (
        <Label muted>
          Chưa có lịch hẹn nào với {match.otherUser.displayName}.
        </Label>
      )}

      {plans.map(plan => {
        const canRespond =
          plan.status === 'proposed' && plan.proposerId !== userId;
        const canCancel =
          plan.status === 'proposed' || plan.status === 'accepted';
        const canExport =
          plan.status === 'proposed' || plan.status === 'accepted';
        return (
          <View
            key={plan.id}
            style={[styles.planItem, { borderColor: p.border }]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.planTitle, { color: p.ink }]}>
                {plan.title}
              </Text>
              <Chip
                label={statusLabels[plan.status] ?? plan.status}
                selected={plan.status === 'accepted'}
              />
            </View>
            <Label muted>
              {new Date(plan.scheduledAt).toLocaleString('vi-VN')} ·{' '}
              {plan.durationMinutes} phút ({plan.timezone})
            </Label>
            {!!plan.locationName && <Label>Địa điểm: {plan.locationName}</Label>}
            {!!plan.notes && <Label muted>Ghi chú: {plan.notes}</Label>}

            <View style={styles.actionRow}>
              {canRespond && (
                <>
                  <Button
                    compact
                    pill
                    primary
                    label="Chấp nhận"
                    disabled={disabled || task.busy}
                    onPress={() => handleAction(plan.id, 'accept')}
                  />
                  <Button
                    compact
                    pill
                    secondary
                    label="Từ chối"
                    disabled={disabled || task.busy}
                    onPress={() => handleAction(plan.id, 'decline')}
                  />
                </>
              )}
              {canCancel && (
                <Button
                  compact
                  pill
                  secondary
                  label="Hủy lịch"
                  disabled={disabled || task.busy}
                  onPress={() => handleAction(plan.id, 'cancel')}
                />
              )}
              {canExport && (
                <>
                  <Button
                    compact
                    pill
                    secondary
                    label="Google Calendar"
                    disabled={task.busy}
                    onPress={() => {
                      Linking.openURL(buildGoogleCalendarUrl(plan)).catch(
                        () => {},
                      );
                    }}
                  />
                  <Button
                    compact
                    pill
                    secondary
                    label="Xuất .ics"
                    disabled={task.busy}
                    onPress={() => handleExportIcs(plan)}
                  />
                </>
              )}
            </View>
          </View>
        );
      })}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, borderRadius: 22, gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  heading: { fontFamily: fonts.strong, fontSize: 15 },
  form: { gap: 10 },
  planItem: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 6,
  },
  planTitle: { fontFamily: fonts.strong, fontSize: 14, flex: 1 },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
});
