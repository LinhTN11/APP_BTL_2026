import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';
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
  Button,
  Checkbox,
  Chip,
  Choice,
  DateTimePickerField,
  Feedback,
  Field,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  Title,
  useTask,
} from '../../../shared/ui';
import type { ScreenId } from '../../catalog/screenCatalog';
import { getActiveMatches } from '../../matches/matchesApi';
import { VenuesSection } from '../components/VenuesSection';
import {
  buildGoogleCalendarUrl,
  createDatePlan,
  fetchDatePlanIcs,
  getCalendarStatus,
  getDatePlans,
  submitDatePlanReview,
  updateDatePlan,
} from '../datesApi';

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
  const task = useTask();
  const [plans, setPlans] = useState<DatePlan[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(
    null,
  );
  const [section, setSection] = useState<'all' | 'plans' | 'venues' | 'sos'>('all');
  const [creating, setCreating] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultTomorrowIso);
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [locationName, setLocationName] = useState('');
  const [notes, setNotes] = useState('');

  const [sharePreview, setSharePreview] = useState<string | null>(null);
  const [sosPreview, setSosPreview] = useState<string | null>(null);
  const [reviewingPlanId, setReviewingPlanId] = useState<string | null>(null);
  const [revPunctual, setRevPunctual] = useState(true);
  const [revAccurate, setRevAccurate] = useState(true);
  const [revRespectful, setRevRespectful] = useState(true);
  const [revNote, setRevNote] = useState('');

  const load = useCallback(async () => {
    const [planList, matchList, calRes] = await Promise.all([
      getDatePlans(api),
      getActiveMatches(api).catch(() => [] as Match[]),
      getCalendarStatus(api).catch(() => null),
    ]);
    setPlans(planList);
    const activeMatches = matchList.filter(m => m.status === 'active');
    setMatches(activeMatches);
    if (activeMatches.length > 0 && !selectedMatchId) {
      setSelectedMatchId(activeMatches[0].id);
    }
    setCalendarStatus(calRes);
  }, [api, selectedMatchId]);

  useEffect(() => {
    void task.run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const handleCreate = () =>
    task.run(async () => {
      if (!selectedMatchId || !title.trim()) {
        return;
      }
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
        locationName: locationName.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setPlans(prev => [created, ...prev]);
      setCreating(false);
      setTitle('');
      setLocationName('');
      setNotes('');
      task.setNotice('Đã tạo kế hoạch hẹn mới.');
    });

  const handleAction = (id: string, action: 'accept' | 'decline' | 'cancel') =>
    task.run(async () => {
      const updated = await updateDatePlan(api, id, { action });
      setPlans(prev => prev.map(item => (item.id === id ? updated : item)));
      task.setNotice('Đã cập nhật trạng thái kế hoạch hẹn.');
    });

  const handleExportIcs = (plan: DatePlan) =>
    task.run(async () => {
      const ics = await fetchDatePlanIcs(api, plan.id);
      await Share.share({
        title: `${plan.title}.ics`,
        message: ics,
      });
    });

  const buildSharePreview = (plan: DatePlan) => {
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
    setSharePreview(text);
  };

  const buildSosPreview = () =>
    task.run(async () => {
      let coordsLine = 'Vị trí GPS: chưa lấy hoặc không có quyền.';
      try {
        const loc = await currentLocation();
        coordsLine = `Vị trí hiện tại (tham khảo): ${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}`;
      } catch {
        // Keep fallback message when GPS is unavailable or denied
      }
      const nextPlan = plans.find(
        item => item.status === 'accepted' || item.status === 'proposed',
      );
      const preview = [
        '[XEM TRƯỚC SOS · CHƯA GỬI]',
        'Tôi đang đi hẹn và muốn chia sẻ thông tin an toàn:',
        coordsLine,
        nextPlan
          ? `Buổi hẹn: ${nextPlan.title} lúc ${new Date(nextPlan.scheduledAt).toLocaleString('vi-VN')}${nextPlan.locationName ? ` tại ${nextPlan.locationName}` : ''}`
          : 'Chưa chọn kế hoạch hẹn cụ thể.',
        'Lưu ý: Ứng dụng không tự gửi tin hoặc gọi cứu hộ. Hãy chủ động chia sẻ hoặc gọi 113 khi khẩn cấp.',
      ].join('\n');
      setSosPreview(preview);
    });

  return (
    <Page>
      <View style={styles.intro}>
        <Title>Hẹn hò</Title>
        <Label muted>
          Lên lịch hẹn, khám phá địa điểm an toàn, chia sẻ kế hoạch và xem trước
          SOS.
        </Label>
      </View>

      <View style={styles.topActions}>
        {(
          [
            ['all', 'Tất cả'],
            ['plans', 'Lịch hẹn'],
            ['venues', 'Địa điểm'],
            ['sos', 'Lịch & SOS'],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            compact
            pill
            primary={section === key}
            secondary={section !== key}
            label={label}
            onPress={() => setSection(key)}
          />
        ))}
      </View>

      <Feedback task={task} />

      <View style={styles.topActions}>
        <Button
          compact
          pill
          primary
          label={creating ? 'Đóng form tạo hẹn' : '+ Tạo kế hoạch hẹn'}
          disabled={task.busy}
          onPress={() => {
            setCreating(v => !v);
            if (section !== 'all' && section !== 'plans') {
              setSection('plans');
            }
          }}
        />
        <Button
          compact
          pill
          secondary
          label="Tải lại"
          disabled={task.busy}
          onPress={() => task.run(load)}
        />
      </View>

      {creating && (
        <Panel style={styles.card}>
          <Text style={[styles.cardTitle, { color: p.ink }]}>
            Kế hoạch hẹn mới
          </Text>
          {matches.length === 0 ? (
            <Label muted>
              Bạn cần có ít nhất một kết nối đang hoạt động để đặt lịch hẹn.
            </Label>
          ) : (
            <>
              <Choice
                label="Người hẹn"
                value={selectedMatchId}
                disabled={task.busy}
                options={matches.map(m => [m.id, m.otherUser.displayName])}
                onChange={setSelectedMatchId}
              />
              <Field
                label="Tiêu đề buổi hẹn"
                value={title}
                editable={!task.busy}
                onChangeText={setTitle}
              />
              <DateTimePickerField
                label="Thời gian buổi hẹn"
                value={scheduledAt}
                disabled={task.busy}
                onChange={setScheduledAt}
              />
              <Field
                label="Thời lượng (phút, 15–480)"
                numeric
                value={durationMinutes}
                editable={!task.busy}
                onChangeText={setDurationMinutes}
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
                label="Lưu & gửi đề xuất hẹn"
                disabled={task.busy || !title.trim() || !selectedMatchId}
                onPress={handleCreate}
              />
            </>
          )}
        </Panel>
      )}

      {(section === 'all' || section === 'plans') && (
        <>
          <SectionHeader
            title="Kế hoạch hẹn của bạn"
            subtitle="Đồng bộ trạng thái hai chiều trong chat"
          />
          {!plans.length && !task.busy ? (
            <EmptyState
              title="Chưa có kế hoạch hẹn nào"
              detail="Tạo kế hoạch hẹn với người bạn đã kết nối hoặc đề xuất trực tiếp trong cuộc trò chuyện."
            />
          ) : (
            plans.map(plan => {
              const matchName =
                matches.find(m => m.id === plan.matchId)?.otherUser.displayName ??
                'Kết nối';
              const canRespond =
                plan.status === 'proposed' && plan.proposerId !== userId;
              const canCancel =
                plan.status === 'proposed' || plan.status === 'accepted';
              const canExport =
                plan.status === 'proposed' || plan.status === 'accepted';
              return (
                <Panel key={plan.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.cardTitle, { color: p.ink }]}>
                      {plan.title}
                    </Text>
                    <Chip
                      label={statusLabels[plan.status] ?? plan.status}
                      selected={plan.status === 'accepted'}
                    />
                  </View>
                  <Label muted>Cùng: {matchName}</Label>
                  <Label>
                    {new Date(plan.scheduledAt).toLocaleString('vi-VN')} ·{' '}
                    {plan.durationMinutes} phút ({plan.timezone})
                  </Label>
                  {!!plan.locationName && (
                    <Label>Địa điểm: {plan.locationName}</Label>
                  )}
                  {!!plan.notes && <Label muted>Ghi chú: {plan.notes}</Label>}

                  <View style={styles.actionRow}>
                    {canRespond && (
                      <>
                        <Button
                          compact
                          pill
                          primary
                          label="Chấp nhận"
                          disabled={task.busy}
                          onPress={() => handleAction(plan.id, 'accept')}
                        />
                        <Button
                          compact
                          pill
                          secondary
                          label="Từ chối"
                          disabled={task.busy}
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
                        disabled={task.busy}
                        onPress={() => handleAction(plan.id, 'cancel')}
                      />
                    )}
                    {canExport && (
                      <>
                        <Button
                          compact
                          pill
                          secondary
                          label="Mở Google Calendar"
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
                    <Button
                      compact
                      pill
                      secondary
                      label="Chia sẻ"
                      onPress={() => buildSharePreview(plan)}
                    />
                    {plan.status === 'accepted' && (
                      <Button
                        compact
                        pill
                        secondary
                        label="Đánh giá sau hẹn"
                        onPress={() =>
                          setReviewingPlanId(
                            reviewingPlanId === plan.id ? null : plan.id,
                          )
                        }
                      />
                    )}
                  </View>
                  {reviewingPlanId === plan.id && (
                    <View style={styles.sosBox}>
                      <Label muted>
                        Đánh giá riêng tư sau hẹn (chỉ dùng cho an toàn, không lộ
                        danh tính):
                      </Label>
                      <Checkbox
                        label="Đúng giờ"
                        checked={revPunctual}
                        onChange={() => setRevPunctual(v => !v)}
                      />
                      <Checkbox
                        label="Giống ảnh hồ sơ"
                        checked={revAccurate}
                        onChange={() => setRevAccurate(v => !v)}
                      />
                      <Checkbox
                        label="Lịch sự, tôn trọng"
                        checked={revRespectful}
                        onChange={() => setRevRespectful(v => !v)}
                      />
                      <Field
                        label="Ghi chú riêng tư (tuỳ chọn)"
                        value={revNote}
                        onChangeText={setRevNote}
                      />
                      <Button
                        compact
                        pill
                        primary
                        label="Gửi đánh giá sau hẹn"
                        disabled={task.busy}
                        onPress={() =>
                          task.run(async () => {
                            await submitDatePlanReview(api, plan.id, {
                              punctual: revPunctual,
                              accuratePhotos: revAccurate,
                              respectful: revRespectful,
                              note: revNote.trim() || undefined,
                            });
                            setReviewingPlanId(null);
                            setRevNote('');
                            task.setNotice('Đã ghi nhận đánh giá sau hẹn riêng tư.');
                          })
                        }
                      />
                    </View>
                  )}
                </Panel>
              );
            })
          )}
        </>
      )}

      {sharePreview && (
        <Panel style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: p.ink }]}>
              Xem trước chia sẻ kế hoạch
            </Text>
            <Chip label="Chủ động" selected />
          </View>
          <Label>{sharePreview}</Label>
          <View style={styles.actionRow}>
            <Button
              compact
              pill
              primary
              label="Mở chia sẻ hệ thống"
              onPress={() => {
                Share.share({ message: sharePreview }).catch(() => {});
              }}
            />
            <Button
              compact
              pill
              secondary
              label="Đóng"
              onPress={() => setSharePreview(null)}
            />
          </View>
        </Panel>
      )}

      {(section === 'all' || section === 'sos') && calendarStatus && (
        <Panel style={styles.card}>
          <Text style={[styles.cardTitle, { color: p.ink }]}>
            Trạng thái đồng bộ lịch
          </Text>
          <Label>• Xuất .ics: {calendarStatus.exportIcs.notice}</Label>
          <Label muted>
            • Google Calendar: {calendarStatus.googleCalendarSync.reason}
          </Label>
          <Label muted>
            • Apple Calendar: {calendarStatus.appleCalendarSync.reason}
          </Label>
        </Panel>
      )}

      {(section === 'all' || section === 'sos') && (
        <Panel style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: p.ink }]}>
              Bản xem trước SOS
            </Text>
            <Chip label="Không tự gửi" />
          </View>
          <Label muted>
            Chỉ tạo bản xem trước để bạn tự kiểm tra và chia sẻ khi cần. Không tự
            gửi tin nhắn hay tự gọi cứu hộ.
          </Label>
          <View style={styles.actionRow}>
            <Button
              compact
              pill
              secondary
              label="Tạo bản xem trước SOS"
              disabled={task.busy}
              onPress={buildSosPreview}
            />
            <Button
              compact
              pill
              secondary
              label="Gọi 113"
              onPress={() => {
                Linking.openURL('tel:113').catch(() => {});
              }}
            />
          </View>
          {sosPreview && (
            <View style={styles.sosBox}>
              <Label>{sosPreview}</Label>
              <View style={styles.actionRow}>
                <Button
                  compact
                  pill
                  primary
                  label="Chia sẻ bản xem trước"
                  onPress={() => {
                    Share.share({ message: sosPreview }).catch(() => {});
                  }}
                />
                <Button
                  compact
                  pill
                  secondary
                  label="Ẩn"
                  onPress={() => setSosPreview(null)}
                />
              </View>
            </View>
          )}
        </Panel>
      )}

      {(section === 'all' || section === 'venues') && (
        <VenuesSection
          api={api}
          onSelectVenueName={name => {
            setLocationName(name);
            setCreating(true);
            setSection('plans');
          }}
        />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  topActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pressed: { opacity: 0.78 },
  card: { padding: 16, borderRadius: 20, gap: 10 },
  cardTitle: { fontFamily: fonts.strong, fontSize: 15, flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  sosBox: { gap: 8, paddingTop: 6 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 18,
  },
  dateRowText: { flex: 1, gap: 4 },
  rowTitle: { fontFamily: fonts.strong, fontSize: 14 },
  summary: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18 },
  chevron: { fontSize: 28, lineHeight: 30 },
});
