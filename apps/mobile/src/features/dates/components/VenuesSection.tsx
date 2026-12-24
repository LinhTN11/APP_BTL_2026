import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  CalendarPlus,
  CaretRight,
  CheckCircle,
  MagnifyingGlass,
  MapPin,
  NavigationArrow,
  ShieldCheck,
  Star,
  Ticket,
  XCircle,
} from 'phosphor-react-native';
import type { Api, VenueItem, VenueReview } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Feedback,
  Field,
  Palette,
  SkeletonBox,
  SkeletonImage,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import {
  getPlaceImageSource,
  getVenueReviews,
  getVenues,
  submitVenueReview,
} from '../datesApi';

const STAR_OPTIONS = ['5', '4', '3', '2', '1'] as const;

interface VenuesCacheEntry {
  venues: VenueItem[];
  coordsKey: string;
}

const venuesCacheByApi = new WeakMap<Api, VenuesCacheEntry>();

function formatCoordsKey(coords?: { lat: number; lon: number } | null): string {
  if (
    !coords ||
    !Number.isFinite(coords.lat) ||
    !Number.isFinite(coords.lon)
  ) {
    return 'none';
  }
  return `${coords.lat.toFixed(3)},${coords.lon.toFixed(3)}`;
}

export function VenuesSection({
  api,
  userCoords,
  locationReady = true,
  onSelectVenueName,
  onSelectVenue,
}: {
  api: Api;
  userCoords?: { lat: number; lon: number } | null;
  locationReady?: boolean;
  onSelectVenueName?: (name: string) => void;
  onSelectVenue?: (venue: VenueItem) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const task = useTask();
  const [venues, setVenues] = useState<VenueItem[]>(
    () => venuesCacheByApi.get(api)?.venues ?? [],
  );
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<VenueItem | null>(null);
  const [reviews, setReviews] = useState<VenueReview[]>([]);

  const [rating, setRating] = useState('5');
  const [wellLit, setWellLit] = useState(true);
  const [crowdedEnough, setCrowdedEnough] = useState(true);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#8E94A3' : p.muted;

  const coordsKey = formatCoordsKey(userCoords);

  const load = useCallback(
    async (customQuery?: string) => {
      const q = (customQuery ?? query).trim();
      const list = await getVenues(api, q || undefined, userCoords ?? undefined);
      setVenues(list);
      if (!q) {
        venuesCacheByApi.set(api, { venues: list, coordsKey });
      }
    },
    [api, query, userCoords, coordsKey],
  );

  useEffect(() => {
    if (!locationReady) {
      return;
    }
    const cached = venuesCacheByApi.get(api);
    if (cached && cached.coordsKey === coordsKey && cached.venues.length > 0) {
      setVenues(cached.venues);
      return;
    }
    if (cached && cached.venues.length > 0) {
      void load('').catch(() => {});
    } else {
      void task.run(() => load(''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, locationReady, coordsKey]);

  const openDetail = (venue: VenueItem) => {
    setSelected(venue);
    setReviews([]);
    void task.run(async () => {
      const list = await getVenueReviews(api, venue.id);
      setReviews(list);
    });
  };

  const handleSubmitReview = () => {
    if (!selected || submittingReview || task.busy) {
      return;
    }
    setSubmittingReview(true);
    void task
      .run(async () => {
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
      })
      .finally(() => setSubmittingReview(false));
  };

  return (
    <View style={styles.section}>
      <View style={styles.headerBlock}>
        <Text style={[styles.sectionTitle, { color: p.ink }]}>
          Gợi ý địa điểm & An toàn
        </Text>
        <Text style={[styles.sectionSub, { color: mutedFg }]}>
          Ưu tiên không gian công cộng, có nguồn dữ liệu rõ ràng
        </Text>
      </View>

      <Feedback task={task} />

      <View style={[styles.searchBar, { backgroundColor: cardBg }]}>
        <MagnifyingGlass size={18} weight="fill" color={mutedFg} />
        <TextInput
          accessibilityLabel="Tìm địa điểm"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => {
            void task.run(() => load());
          }}
          placeholder="Tìm tên quán, quận, loại hình..."
          placeholderTextColor={mutedFg}
          returnKeyType="search"
          style={[styles.searchInput, { color: p.ink }]}
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xoá tìm kiếm địa điểm"
            hitSlop={8}
            onPress={() => {
              setQuery('');
              void task.run(() => load(''));
            }}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <XCircle size={18} weight="fill" color={mutedFg} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tìm địa điểm"
          disabled={task.busy}
          onPress={() => {
            void task.run(() => load());
          }}
          style={({ pressed }) => [
            styles.searchBtn,
            { backgroundColor: p.primary },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.searchBtnText, { color: p.onPrimary }]}>Tìm</Text>
        </Pressable>
      </View>

      {venues.length === 0 && task.busy ? (
        <View style={styles.venueGrid}>
          {[0, 1, 2, 3].map(idx => (
            <View key={idx} style={styles.gridCard}>
              <SkeletonBox width="100%" height="100%" borderRadius={20} />
            </View>
          ))}
        </View>
      ) : venues.length === 0 && !task.busy ? (
        <View style={[styles.emptyCard, { backgroundColor: cardBg }]}>
          <MapPin size={22} weight="fill" color={mutedFg} />
          <Text style={[styles.emptyText, { color: mutedFg }]}>
            Chưa tìm thấy địa điểm phù hợp.
          </Text>
        </View>
      ) : (
        <View style={styles.venueGrid}>
          {venues.map(venue => {
            const imgSource = getPlaceImageSource(venue);
            const scrimId = `venueScrim-${venue.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
            const badgeText =
              venue.avgRating != null
                ? `★ ${venue.avgRating} · ${venue.category}`
                : venue.category;
            return (
              <Pressable
                key={venue.id}
                accessibilityRole="button"
                accessibilityLabel={`Xem chi tiết ${venue.name}`}
                onPress={() => openDetail(venue)}
                style={({ pressed }) => [
                  styles.gridCard,
                  { backgroundColor: cardBg },
                  pressed && styles.pressed,
                ]}
              >
                <SkeletonImage
                  source={imgSource}
                  skeletonBorderRadius={20}
                  style={styles.gridImg}
                  resizeMode="cover"
                />
                <View pointerEvents="none" style={styles.gridScrim}>
                  <Svg width="100%" height="100%" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id={scrimId} x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#000000" stopOpacity="0.06" />
                        <Stop offset="48%" stopColor="#000000" stopOpacity="0.22" />
                        <Stop offset="100%" stopColor="#000000" stopOpacity="0.92" />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      x="0"
                      y="0"
                      width="100%"
                      height="100%"
                      fill={`url(#${scrimId})`}
                    />
                  </Svg>
                </View>

                <View style={styles.gridOverlay}>
                  <View style={styles.gridPill}>
                    <Text numberOfLines={1} style={styles.gridPillText}>
                      {badgeText}
                    </Text>
                  </View>
                  <Text numberOfLines={2} style={styles.gridName}>
                    {venue.name}
                  </Text>
                  <View style={styles.gridMetaRow}>
                    <View style={styles.gridDot} />
                    <Text numberOfLines={1} style={styles.gridMetaText}>
                      {`${
                        typeof venue.distanceKm === 'number'
                          ? `~${venue.distanceKm} km · `
                          : ''
                      }${venue.district}`}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <BottomSheet
        visible={selected !== null}
        useModal
        onClose={() => setSelected(null)}
        title={selected?.name ?? 'Chi tiết địa điểm'}
        headerIcon={<MapPin size={18} weight="fill" color={p.primary} />}
        initialHeightRatio={0.76}
        expandedHeightRatio={0.92}
      >
        {selected && (
          <View style={styles.sheetStack}>
            <Feedback task={task} />

            <View style={[styles.sheetCard, { backgroundColor: cardBg }]}>
              <Image
                source={getPlaceImageSource(selected)}
                style={styles.sheetBannerImg}
                resizeMode="cover"
              />
              <Text style={[styles.sheetMeta, { color: mutedFg }]}>
                {`${selected.category} · ${selected.district}`}
              </Text>
              <View style={styles.metaRow}>
                <MapPin size={15} weight="fill" color={p.primary} />
                <Text style={[styles.sheetAddr, { color: p.ink }]}>
                  {selected.address}
                </Text>
              </View>
              <Text style={[styles.sheetSource, { color: mutedFg }]}>
                {`Nguồn: ${selected.source}`}
              </Text>

              {selected.safetyNotes.length > 0 && (
                <View style={styles.safetyList}>
                  {selected.safetyNotes.map((note, idx) => (
                    <View key={idx} style={styles.safetyRow}>
                      <ShieldCheck size={15} weight="fill" color="#22C55E" />
                      <Text style={[styles.safetyText, { color: p.ink }]}>
                        {note}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {selected.voucher && (
                <View style={[styles.voucherCard, { backgroundColor: inputBg }]}>
                  <View style={styles.voucherHeader}>
                    <Ticket
                      size={16}
                      weight="fill"
                      color={p.primary}
                      style={styles.voucherIcon}
                    />
                    <Text style={[styles.voucherTitle, { color: p.ink }]}>
                      {selected.voucher.title}
                    </Text>
                  </View>
                  <Text style={[styles.voucherSub, { color: mutedFg }]}>
                    {`Mã: ${selected.voucher.code} · ${selected.voucher.notice}`}
                  </Text>
                </View>
              )}

              <View style={styles.ctaRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mở bản đồ"
                  onPress={() => {
                    const queryText = encodeURIComponent(
                      `${selected.name}, ${selected.address}`,
                    );
                    void Linking.openURL(
                      `https://maps.google.com/?q=${queryText}`,
                    ).catch(() => {});
                  }}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { backgroundColor: inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <NavigationArrow size={16} weight="fill" color={p.ink} />
                  <Text style={[styles.secondaryBtnText, { color: p.ink }]}>
                    Mở bản đồ
                  </Text>
                </Pressable>

                {(onSelectVenue || onSelectVenueName) && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Chọn cho lịch hẹn"
                    onPress={() => {
                      if (onSelectVenue) {
                        onSelectVenue(selected);
                      } else if (onSelectVenueName) {
                        onSelectVenueName(selected.name);
                      }
                      setSelected(null);
                    }}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: p.primary },
                      pressed && styles.pressed,
                    ]}
                  >
                    <CalendarPlus size={16} weight="fill" color={p.onPrimary} />
                    <Text style={[styles.primaryBtnText, { color: p.onPrimary }]}>
                      Chọn hẹn
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={[styles.sheetCard, { backgroundColor: cardBg }]}>
              <Text style={[styles.subTitle, { color: p.ink }]}>
                {`Đánh giá an toàn (${reviews.length})`}
              </Text>

              <View style={styles.starRow}>
                {STAR_OPTIONS.map(val => {
                  const active = rating === val;
                  return (
                    <Pressable
                      key={val}
                      accessibilityRole="button"
                      accessibilityLabel={`${val} sao`}
                      accessibilityState={{ selected: active }}
                      disabled={task.busy || submittingReview}
                      onPress={() => setRating(val)}
                      style={({ pressed }) => [
                        styles.starPill,
                        { backgroundColor: active ? p.primary : inputBg },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Star
                        size={13}
                        weight="fill"
                        color={active ? p.onPrimary : '#F59E0B'}
                      />
                      <Text
                        style={[
                          styles.starText,
                          { color: active ? p.onPrimary : p.ink },
                        ]}
                      >
                        {val}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.toggleRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ánh sáng tốt"
                  accessibilityState={{ selected: wellLit }}
                  disabled={task.busy || submittingReview}
                  onPress={() => setWellLit(v => !v)}
                  style={({ pressed }) => [
                    styles.togglePill,
                    { backgroundColor: wellLit ? p.primary : inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <CheckCircle
                    size={15}
                    weight="fill"
                    color={wellLit ? p.onPrimary : mutedFg}
                  />
                  <Text
                    style={[
                      styles.toggleText,
                      { color: wellLit ? p.onPrimary : p.ink },
                    ]}
                  >
                    Ánh sáng tốt
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đủ người qua lại"
                  accessibilityState={{ selected: crowdedEnough }}
                  disabled={task.busy || submittingReview}
                  onPress={() => setCrowdedEnough(v => !v)}
                  style={({ pressed }) => [
                    styles.togglePill,
                    { backgroundColor: crowdedEnough ? p.primary : inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <CheckCircle
                    size={15}
                    weight="fill"
                    color={crowdedEnough ? p.onPrimary : mutedFg}
                  />
                  <Text
                    style={[
                      styles.toggleText,
                      { color: crowdedEnough ? p.onPrimary : p.ink },
                    ]}
                  >
                    Đủ người qua lại
                  </Text>
                </Pressable>
              </View>

              <Field
                label="Nhận xét thêm (tuỳ chọn)"
                value={comment}
                pill
                borderless
                backgroundColor={inputBg}
                editable={!task.busy && !submittingReview}
                onChangeText={setComment}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Gửi đánh giá địa điểm"
                disabled={task.busy || submittingReview}
                onPress={handleSubmitReview}
                style={({ pressed }) => [
                  styles.submitBtn,
                  { backgroundColor: p.primary },
                  pressed && styles.pressed,
                ]}
              >
                {submittingReview ? (
                  <ActivityIndicator size="small" color={p.onPrimary} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: p.onPrimary }]}>
                    Gửi đánh giá
                  </Text>
                )}
              </Pressable>

              {reviews.map(rev => (
                <View
                  key={rev.id}
                  style={[styles.reviewItem, { backgroundColor: inputBg }]}
                >
                  <View style={styles.reviewTop}>
                    <Star size={13} weight="fill" color="#F59E0B" />
                    <Text style={[styles.reviewScore, { color: p.ink }]}>
                      {`${rev.rating}/5 · ${
                        rev.wellLit ? 'Sáng sủa' : 'Hơi tối'
                      } · ${rev.crowdedEnough ? 'Đông người' : 'Vắng'}`}
                    </Text>
                  </View>
                  {!!rev.comment && (
                    <Text style={[styles.reviewComment, { color: mutedFg }]}>
                      {rev.comment}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  headerBlock: { gap: 3 },
  sectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 17,
    includeFontPadding: false,
  },
  sectionSub: {
    fontFamily: fonts.body,
    fontSize: 13,
  },
  searchBar: {
    height: 44,
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14.5,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  searchBtn: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  emptyCard: {
    borderRadius: 18,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 14,
  },
  listStack: { gap: 10 },
  venueGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  gridCard: {
    width: '48.4%',
    aspectRatio: 0.78,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  gridImg: {
    width: '100%',
    height: '100%',
  },
  gridScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: '20%',
  },
  gridOverlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    gap: 5,
  },
  gridPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: '100%',
  },
  gridPillText: {
    fontFamily: fonts.strong,
    fontSize: 11,
    color: '#111827',
  },
  gridName: {
    fontFamily: fonts.strong,
    fontSize: 15,
    lineHeight: 19,
    color: '#FFFFFF',
  },
  gridMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  gridDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  gridMetaText: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.88)',
    flex: 1,
  },
  venueCard: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  bannerWrap: {
    position: 'relative',
    width: '100%',
    height: 136,
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  bannerRatingPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 17, 23, 0.78)',
  },
  bannerRatingText: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  venueBody: {
    padding: 14,
    gap: 7,
  },
  sheetBannerImg: {
    width: '100%',
    height: 164,
    borderRadius: 14,
  },
  venueIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  venueTitleCol: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  inlineMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inlineMetaText: {
    fontFamily: fonts.body,
    fontSize: 12,
    includeFontPadding: false,
  },
  venueTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  venueName: {
    flex: 1,
    fontFamily: fonts.strong,
    fontSize: 15.5,
    includeFontPadding: false,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13,
    includeFontPadding: false,
  },
  voucherBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  voucherBadgeText: {
    flexShrink: 1,
    fontFamily: fonts.strong,
    fontSize: 12,
    includeFontPadding: false,
  },
  sheetStack: { gap: 12, paddingTop: 4 },
  sheetCard: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  sheetMeta: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
  },
  sheetAddr: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14,
  },
  sheetSource: {
    fontFamily: fonts.body,
    fontSize: 12,
  },
  safetyList: { gap: 8 },
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  safetyText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  voucherCard: {
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  voucherHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  voucherIcon: {
    marginTop: 2,
  },
  voucherTitle: {
    flex: 1,
    flexShrink: 1,
    fontFamily: fonts.strong,
    fontSize: 13.5,
    lineHeight: 19,
  },
  voucherSub: {
    fontFamily: fonts.body,
    fontSize: 12,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryBtnText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  subTitle: {
    fontFamily: fonts.strong,
    fontSize: 15,
    includeFontPadding: false,
  },
  starRow: {
    flexDirection: 'row',
    gap: 8,
  },
  starPill: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  starText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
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
    paddingVertical: 9,
    borderRadius: 999,
  },
  toggleText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  submitBtn: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewItem: {
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reviewScore: {
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  reviewComment: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
});
