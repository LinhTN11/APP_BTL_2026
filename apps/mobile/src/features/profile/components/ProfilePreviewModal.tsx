import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Brain,
  ChatCircleDots,
  GraduationCap,
  House,
  IdentificationCard,
  MagnifyingGlass,
  MusicNotes,
  Quotes,
  Ruler,
  SealCheck,
  Smiley,
  Sparkle,
  User,
  Users,
  Wine,
} from 'phosphor-react-native';
import type { Api, Profile } from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Chip, Palette, SkeletonImage, useSemanticColors } from '../../../shared/ui';
import {
  CHILDREN_LABELS,
  DATING_GOAL_LABELS,
  GENDER_LABELS,
  LIFESTYLE_FREQUENCY_LABELS,
} from '../constants/profileOptions';
import { ItunesPreviewPlayer } from './ItunesPreviewPlayer';
import { CircularPlayButton } from './MusicPickerSheetContent';

export function ProfilePreviewModal({
  visible,
  api,
  profile,
  headerTitle = 'Xem trước hồ sơ',
  loading = false,
  initialExpanded = false,
  footerExtra,
  onClose,
}: {
  visible: boolean;
  api: Api;
  profile: Profile | null;
  headerTitle?: string;
  loading?: boolean;
  initialExpanded?: boolean;
  footerExtra?: React.ReactNode;
  onClose: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };

  const [mounted, setMounted] = useState(visible);
  const [expanded, setExpanded] = useState(initialExpanded);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [trackProgress, setTrackProgress] = useState(0);

  const modalAnim = useRef(new Animated.Value(0)).current;
  const expandAnim = useRef(new Animated.Value(initialExpanded ? 1 : 0)).current;
  const sessionRef = useRef(0);

  useLayoutEffect(() => {
    if (visible) {
      setMounted(true);
      setExpanded(initialExpanded);
      expandAnim.setValue(initialExpanded ? 1 : 0);
      setPhotoIndex(0);
      setPlayingTrackId(null);
      setPlayingUrl(null);
      setTrackProgress(0);
    } else {
      setPlayingTrackId(null);
      setPlayingUrl(null);
      setTrackProgress(0);
    }
  }, [expandAnim, initialExpanded, visible]);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    const session = ++sessionRef.current;
    modalAnim.stopAnimation();
    if (reduceMotion) {
      modalAnim.setValue(visible ? 1 : 0);
      if (!visible) {
        setMounted(false);
      }
      return;
    }
    if (visible) {
      modalAnim.setValue(0);
      expandAnim.setValue(initialExpanded ? 1 : 0);
      Animated.timing(modalAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    } else {
      Animated.timing(modalAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start(({ finished }) => {
        if (finished && sessionRef.current === session) {
          setMounted(false);
          setExpanded(false);
        }
      });
    }
  }, [expandAnim, initialExpanded, modalAnim, mounted, reduceMotion, visible]);

  const animateExpand = useCallback(
    (next: boolean) => {
      setExpanded(next);
      expandAnim.stopAnimation();
      if (reduceMotion) {
        expandAnim.setValue(next ? 1 : 0);
        return;
      }
      Animated.timing(expandAnim, {
        toValue: next ? 1 : 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    },
    [expandAnim, reduceMotion],
  );

  const handleHardwareBack = useCallback(() => {
    if (expanded && !initialExpanded) {
      animateExpand(false);
      return;
    }
    onClose();
  }, [animateExpand, expanded, initialExpanded, onClose]);

  if (!mounted || (!profile && !loading)) {
    return null;
  }

  const surfaceBg = semantic.isDark ? '#0D0E12' : p.bg;
  const cardBg = semantic.isDark ? '#1A1C24' : '#FFFFFF';
  const mutedFg = semantic.isDark ? '#A5AAB8' : p.muted;
  const collapseCircleBg = semantic.isDark ? '#FFFFFF' : p.ink;
  const collapseCircleFg = semantic.isDark ? '#111217' : p.bg;

  const containerOpacity = modalAnim;
  const containerTranslateY = modalAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });

  if (!profile) {
    return (
      <Modal
        visible={mounted}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={handleHardwareBack}
      >
        <Animated.View
          style={[
            styles.root,
            {
              backgroundColor: surfaceBg,
              paddingTop: Math.max(12, insets.top),
              paddingBottom: Math.max(12, insets.bottom),
              opacity: containerOpacity,
              transform: [{ translateY: containerTranslateY }],
            },
          ]}
        >
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng xem trước hồ sơ"
              hitSlop={10}
              onPress={onClose}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            >
              <ArrowLeft size={24} color={p.ink} weight="bold" />
            </Pressable>
            <Text style={[styles.topTitle, { color: p.ink }]}>
              {headerTitle}
            </Text>
          </View>
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color={p.primary} />
          </View>
        </Animated.View>
      </Modal>
    );
  }

  const photos = (profile.media ?? []).filter(item => item.kind === 'image');
  const safeIndex = photos.length ? Math.min(photoIndex, photos.length - 1) : 0;
  const activePhoto = photos[safeIndex];
  const activeCaption = activePhoto?.caption?.trim() || '';
  const isVerified =
    profile.verification?.mode === 'real' &&
    profile.verification.status === 'verified';
  const genderLabel = GENDER_LABELS[profile.gender] ?? profile.gender;
  const goalLabel = DATING_GOAL_LABELS[profile.datingGoal] ?? profile.datingGoal;

  const coreRows: Array<{ icon: React.ReactNode; text: string }> = [];
  if (typeof profile.distanceKm === 'number') {
    coreRows.push({
      icon: <House size={18} weight="fill" color={mutedFg} />,
      text: `cách xa khoảng ${profile.distanceKm} km`,
    });
  } else if (profile.advanced?.hometown?.trim()) {
    coreRows.push({
      icon: <House size={18} weight="fill" color={mutedFg} />,
      text: profile.advanced.hometown.trim(),
    });
  } else {
    coreRows.push({
      icon: <House size={18} weight="fill" color={mutedFg} />,
      text: 'cách xa dưới 1 km',
    });
  }
  coreRows.push({
    icon: <User size={18} weight="fill" color={mutedFg} />,
    text: genderLabel,
  });
  if (profile.advanced?.heightCm) {
    coreRows.push({
      icon: <Ruler size={18} weight="fill" color={mutedFg} />,
      text: `${profile.advanced.heightCm} cm`,
    });
  }
  if (profile.advanced?.education?.trim()) {
    coreRows.push({
      icon: <GraduationCap size={18} weight="fill" color={mutedFg} />,
      text: profile.advanced.education.trim(),
    });
  }
  if (profile.advanced?.children) {
    coreRows.push({
      icon: <Users size={18} weight="fill" color={mutedFg} />,
      text:
        CHILDREN_LABELS[profile.advanced.children] ?? profile.advanced.children,
    });
  }
  if (profile.advanced?.religion?.trim()) {
    coreRows.push({
      icon: <Sparkle size={18} weight="fill" color={mutedFg} />,
      text: profile.advanced.religion.trim(),
    });
  }

  const lifestyleTags: string[] = [];
  if (profile.lifestyle?.zodiac?.trim()) {
    lifestyleTags.push(`Cung ${profile.lifestyle.zodiac.trim()}`);
  }
  if (profile.lifestyle?.smoking) {
    lifestyleTags.push(
      `Hút thuốc: ${
        LIFESTYLE_FREQUENCY_LABELS[profile.lifestyle.smoking] ??
        profile.lifestyle.smoking
      }`,
    );
  }
  if (profile.lifestyle?.drinking) {
    lifestyleTags.push(
      `Rượu bia: ${
        LIFESTYLE_FREQUENCY_LABELS[profile.lifestyle.drinking] ??
        profile.lifestyle.drinking
      }`,
    );
  }

  const detailTranslateY = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [26, 0],
  });
  const detailScale = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1],
  });
  const detailOpacity = expandAnim.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0, 0.9, 1],
  });

  const renderPhotoStage = (heightStyle: object) => (
    <View style={[styles.photoStage, heightStyle]}>
      {activePhoto ? (
        <SkeletonImage
          source={api.mediaSource(activePhoto.url)}
          accessibilityLabel={`Ảnh hồ sơ xem trước ${safeIndex + 1}`}
          style={styles.photoImg}
          resizeMode="cover"
        />
      ) : (
        <View
          style={[
            styles.photoFallback,
            { backgroundColor: semantic.accentSoft },
          ]}
        >
          <Text style={[styles.fallbackInitial, { color: p.accent }]}>
            {profile.displayName.trim().slice(0, 1).toUpperCase() || '?'}
          </Text>
          <Text style={[styles.fallbackText, { color: mutedFg }]}>
            Chưa có ảnh hồ sơ
          </Text>
        </View>
      )}

      {photos.length > 1 && (
        <>
          <View style={styles.barsRow} pointerEvents="none">
            {photos.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.bar,
                  idx === safeIndex ? styles.barActive : styles.barInactive,
                ]}
              />
            ))}
          </View>
          <View style={styles.tapLayer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ảnh trước"
              style={styles.tapHalf}
              onPress={() =>
                setPhotoIndex(idx => (idx > 0 ? idx - 1 : photos.length - 1))
              }
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ảnh tiếp theo"
              style={styles.tapHalf}
              onPress={() => setPhotoIndex(idx => (idx + 1) % photos.length)}
            />
          </View>
        </>
      )}
    </View>
  );

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={handleHardwareBack}
    >
      <Animated.View
        style={[
          styles.root,
          {
            backgroundColor: surfaceBg,
            paddingTop: Math.max(12, insets.top),
            paddingBottom: Math.max(12, insets.bottom),
            opacity: containerOpacity,
            transform: [{ translateY: containerTranslateY }],
          },
        ]}
      >
        {!expanded ? (
          <View style={styles.collapsedWrap}>
            <View style={styles.topBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đóng xem trước hồ sơ"
                hitSlop={10}
                onPress={onClose}
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              >
                <ArrowLeft size={24} color={p.ink} weight="bold" />
              </Pressable>
              <Text style={[styles.topTitle, { color: p.ink }]}>
                {headerTitle}
              </Text>
            </View>

            <View style={styles.cardOuter}>
              <View style={styles.cardFrame}>
                {renderPhotoStage(styles.cardPhotoFill)}

                <View pointerEvents="none" style={styles.scrim}>
                  <Svg width="100%" height="100%">
                    <Defs>
                      <LinearGradient
                        id="previewCardScrim"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                        <Stop offset="0.45" stopColor="#000000" stopOpacity="0.45" />
                        <Stop offset="0.8" stopColor="#000000" stopOpacity="0.88" />
                        <Stop offset="1" stopColor="#000000" stopOpacity="1" />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      x="0"
                      y="0"
                      width="100%"
                      height="100%"
                      fill="url(#previewCardScrim)"
                    />
                  </Svg>
                </View>

                <View style={styles.cardFooter}>
                  <View style={styles.cardIdentity}>
                    {!!activeCaption && (
                      <View style={styles.captionOverlayPill}>
                        <Text
                          numberOfLines={2}
                          style={styles.captionOverlayText}
                        >
                          {activeCaption}
                        </Text>
                      </View>
                    )}
                    <View style={styles.cardNameRow}>
                      <Text style={styles.cardNameLine}>
                        <Text style={styles.cardNameBold}>
                          {profile.displayName || 'Hồ sơ'}
                        </Text>
                        <Text style={styles.cardAgeLight}>
                          {` ${profile.age}`}
                        </Text>
                      </Text>
                      {isVerified && (
                        <SealCheck size={22} weight="fill" color="#3B82F6" />
                      )}
                    </View>
                    <View style={styles.cardSubRow}>
                      <User size={16} weight="fill" color="rgba(255,255,255,0.92)" />
                      <Text style={styles.cardSubText}>{genderLabel}</Text>
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Mở rộng chi tiết hồ sơ"
                    onPress={() => animateExpand(true)}
                    style={({ pressed }) => [
                      styles.arrowUpBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <ArrowUp size={18} color="#FFFFFF" weight="bold" />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        ) : (
          <Animated.View
            style={[
              styles.expandedWrap,
              {
                opacity: detailOpacity,
                transform: [
                  { translateY: detailTranslateY },
                  { scale: detailScale },
                ],
              },
            ]}
          >
            <View style={[styles.expandedHeader, { backgroundColor: surfaceBg }]}>
              <View style={styles.cardNameRow}>
                {initialExpanded && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Đóng hồ sơ"
                    hitSlop={10}
                    onPress={onClose}
                    style={({ pressed }) => [
                      styles.iconBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <ArrowLeft size={22} color={p.ink} weight="bold" />
                  </Pressable>
                )}
                <Text style={styles.expandedNameLine}>
                  <Text style={[styles.expandedNameBold, { color: p.ink }]}>
                    {`${profile.displayName || 'Hồ sơ'},`}
                  </Text>
                  <Text style={[styles.expandedAgeLight, { color: p.ink }]}>
                    {` ${profile.age}`}
                  </Text>
                </Text>
                {isVerified && (
                  <SealCheck size={22} weight="fill" color="#3B82F6" />
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Thu gọn chi tiết hồ sơ"
                onPress={() => animateExpand(false)}
                style={({ pressed }) => [
                  styles.arrowDownBtn,
                  { backgroundColor: collapseCircleBg },
                  pressed && styles.pressed,
                ]}
              >
                <ArrowDown size={18} color={collapseCircleFg} weight="bold" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.detailScroll}
            >
              <View style={styles.detailHero}>
                {renderPhotoStage(styles.detailPhotoSize)}
              </View>

              <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                <View style={styles.eyebrowRow}>
                  <MagnifyingGlass size={16} weight="fill" color={mutedFg} />
                  <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                    Đang tìm kiếm
                  </Text>
                </View>
                <Text style={[styles.goalText, { color: p.ink }]}>
                  {goalLabel}
                </Text>
              </View>

              {Boolean(profile.bio?.trim()) && (
                <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                  <View style={styles.eyebrowRow}>
                    <Quotes size={16} weight="fill" color={mutedFg} />
                    <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                      Giới thiệu bản thân
                    </Text>
                  </View>
                  <Text style={[styles.bioText, { color: p.ink }]}>
                    {profile.bio}
                  </Text>
                </View>
              )}

              <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                <View style={styles.eyebrowRow}>
                  <IdentificationCard size={16} weight="fill" color={mutedFg} />
                  <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                    Thông tin chính
                  </Text>
                </View>
                <View style={styles.infoRows}>
                  {coreRows.map((row, idx) => (
                    <View key={idx} style={styles.infoRow}>
                      {row.icon}
                      <Text style={[styles.infoText, { color: p.ink }]}>
                        {row.text}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {profile.music &&
                ((profile.music.tracks?.length ?? 0) > 0 ||
                  profile.music.artists.length > 0 ||
                  profile.music.genres.length > 0) && (
                  <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                    <View style={styles.eyebrowRow}>
                      <MusicNotes size={16} weight="fill" color={mutedFg} />
                      <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                        Gu âm nhạc
                      </Text>
                    </View>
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
                                  style={[styles.trackArtist, { color: mutedFg }]}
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
                      <View style={styles.chipWrap}>
                        {profile.music.artists.map((artist, idx) => (
                          <Chip key={`a-${idx}`} label={artist} />
                        ))}
                        {profile.music.genres.map((genre, idx) => (
                          <Chip key={`g-${idx}`} label={genre} />
                        ))}
                      </View>
                    )}
                  </View>
                )}

              {profile.interests.filter(Boolean).length > 0 && (
                <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                  <View style={styles.eyebrowRow}>
                    <Sparkle size={16} weight="fill" color={mutedFg} />
                    <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                      Sở thích
                    </Text>
                  </View>
                  <View style={styles.chipWrap}>
                    {profile.interests
                      .filter(Boolean)
                      .map((interest, idx) => (
                        <Chip
                          key={`${interest}-${idx}`}
                          label={interest}
                          selected
                        />
                      ))}
                  </View>
                </View>
              )}

              {lifestyleTags.length > 0 && (
                <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                  <View style={styles.eyebrowRow}>
                    <Wine size={16} weight="fill" color={mutedFg} />
                    <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                      Phong cách sống
                    </Text>
                  </View>
                  <View style={styles.chipWrap}>
                    {lifestyleTags.map(tag => (
                      <Chip key={tag} label={tag} />
                    ))}
                  </View>
                </View>
              )}

              {profile.personality && profile.personality.visible && (
                <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                  <View style={styles.eyebrowRow}>
                    <Brain size={16} weight="fill" color={mutedFg} />
                    <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                      Tính cách MBTI
                    </Text>
                  </View>
                  <Text style={[styles.goalText, { color: p.accent }]}>
                    {profile.personality.type}
                  </Text>
                  <Text style={[styles.bioText, { color: p.ink }]}>
                    {profile.personality.summary}
                  </Text>
                </View>
              )}

              {profile.mood?.label && (
                <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                  <View style={styles.eyebrowRow}>
                    <Smiley size={16} weight="fill" color={mutedFg} />
                    <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                      Tâm trạng hôm nay
                    </Text>
                  </View>
                  <Text style={[styles.bioText, { color: p.ink }]}>
                    {profile.mood.label}
                  </Text>
                </View>
              )}

              {profile.likeGate?.question && (
                <View style={[styles.detailCard, { backgroundColor: cardBg }]}>
                  <View style={styles.eyebrowRow}>
                    <ChatCircleDots size={16} weight="fill" color={mutedFg} />
                    <Text style={[styles.eyebrowText, { color: mutedFg }]}>
                      Câu hỏi trước khi thích
                    </Text>
                  </View>
                  <Text style={[styles.bioText, { color: p.ink }]}>
                    {profile.likeGate.question}
                  </Text>
                </View>
              )}

              {footerExtra ? (
                <View style={styles.footerExtraWrap}>{footerExtra}</View>
              ) : null}
            </ScrollView>
          </Animated.View>
        )}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedWrap: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: fonts.strong,
    fontSize: 18,
  },
  cardOuter: {
    flex: 1,
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 12,
  },
  cardFrame: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000000',
    position: 'relative',
  },
  photoStage: {
    position: 'relative',
    width: '100%',
    backgroundColor: '#000000',
  },
  cardPhotoFill: {
    flex: 1,
  },
  detailPhotoSize: {
    height: 390,
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fallbackInitial: {
    fontFamily: fonts.display,
    fontSize: 64,
  },
  fallbackText: {
    fontFamily: fonts.body,
    fontSize: 14,
  },
  barsRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 4,
    zIndex: 5,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 999,
  },
  barActive: { backgroundColor: '#FFFFFF' },
  barInactive: { backgroundColor: 'rgba(255,255,255,0.35)' },
  tapLayer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    zIndex: 4,
  },
  tapHalf: { flex: 1 },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 220,
    zIndex: 2,
  },
  cardFooter: {
    position: 'absolute',
    left: 18,
    right: 16,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    zIndex: 6,
  },
  cardIdentity: { flex: 1, gap: 4 },
  captionOverlayPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(20, 22, 28, 0.62)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 4,
    maxWidth: '100%',
  },
  captionOverlayText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#FFFFFF',
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  cardNameLine: {
    lineHeight: 36,
  },
  cardNameBold: {
    fontFamily: fonts.strong,
    fontSize: 30,
    color: '#FFFFFF',
  },
  cardAgeLight: {
    fontFamily: fonts.body,
    fontSize: 28,
    color: '#FFFFFF',
  },
  cardSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardSubText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: 'rgba(255,255,255,0.92)',
  },
  arrowUpBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedWrap: { flex: 1 },
  expandedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  expandedNameLine: {
    lineHeight: 32,
  },
  expandedNameBold: {
    fontFamily: fonts.strong,
    fontSize: 26,
  },
  expandedAgeLight: {
    fontFamily: fonts.body,
    fontSize: 26,
  },
  arrowDownBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailScroll: {
    paddingBottom: 28,
    gap: 10,
  },
  detailHero: {
    marginHorizontal: 12,
    borderRadius: 18,
    overflow: 'hidden',
  },
  detailCard: {
    marginHorizontal: 12,
    padding: 16,
    borderRadius: 18,
    gap: 10,
  },
  footerExtraWrap: {
    marginHorizontal: 12,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  eyebrowText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
  },
  goalText: {
    fontFamily: fonts.strong,
    fontSize: 19,
    lineHeight: 25,
  },
  bioText: {
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 22,
  },
  infoRows: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoText: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 20,
  },
  trackList: {
    gap: 10,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trackArtBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackArt: {
    width: '100%',
    height: '100%',
  },
  trackArtFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackMeta: {
    flex: 1,
    gap: 1,
  },
  trackName: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  trackArtist: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pressed: { opacity: 0.72 },
});
