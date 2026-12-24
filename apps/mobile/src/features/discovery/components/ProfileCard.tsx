import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ArrowUp, MapPin, MusicNotes } from 'phosphor-react-native';
import { Api, type Profile } from '../../../shared/api';
import { CheckIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import {
  Chip,
  Palette,
  Panel,
  PaperSurface,
  SkeletonImage,
  Title,
  s,
  useSemanticColors,
} from '../../../shared/ui';
import { ItunesPreviewPlayer } from '../../profile/components/ItunesPreviewPlayer';
import { CircularPlayButton } from '../../profile/components/MusicPickerSheetContent';

const genderLabels: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

const goalLabels: Record<string, string> = {
  relationship: 'Tìm mối quan hệ lâu dài',
  friendship: 'Tìm bạn',
  casual: 'Tìm hiểu nhẹ nhàng',
  unsure: 'Đang tìm hiểu bản thân',
};

const childrenLabels: Record<string, string> = {
  none: 'Chưa có con',
  have: 'Đã có con',
  want: 'Muốn có con',
  unsure: 'Chưa chắc chắn',
  prefer_not_to_say: 'Không chia sẻ',
};

const lifestyleFieldLabels: Record<string, string> = {
  smoking: 'Hút thuốc',
  drinking: 'Rượu bia',
  zodiac: 'Cung',
};

const lifestyleValueLabels: Record<string, string> = {
  never: 'Không',
  sometimes: 'Thỉnh thoảng',
  often: 'Thường xuyên',
  prefer_not_to_say: 'Không chia sẻ',
};

function formatLifestyleItems(profile: Profile): string[] {
  return Object.entries(profile.lifestyle ?? {})
    .filter(([, value]) => !!value)
    .map(
      ([key, value]) =>
        `${lifestyleFieldLabels[key] ?? key}: ${lifestyleValueLabels[value ?? ''] ?? value}`,
    );
}

function formatAdvancedItems(profile: Profile): string[] {
  const items: string[] = [];
  if (profile.advanced?.heightCm) {
    items.push(`${profile.advanced.heightCm} cm`);
  }
  if (profile.advanced?.hometown) {
    items.push(profile.advanced.hometown);
  }
  if (profile.advanced?.education) {
    items.push(profile.advanced.education);
  }
  if (profile.advanced?.religion) {
    items.push(profile.advanced.religion);
  }
  if (profile.advanced?.children) {
    items.push(
      childrenLabels[profile.advanced.children] ?? profile.advanced.children,
    );
  }
  return items;
}

export function ProfileCard({
  profile,
  api,
  previewBadge,
  onOpenDetail,
  immersive = false,
  footerOverlay,
  topRightAction,
  interactive = true,
}: {
  profile: Profile;
  api: Api;
  previewBadge?: string;
  onOpenDetail?: () => void;
  immersive?: boolean;
  footerOverlay?: React.ReactNode;
  topRightAction?: React.ReactNode;
  interactive?: boolean;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const photos = profile.media.filter(item => item.kind === 'image');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [trackProgress, setTrackProgress] = useState(0);

  useEffect(() => {
    setPhotoIndex(0);
    setExpanded(false);
    setPlayingTrackId(null);
    setPlayingUrl(null);
    setTrackProgress(0);
  }, [profile.userId]);

  const safeIndex = photos.length ? Math.min(photoIndex, photos.length - 1) : 0;
  const activePhoto = photos[safeIndex];
  const activeCaption = activePhoto?.caption?.trim() || '';
  const gender = genderLabels[profile.gender] ?? profile.gender;
  const goal = goalLabels[profile.datingGoal] ?? profile.datingGoal;
  const lifestyleItems = formatLifestyleItems(profile);
  const advancedItems = formatAdvancedItems(profile);
  const isVerified =
    profile.verification?.mode === 'real' &&
    profile.verification.status === 'verified';

  if (immersive) {
    const statusBadgeText =
      typeof profile.distanceKm === 'number' && profile.distanceKm <= 5
        ? 'Gần xung quanh'
        : profile.mood?.label || profile.reputationBadges?.[0] || null;
    const distanceLabel =
      typeof profile.distanceKm === 'number'
        ? `Cách xa ${Math.max(1, Math.round(profile.distanceKm))} km`
        : profile.advanced?.hometown || goal;
    const gradientId = `cardScrim-${profile.userId}`;

    if (!activePhoto) {
      return (
        <View
          style={[
            styles.immersiveCard,
            { backgroundColor: p.surface },
          ]}
        >
          {!!topRightAction && interactive && (
            <View style={styles.immersiveTopRight}>{topRightAction}</View>
          )}
          <View style={styles.immersiveNoPhotoBody}>
            <View
              style={[
                styles.monogramCircle,
                { backgroundColor: semantic.accentSoft, borderColor: p.accent },
              ]}
            >
              <Text
                accessibilityLabel={`${profile.displayName} chưa thêm ảnh`}
                style={[s.avatarText, { color: p.accent }]}
              >
                {profile.displayName.trim().slice(0, 1).toUpperCase() || '?'}
              </Text>
            </View>
            <Text style={[styles.noPhotoText, { color: p.muted }]}>
              Chưa thêm ảnh hồ sơ
            </Text>
            <View style={styles.immersiveNoPhotoInfo}>
              <View style={styles.immersiveNoPhotoIdentityRow}>
                <View style={styles.nameAgeRow}>
                  <Title>{`${profile.displayName}, ${profile.age}`}</Title>
                  {isVerified && (
                    <View style={styles.heroVerifiedBadge}>
                      <CheckIcon size={12} color="#FFFFFF" />
                    </View>
                  )}
                </View>
                {onOpenDetail && interactive && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xem chi tiết hồ sơ ${profile.displayName}`}
                    onPress={onOpenDetail}
                    style={({ pressed }) => [
                      styles.immersiveArrowBtn,
                      {
                        backgroundColor: semantic.isDark
                          ? 'rgba(255,255,255,0.14)'
                          : p.soft,
                      },
                      pressed && styles.arrowPressed,
                    ]}
                  >
                    <ArrowUp size={17} weight="bold" color={p.ink} />
                  </Pressable>
                )}
              </View>
              <View style={[styles.subheadRow, styles.centerRow]}>
                <Chip label={gender} />
                <Chip label={goal} />
                {typeof profile.distanceKm === 'number' && (
                  <Chip label={`Cách xa ${Math.max(1, Math.round(profile.distanceKm))} km`} />
                )}
              </View>
              {!!profile.bio && (
                <Text
                  numberOfLines={2}
                  style={[styles.noPhotoBio, { color: p.muted }]}
                >
                  {profile.bio}
                </Text>
              )}
            </View>
          </View>
          {footerOverlay && (
            <View style={styles.immersiveNoPhotoFooter}>{footerOverlay}</View>
          )}
        </View>
      );
    }

    return (
      <View style={[styles.immersiveCard, styles.immersivePhotoBg]}>
        <SkeletonImage
          source={api.mediaSource(activePhoto.url)}
          skeletonBorderRadius={28}
          accessibilityLabel={`Ảnh hồ sơ ${profile.displayName}`}
          style={styles.heroPhoto}
          resizeMode="cover"
        />

        {photos.length > 1 && (
          <View style={styles.dotIndicatorRow} pointerEvents="none">
            {photos.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.dotPill,
                  idx === safeIndex
                    ? styles.dotPillActive
                    : styles.dotPillInactive,
                ]}
              />
            ))}
          </View>
        )}

        {!!topRightAction && interactive && (
          <View style={styles.immersiveTopRight}>{topRightAction}</View>
        )}

        {interactive && photos.length > 1 ? (
          <View style={styles.photoTapLayer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ảnh trước"
              style={styles.photoTapSide}
              onPress={() =>
                setPhotoIndex(idx => (idx > 0 ? idx - 1 : photos.length - 1))
              }
            />
            {onOpenDetail && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xem chi tiết hồ sơ ${profile.displayName}`}
                style={styles.photoTapCenter}
                onPress={onOpenDetail}
              />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ảnh tiếp theo"
              style={styles.photoTapSide}
              onPress={() => setPhotoIndex(idx => (idx + 1) % photos.length)}
            />
          </View>
        ) : interactive && onOpenDetail ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Xem chi tiết hồ sơ ${profile.displayName}`}
            style={styles.photoTapLayer}
            onPress={onOpenDetail}
          />
        ) : null}

        <View pointerEvents="none" style={styles.immersiveScrimWrap}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0B0C10" stopOpacity="0" />
                <Stop offset="0.38" stopColor="#0B0C10" stopOpacity="0.42" />
                <Stop offset="0.72" stopColor="#0B0C10" stopOpacity="0.86" />
                <Stop offset="1" stopColor="#0B0C10" stopOpacity="0.98" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        </View>

        {!!previewBadge && (
          <View style={styles.previewCornerBadge}>
            <Text style={styles.previewCornerText}>{previewBadge}</Text>
          </View>
        )}

        <View
          pointerEvents={interactive ? 'box-none' : 'none'}
          style={styles.immersiveBottomWrap}
        >
          <View style={styles.immersiveInfo}>
            {!!activeCaption && (
              <View style={styles.photoCaptionPill}>
                <Text numberOfLines={2} style={styles.photoCaptionPillText}>
                  {activeCaption}
                </Text>
              </View>
            )}
            {!!statusBadgeText && (
              <View style={styles.statusWhitePill}>
                <Text style={styles.statusWhitePillText}>
                  {statusBadgeText}
                </Text>
              </View>
            )}
            <View style={styles.immersiveIdentityRow}>
              <View style={styles.immersiveIdentityLeft}>
                <View style={styles.immersiveNameLine}>
                  <Text numberOfLines={1} style={styles.immersiveHeroName}>
                    {profile.displayName}{' '}
                    <Text style={styles.immersiveHeroAge}>{profile.age}</Text>
                  </Text>
                  {isVerified && (
                    <View style={styles.heroVerifiedBadge}>
                      <CheckIcon size={12} color="#FFFFFF" />
                    </View>
                  )}
                </View>
                <View style={styles.immersiveDistanceRow}>
                  <MapPin
                    size={15}
                    weight="regular"
                    color="rgba(255,255,255,0.78)"
                  />
                  <Text
                    numberOfLines={1}
                    style={styles.immersiveDistanceText}
                  >
                    {distanceLabel}
                  </Text>
                </View>
              </View>
              {onOpenDetail && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Xem chi tiết hồ sơ ${profile.displayName}`}
                  onPress={onOpenDetail}
                  style={({ pressed }) => [
                    styles.immersiveArrowBtn,
                    pressed && styles.arrowPressed,
                  ]}
                >
                  <ArrowUp size={17} weight="bold" color="#FFFFFF" />
                </Pressable>
              )}
            </View>
          </View>
          {footerOverlay}
        </View>
      </View>
    );
  }

  return (
    <Panel style={styles.cardContainer}>
      {!activePhoto ? (
        <PaperSurface
          style={[s.avatar, styles.avatarHero, { backgroundColor: p.soft }]}
        >
          <View
            style={[
              styles.monogramCircle,
              { backgroundColor: semantic.accentSoft, borderColor: p.accent },
            ]}
          >
            <Text
              accessibilityLabel={`${profile.displayName} chưa thêm ảnh`}
              style={[s.avatarText, { color: p.accent }]}
            >
              {profile.displayName.trim().slice(0, 1).toUpperCase() || '?'}
            </Text>
          </View>
          <Text style={[styles.noPhotoText, { color: p.muted }]}>
            Chưa thêm ảnh hồ sơ
          </Text>
        </PaperSurface>
      ) : (
        <View style={styles.photoWrap}>
          <SkeletonImage
            source={api.mediaSource(activePhoto.url)}
            accessibilityLabel={`Ảnh hồ sơ ${profile.displayName}`}
            style={styles.heroPhoto}
            resizeMode="cover"
          />
          {photos.length > 1 && (
            <View style={styles.photoBars} pointerEvents="none">
              {photos.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.photoBar,
                    idx === safeIndex
                      ? styles.photoBarActive
                      : styles.photoBarInactive,
                  ]}
                />
              ))}
            </View>
          )}
          {photos.length > 1 ? (
            <View style={styles.photoTapLayer}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh trước"
                style={styles.photoTapSide}
                onPress={() =>
                  setPhotoIndex(idx => (idx > 0 ? idx - 1 : photos.length - 1))
                }
              />
              {onOpenDetail && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Xem chi tiết hồ sơ ${profile.displayName}`}
                  style={styles.photoTapCenter}
                  onPress={onOpenDetail}
                />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh tiếp theo"
                style={styles.photoTapSide}
                onPress={() => setPhotoIndex(idx => (idx + 1) % photos.length)}
              />
            </View>
          ) : (
            onOpenDetail && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xem chi tiết hồ sơ ${profile.displayName}`}
                style={styles.photoTapLayer}
                onPress={onOpenDetail}
              />
            )
          )}
          <View pointerEvents="none" style={styles.scrimWrap}>
            <View style={styles.scrimTop} />
            <View style={styles.scrimMid} />
            <View style={styles.scrimBottom} />
          </View>
          {!!previewBadge && (
            <View style={styles.previewCornerBadge}>
              <Text style={styles.previewCornerText}>{previewBadge}</Text>
            </View>
          )}
          <View style={styles.photoOverlayInfo}>
            <View style={styles.overlayHeaderRow}>
              <View style={styles.nameAgeRow}>
                <Text style={styles.heroName}>
                  {`${profile.displayName} ${profile.age}`}
                </Text>
                {isVerified && (
                  <View style={styles.heroVerifiedBadge}>
                    <CheckIcon size={12} color="#FFFFFF" />
                  </View>
                )}
                {typeof profile.distanceKm === 'number' && (
                  <View style={styles.heroTagPill}>
                    <Text style={styles.heroTagText}>
                      {`Cách bạn ~${profile.distanceKm} km`}
                    </Text>
                  </View>
                )}
                {profile.reputationBadges?.map(badge => (
                  <View key={badge} style={styles.heroTagPill}>
                    <Text style={styles.heroTagText}>{`✓ ${badge}`}</Text>
                  </View>
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  onOpenDetail
                    ? `Xem chi tiết hồ sơ ${profile.displayName}`
                    : expanded
                      ? 'Thu gọn chi tiết hồ sơ'
                      : 'Mở rộng chi tiết hồ sơ'
                }
                onPress={() => {
                  if (onOpenDetail) {
                    onOpenDetail();
                  } else {
                    setExpanded(v => !v);
                  }
                }}
                style={({ pressed }) => [
                  styles.expandArrowBtn,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={styles.expandArrowText}>
                  {onOpenDetail ? '↗' : expanded ? '↓' : '↑'}
                </Text>
              </Pressable>
            </View>

            {!!profile.bio && (
              <View style={styles.overlayQuoteCard}>
                <Text style={styles.overlayQuoteEyebrow}>❝ {goal}</Text>
                <Text style={styles.overlayQuoteText} numberOfLines={2}>
                  {profile.bio}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {!activePhoto && (
        <View style={styles.headerInfo}>
          <View style={styles.nameAgeRow}>
            <Title>{`${profile.displayName}, ${profile.age}`}</Title>
            {isVerified && (
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: semantic.accentSoft,
                    borderColor: p.accent,
                  },
                ]}
              >
                <Text style={[styles.verifiedText, { color: p.accent }]}>
                  ✓ Đã xác minh
                </Text>
              </View>
            )}
          </View>
          <View style={styles.subheadRow}>
            <Chip label={gender} />
            <Chip label={goal} />
            {typeof profile.distanceKm === 'number' && (
              <Chip label={`Cách bạn ~${profile.distanceKm} km`} />
            )}
            {profile.reputationBadges?.map(badge => (
              <Chip key={badge} label={`✓ ${badge}`} selected />
            ))}
          </View>
        </View>
      )}

      {expanded && (
        <View style={styles.modularStack}>
          <View style={[styles.expandedTopBar, { borderColor: p.border }]}>
            <View style={styles.nameAgeRow}>
              <Text style={[styles.expandedName, { color: p.ink }]}>
                {`${profile.displayName} ${profile.age}`}
              </Text>
              {isVerified && (
                <View style={styles.heroVerifiedBadge}>
                  <CheckIcon size={12} color="#FFFFFF" />
                </View>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Thu gọn hồ sơ"
              onPress={() => setExpanded(false)}
              style={({ pressed }) => [
                styles.collapseRedBtn,
                { backgroundColor: p.primary },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[styles.expandArrowText, { color: p.onPrimary }]}>
                ↓
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.blockCard,
              { backgroundColor: p.soft, borderColor: p.border },
            ]}
          >
            <Text style={[styles.blockEyebrow, { color: p.muted }]}>
              ĐANG TÌM KIẾM
            </Text>
            <Text style={[styles.blockHighlight, { color: p.ink }]}>
              {goal}
            </Text>
          </View>

          {!!profile.bio && (
            <View
              style={[
                styles.blockCard,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <Text style={[styles.blockEyebrow, { color: p.muted }]}>
                ❝ GIỚI THIỆU BẢN THÂN
              </Text>
              <Text style={[styles.blockQuote, { color: p.ink }]}>
                {profile.bio}
              </Text>
            </View>
          )}

          {profile.interests && profile.interests.length > 0 && (
            <View
              style={[
                styles.blockCard,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <Text style={[styles.blockEyebrow, { color: p.muted }]}>
                SỞ THÍCH
              </Text>
              <View style={styles.chipRow}>
                {profile.interests.map((interest, idx) => (
                  <Chip key={`${interest}-${idx}`} label={interest} selected />
                ))}
              </View>
            </View>
          )}

          {(advancedItems.length > 0 || gender) && (
            <View
              style={[
                styles.blockCard,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <Text style={[styles.blockEyebrow, { color: p.muted }]}>
                THÔNG TIN CƠ BẢN
              </Text>
              <View style={styles.basicsList}>
                <Text style={[styles.basicRow, { color: p.ink }]}>
                  • Giới tính: {gender}
                </Text>
                {advancedItems.map((item, idx) => (
                  <Text
                    key={`${item}-${idx}`}
                    style={[styles.basicRow, { color: p.ink }]}
                  >
                    • {item}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {(lifestyleItems.length > 0 ||
            profile.mood ||
            profile.personality) && (
            <View
              style={[
                styles.blockCard,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <Text style={[styles.blockEyebrow, { color: p.muted }]}>
                LỐI SỐNG & CÁ NHÂN HÓA
              </Text>
              <View style={styles.chipRow}>
                {profile.mood && <Chip label={profile.mood.label} selected />}
                {profile.personality && (
                  <Chip label={`MBTI: ${profile.personality.type}`} />
                )}
                {lifestyleItems.map((item, idx) => (
                  <Chip key={`${item}-${idx}`} label={item} />
                ))}
              </View>
            </View>
          )}

          {profile.music &&
            ((profile.music.tracks?.length ?? 0) > 0 ||
              profile.music.artists.length > 0 ||
              profile.music.genres.length > 0) && (
              <View
                style={[
                  styles.blockCard,
                  { backgroundColor: p.soft, borderColor: p.border },
                ]}
              >
                <Text style={[styles.blockEyebrow, { color: p.muted }]}>
                  GU ÂM NHẠC
                </Text>
                {profile.music.tracks && profile.music.tracks.length > 0 && (
                  <View style={styles.trackList}>
                    <ItunesPreviewPlayer
                      previewUrl={playingUrl}
                      onProgress={state => setTrackProgress(state.progress)}
                      onEnded={() => {
                        setPlayingTrackId(null);
                        setPlayingUrl(null);
                        setTrackProgress(0);
                      }}
                      onError={() => {
                        setPlayingTrackId(null);
                        setPlayingUrl(null);
                        setTrackProgress(0);
                      }}
                    />
                    {profile.music.tracks.map(track => {
                      const isPlaying = playingTrackId === track.id;
                      return (
                        <View key={track.id} style={styles.trackRow}>
                          <View style={styles.trackArtBox}>
                            {track.artworkUrl ? (
                              <Image
                                source={{ uri: track.artworkUrl }}
                                style={styles.trackArt}
                              />
                            ) : (
                              <View
                                style={[
                                  styles.trackArt,
                                  styles.trackArtFallback,
                                  { backgroundColor: semantic.accentSoft },
                                ]}
                              >
                                <MusicNotes
                                  size={18}
                                  weight="fill"
                                  color={p.accent}
                                />
                              </View>
                            )}
                            {track.previewUrl && (
                              <CircularPlayButton
                                playing={isPlaying}
                                progress={isPlaying ? trackProgress : 0}
                                accentColor={p.primary}
                                label={
                                  isPlaying
                                    ? `Tạm dừng ${track.trackName}`
                                    : `Phát ${track.trackName}`
                                }
                                onPress={() => {
                                  if (isPlaying) {
                                    setPlayingTrackId(null);
                                    setPlayingUrl(null);
                                    setTrackProgress(0);
                                  } else {
                                    setPlayingTrackId(track.id);
                                    setPlayingUrl(track.previewUrl ?? null);
                                    setTrackProgress(0);
                                  }
                                }}
                              />
                            )}
                          </View>
                          <View style={styles.trackMeta}>
                            <Text
                              numberOfLines={1}
                              style={[styles.trackName, { color: p.ink }]}
                            >
                              {track.trackName}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={[styles.trackArtist, { color: p.muted }]}
                            >
                              {track.artistName}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
                {(profile.music.artists.length > 0 ||
                  profile.music.genres.length > 0) && (
                  <View style={styles.chipRow}>
                    {profile.music.artists.map((artist, idx) => (
                      <Chip key={`artist-${idx}`} label={artist} />
                    ))}
                    {profile.music.genres.map((genre, idx) => (
                      <Chip key={`genre-${idx}`} label={genre} />
                    ))}
                  </View>
                )}
              </View>
            )}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  cardContainer: { padding: 0, borderRadius: 28, overflow: 'hidden' },
  trackList: { gap: 10 },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trackArtBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackArt: { width: 44, height: 44, borderRadius: 10 },
  trackArtFallback: { alignItems: 'center', justifyContent: 'center' },
  trackMeta: { flex: 1, minWidth: 0, gap: 2 },
  trackName: { fontFamily: fonts.strong, fontSize: 13.5 },
  trackArtist: { fontFamily: fonts.body, fontSize: 12 },
  avatarHero: { height: 260, borderRadius: 0, borderWidth: 0 },
  monogramCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPhotoText: { fontFamily: fonts.body, fontSize: 13.5 },
  photoWrap: {
    height: 490,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#1E2026',
    position: 'relative',
  },
  overlayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  expandArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandArrowText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 16,
    lineHeight: 18,
  },
  overlayQuoteCard: {
    backgroundColor: 'rgba(20,22,28,0.72)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  overlayQuoteEyebrow: {
    color: 'rgba(255,255,255,0.75)',
    fontFamily: fonts.strong,
    fontSize: 11.5,
  },
  overlayQuoteText: {
    color: '#FFFFFF',
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 18,
  },
  modularStack: {
    padding: 12,
    gap: 10,
  },
  expandedTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  expandedName: {
    fontFamily: fonts.display,
    fontSize: 22,
  },
  collapseRedBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockCard: {
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 8,
  },
  blockEyebrow: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    letterSpacing: 0.4,
  },
  blockHighlight: {
    fontFamily: fonts.strong,
    fontSize: 16,
  },
  blockQuote: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
    lineHeight: 22,
  },
  basicsList: {
    gap: 4,
  },
  basicRow: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  expandToggle: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  expandToggleText: { fontFamily: fonts.strong, fontSize: 12.5 },
  heroPhoto: { width: '100%', height: '100%' },
  photoBars: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    gap: 5,
    zIndex: 5,
  },
  photoBar: { flex: 1, height: 3.5, borderRadius: 999 },
  photoBarActive: { backgroundColor: '#FFFFFF' },
  photoBarInactive: { backgroundColor: 'rgba(255, 255, 255, 0.36)' },
  photoTapLayer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    zIndex: 4,
  },
  photoTapSide: { flex: 1 },
  photoTapCenter: { flex: 1.5 },
  scrimWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 175,
    zIndex: 2,
  },
  scrimTop: { flex: 1, backgroundColor: 'rgba(17, 17, 22, 0.12)' },
  scrimMid: { flex: 1, backgroundColor: 'rgba(17, 17, 22, 0.42)' },
  scrimBottom: { flex: 1.4, backgroundColor: 'rgba(17, 17, 22, 0.72)' },
  previewCornerBadge: {
    position: 'absolute',
    top: 24,
    right: 14,
    backgroundColor: 'rgba(17, 17, 22, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    zIndex: 6,
  },
  previewCornerText: { color: '#FFFFFF', fontFamily: fonts.strong, fontSize: 11.5 },
  photoOverlayInfo: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 18,
    gap: 8,
    zIndex: 3,
  },
  heroName: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 35,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(5, 150, 105, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroVerifiedText: { color: '#FFFFFF', fontFamily: fonts.strong, fontSize: 11.5 },
  heroTagPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroTagText: { color: '#FFFFFF', fontFamily: fonts.strong, fontSize: 12.5 },
  headerInfo: { paddingHorizontal: 20, paddingTop: 18, gap: 10 },
  nameAgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  verifiedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  verifiedText: { fontFamily: fonts.strong, fontSize: 12 },
  subheadRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  cardBody: { padding: 18, gap: 16 },
  bioBox: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 5 },
  bioLabel: { fontFamily: fonts.strong, fontSize: 11, letterSpacing: 1 },
  bioText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  sectionWrap: { gap: 8 },
  sectionEyebrow: { fontFamily: fonts.strong, fontSize: 11, letterSpacing: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  immersiveCard: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 0,
    position: 'relative',
  },
  immersivePhotoBg: {
    backgroundColor: '#121318',
  },
  immersiveTopRight: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 7,
  },
  dotIndicatorRow: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 6,
  },
  dotPill: {
    height: 4,
    borderRadius: 2,
  },
  dotPillActive: {
    width: 14,
    backgroundColor: '#FFFFFF',
  },
  dotPillInactive: {
    width: 6,
    backgroundColor: 'rgba(255,255,255,0.38)',
  },
  immersiveScrimWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '48%',
    zIndex: 2,
  },
  immersiveBottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
  },
  immersiveInfo: {
    paddingHorizontal: 18,
    paddingBottom: 2,
    gap: 6,
  },
  statusWhitePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusWhitePillText: {
    color: '#141519',
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  immersiveIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  immersiveIdentityLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  immersiveNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  immersiveHeroName: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  immersiveHeroAge: {
    fontFamily: fonts.body,
    fontSize: 27,
    lineHeight: 34,
    color: 'rgba(255,255,255,0.92)',
  },
  immersiveDistanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  immersiveDistanceText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: 'rgba(255,255,255,0.82)',
    flexShrink: 1,
  },
  immersiveArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowPressed: {
    opacity: 0.72,
  },
  immersiveNoPhotoBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
    paddingBottom: 92,
  },
  immersiveNoPhotoInfo: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  immersiveNoPhotoIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  centerRow: {
    justifyContent: 'center',
  },
  noPhotoBio: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  immersiveNoPhotoFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  photoCaptionPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(15, 17, 23, 0.66)',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  photoCaptionPillText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#FFFFFF',
  },
});
