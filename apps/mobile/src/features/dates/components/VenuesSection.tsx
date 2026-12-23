import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import type { Api, VenueItem, VenueReview } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Chip,
  Choice,
  Feedback,
  Field,
  Label,
  Palette,
  Panel,
  SectionHeader,
  useTask,
} from '../../../shared/ui';
import { getVenueReviews, getVenues, submitVenueReview } from '../datesApi';

export function VenuesSection({
  api,
  onSelectVenueName,
}: {
  api: Api;
  onSelectVenueName?: (name: string) => void;
}) {
  const p = React.useContext(Palette);
  const task = useTask();
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<VenueItem | null>(null);
  const [reviews, setReviews] = useState<VenueReview[]>([]);

  const [rating, setRating] = useState('5');
  const [wellLit, setWellLit] = useState(true);
  const [crowdedEnough, setCrowdedEnough] = useState(true);
  const [comment, setComment] = useState('');

  const load = useCallback(async () => {
    const list = await getVenues(api, query.trim() || undefined);
    setVenues(list);
  }, [api, query]);

  useEffect(() => {
    void task.run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetail = (venue: VenueItem) =>
    task.run(async () => {
      setSelected(venue);
      const list = await getVenueReviews(api, venue.id);
      setReviews(list);
    });

  const handleSubmitReview = () =>
    task.run(async () => {
      if (!selected) {
        return;
      }
      const saved = await submitVenueReview(api, selected.id, {
        rating: Number(rating) || 5,
        wellLit,
        crowdedEnough,
        comment: comment.trim() || undefined,
      });
      setReviews(prev => [saved, ...prev.filter(r => r.id !== saved.id)]);
      setComment('');
      await load();
      task.setNotice('Đã lưu đánh giá an toàn địa điểm.');
    });

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Gợi ý địa điểm & An toàn"
        subtitle="Ưu tiên không gian công cộng, có nguồn dữ liệu rõ ràng"
      />
      <Feedback task={task} />

      <Panel style={styles.card}>
        <Field
          label="Tìm theo tên, quận hoặc loại địa điểm"
          value={query}
          editable={!task.busy}
          onChangeText={setQuery}
        />
        <Button
          compact
          pill
          secondary
          label="Tìm địa điểm"
          disabled={task.busy}
          onPress={() => task.run(load)}
        />
      </Panel>

      {selected && (
        <Panel style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: p.ink }]}>
              {selected.name}
            </Text>
            <Button
              compact
              label="Đóng"
              onPress={() => setSelected(null)}
            />
          </View>
          <Label muted>{selected.category} · {selected.district}</Label>
          <Label>Địa chỉ: {selected.address}</Label>
          <Label muted>Nguồn: {selected.source}</Label>
          {selected.safetyNotes.map((note, idx) => (
            <Label key={idx}>• {note}</Label>
          ))}
          {selected.voucher && (
            <View style={[styles.voucherBox, { borderColor: p.border }]}>
              <Chip label="Voucher mẫu (Demo)" selected />
              <Label>{selected.voucher.title}</Label>
              <Label muted>Mã: {selected.voucher.code} · {selected.voucher.notice}</Label>
            </View>
          )}
          <View style={styles.rowBetween}>
            <Button
              compact
              pill
              secondary
              label="Mở bản đồ"
              onPress={() => {
                const queryText = encodeURIComponent(
                  `${selected.name}, ${selected.address}`,
                );
                void Linking.openURL(
                  `https://maps.google.com/?q=${queryText}`,
                ).catch(() => {});
              }}
            />
            {onSelectVenueName && (
              <Button
                compact
                pill
                primary
                label="Chọn cho lịch hẹn"
                onPress={() => {
                  onSelectVenueName(`${selected.name} (${selected.address})`);
                  setSelected(null);
                }}
              />
            )}
          </View>

          <View style={[styles.reviewBox, { borderColor: p.border }]}>
            <Text style={[styles.subTitle, { color: p.ink }]}>
              Đánh giá an toàn địa điểm ({reviews.length})
            </Text>
            <Choice
              label="Mức độ hài lòng (1–5 sao)"
              value={rating}
              disabled={task.busy}
              options={[
                ['5', '5 ★'],
                ['4', '4 ★'],
                ['3', '3 ★'],
                ['2', '2 ★'],
                ['1', '1 ★'],
              ]}
              onChange={setRating}
            />
            <Checkbox
              label="Ánh sáng tốt, dễ quan sát"
              checked={wellLit}
              disabled={task.busy}
              onChange={() => setWellLit(v => !v)}
            />
            <Checkbox
              label="Có đủ người qua lại / nhân viên"
              checked={crowdedEnough}
              disabled={task.busy}
              onChange={() => setCrowdedEnough(v => !v)}
            />
            <Field
              label="Nhận xét thêm (tuỳ chọn)"
              value={comment}
              editable={!task.busy}
              onChangeText={setComment}
            />
            <Button
              compact
              pill
              primary
              label="Gửi đánh giá địa điểm"
              disabled={task.busy}
              onPress={handleSubmitReview}
            />
            {reviews.map(rev => (
              <View key={rev.id} style={styles.revItem}>
                <Label>
                  ★ {rev.rating}/5 ·{' '}
                  {rev.wellLit ? 'Sáng sủa' : 'Hơi tối'} ·{' '}
                  {rev.crowdedEnough ? 'Đông người' : 'Vắng'}
                </Label>
                {!!rev.comment && <Label muted>{rev.comment}</Label>}
              </View>
            ))}
          </View>
        </Panel>
      )}

      {venues.map(venue => (
        <Panel key={venue.id} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: p.ink }]}>
              {venue.name}
            </Text>
            <Chip
              label={
                venue.avgRating != null
                  ? `★ ${venue.avgRating} (${venue.reviewCount})`
                  : venue.category
              }
            />
          </View>
          <Label muted>
            {venue.district}
            {typeof venue.distanceKm === 'number'
              ? ` · ~${venue.distanceKm} km`
              : ''}{' '}
            · {venue.address}
          </Label>
          <Button
            compact
            pill
            secondary
            label="Xem chi tiết & đánh giá"
            onPress={() => openDetail(venue)}
          />
        </Panel>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  card: { padding: 16, borderRadius: 20, gap: 10 },
  cardTitle: { fontFamily: fonts.strong, fontSize: 15, flex: 1 },
  subTitle: { fontFamily: fonts.strong, fontSize: 14 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  voucherBox: { borderTopWidth: 1, paddingTop: 8, gap: 4 },
  reviewBox: { borderTopWidth: 1, paddingTop: 10, gap: 8 },
  revItem: { paddingTop: 4, gap: 2 },
});
