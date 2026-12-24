import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ArrowClockwise,
  Heart,
  MagnifyingGlass,
  Star,
} from 'phosphor-react-native';
import type { Api, Profile, SentLikeItem } from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Button, Palette, SkeletonBox, SkeletonImage, useSemanticColors } from '../../../shared/ui';

const HEART_PARTICLES = [
  { id: 0, leftOffset: -120, driftX: -18, size: 18, color: '#FF4B7F', delay: 0, rot: '-12deg', dur: 1450 },
  { id: 1, leftOffset: -86, driftX: 20, size: 32, color: '#FF2E63', delay: 90, rot: '10deg', dur: 1650 },
  { id: 2, leftOffset: -52, driftX: -24, size: 22, color: '#FF85A1', delay: 200, rot: '-8deg', dur: 1380 },
  { id: 3, leftOffset: -24, driftX: 14, size: 38, color: '#FF2E63', delay: 40, rot: '14deg', dur: 1750 },
  { id: 4, leftOffset: 4, driftX: -16, size: 14, color: '#FFB3C6', delay: 280, rot: '-16deg', dur: 1300 },
  { id: 5, leftOffset: 30, driftX: 26, size: 28, color: '#FF6B9D', delay: 140, rot: '9deg', dur: 1580 },
  { id: 6, leftOffset: 62, driftX: -20, size: 20, color: '#FF85A1', delay: 240, rot: '-10deg', dur: 1420 },
  { id: 7, leftOffset: 92, driftX: 18, size: 34, color: '#FF4B7F', delay: 70, rot: '12deg', dur: 1700 },
  { id: 8, leftOffset: 118, driftX: -14, size: 16, color: '#FFB3C6', delay: 320, rot: '-14deg', dur: 1350 },
  { id: 9, leftOffset: -68, driftX: 24, size: 26, color: '#FF6B9D', delay: 380, rot: '8deg', dur: 1550 },
  { id: 10, leftOffset: 12, driftX: -22, size: 30, color: '#FF4B7F', delay: 430, rot: '-11deg', dur: 1600 },
  { id: 11, leftOffset: 76, driftX: 16, size: 24, color: '#FF2E63', delay: 480, rot: '13deg', dur: 1500 },
] as const;

function FloatingHeartsBurst({
  triggerKey,
  active,
}: {
  triggerKey: string;
  active: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const anims = useRef(
    HEART_PARTICLES.map(() => new Animated.Value(0)),
  ).current;

  useEffect(() => {
    anims.forEach(a => {
      a.stopAnimation();
      a.setValue(0);
    });
    if (!active || reducedMotion) {
      return;
    }
    const running = Animated.parallel(
      anims.map((val, idx) =>
        Animated.sequence([
          Animated.delay(HEART_PARTICLES[idx].delay),
          Animated.timing(val, {
            toValue: 1,
            duration: HEART_PARTICLES[idx].dur,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
            isInteraction: false,
          }),
        ]),
      ),
    );
    running.start();
    return () => {
      running.stop();
      anims.forEach(a => a.stopAnimation());
    };
  }, [active, anims, reducedMotion, triggerKey]);

  if (!active || reducedMotion) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.heartsLayer}>
      {HEART_PARTICLES.map((particle, idx) => {
        const val = anims[idx];
        const translateY = val.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -360],
        });
        const translateX = val.interpolate({
          inputRange: [0, 0.35, 0.7, 1],
          outputRange: [
            0,
            particle.driftX,
            -particle.driftX * 0.55,
            particle.driftX * 0.35,
          ],
        });
        const scale = val.interpolate({
          inputRange: [0, 0.18, 0.75, 1],
          outputRange: [0.35, 1.15, 0.96, 0.65],
        });
        const opacity = val.interpolate({
          inputRange: [0, 0.12, 0.72, 1],
          outputRange: [0, 0.98, 0.85, 0],
        });
        return (
          <Animated.View
            key={particle.id}
            style={[
              styles.heartParticle,
              {
                marginLeft: particle.leftOffset,
                opacity,
                transform: [
                  { translateY },
                  { translateX },
                  { rotate: particle.rot },
                  { scale },
                ],
              },
            ]}
          >
            <Heart size={particle.size} weight="fill" color={particle.color} />
          </Animated.View>
        );
      })}
    </View>
  );
}

function SentLikeBadge({
  action,
  primaryColor,
  gradientId,
}: {
  action: 'like' | 'super_like';
  primaryColor: string;
  gradientId: string;
}) {
  if (action === 'super_like') {
    return (
      <View
        accessible
        accessibilityLabel="Super Like"
        style={styles.badgeCircle}
      >
        <Svg width={56} height={56} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FF2E63" />
              <Stop offset="0.52" stopColor="#FF6B9D" />
              <Stop offset="1" stopColor="#FFA3C4" />
            </LinearGradient>
          </Defs>
          <Circle cx="28" cy="28" r="28" fill={`url(#${gradientId})`} />
        </Svg>
        <Star size={28} weight="fill" color="#FFFFFF" />
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel="Đã thích"
      style={[styles.badgeCircle, { backgroundColor: primaryColor }]}
    >
      <Heart size={28} weight="fill" color="#FFFFFF" />
    </View>
  );
}

export function SentLikesDeck({
  api,
  items,
  locked,
  busy,
  onRefresh,
  onGoToPlans,
  onOpenProfile,
}: {
  api: Api;
  items: SentLikeItem[];
  locked: string | null;
  busy: boolean;
  onRefresh: () => void;
  onGoToPlans: () => void;
  onOpenProfile: (profile: Profile) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dragX = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const spinAnim = useRef<Animated.CompositeAnimation | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return items;
    }
    return items.filter(item => {
      const prof = item.targetProfile;
      return (
        prof.displayName.toLowerCase().includes(q) ||
        (prof.bio ?? '').toLowerCase().includes(q) ||
        (prof.interests ?? []).some(x => x.toLowerCase().includes(q))
      );
    });
  }, [items, query]);

  const safeIndex = filtered.length ? activeIndex % filtered.length : 0;
  const current = filtered[safeIndex] ?? null;
  const peekLeft =
    filtered.length > 1 ? filtered[(safeIndex + 1) % filtered.length] : null;
  const peekRight =
    filtered.length > 2 ? filtered[(safeIndex + 2) % filtered.length] : null;

  useEffect(() => {
    setActiveIndex(0);
    dragX.setValue(0);
  }, [query, items.length, dragX]);

  useEffect(
    () => () => {
      spinAnim.current?.stop();
      dragX.stopAnimation();
    },
    [dragX],
  );

  const swipeState = useRef({
    count: 0,
    reducedMotion: false,
    step: (_delta: number) => {},
  });
  const stepIndex = (delta: number) => {
    if (filtered.length <= 1) {
      return;
    }
    setActiveIndex(prev => (prev + delta + filtered.length) % filtered.length);
  };
  swipeState.current = {
    count: filtered.length,
    reducedMotion,
    step: stepIndex,
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        swipeState.current.count > 1 &&
        Math.abs(gesture.dx) > 12 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
      onPanResponderMove: (_event, gesture) => {
        if (!swipeState.current.reducedMotion) {
          dragX.setValue(gesture.dx);
        }
      },
      onPanResponderRelease: (_event, gesture) => {
        if (Math.abs(gesture.dx) > 76 && swipeState.current.count > 1) {
          const delta = gesture.dx < 0 ? 1 : -1;
          if (swipeState.current.reducedMotion) {
            swipeState.current.step(delta);
            return;
          }
          Animated.timing(dragX, {
            toValue: gesture.dx < 0 ? -360 : 360,
            duration: 165,
            useNativeDriver: true,
          }).start(() => {
            dragX.setValue(0);
            swipeState.current.step(delta);
          });
          return;
        }
        Animated.spring(dragX, {
          toValue: 0,
          stiffness: 280,
          damping: 22,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  const triggerRefresh = () => {
    if (!reducedMotion) {
      spinAnim.current?.stop();
      spin.setValue(0);
      spinAnim.current = Animated.timing(spin, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      });
      spinAnim.current.start();
    }
    onRefresh();
  };

  const rotateRefresh = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const cardRotate = dragX.interpolate({
    inputRange: [-220, 0, 220],
    outputRange: ['-9deg', '0deg', '9deg'],
    extrapolate: 'clamp',
  });

  const cardSize = Math.min(windowWidth - 52, 332);
  const pillBg = isDark ? '#1A1C24' : '#F1F3F8';
  const matteCardBg = isDark ? '#14161D' : '#FFFFFF';
  const peekRightBg = isDark ? '#1A1C24' : '#E5E8EF';
  const peekLeftBg = isDark ? '#222530' : '#DCE0EA';
  const squareCardBg = isDark ? '#15171F' : p.surface;
  const fallbackAvatarBg = isDark ? '#1F222C' : p.soft;
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  if (locked) {
    return (
      <View style={styles.root}>
        <View style={[styles.lockedCard, { backgroundColor: matteCardBg }]}>
          <Text style={[styles.lockedTitle, { color: p.ink }]}>
            Yêu cầu gói Gặp Gold
          </Text>
          <Text style={[styles.lockedBody, { color: mutedFg }]}>{locked}</Text>
          <Button
            pill
            primary
            label="Xem gói Gặp Gold"
            onPress={onGoToPlans}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={[styles.topPillBar, { backgroundColor: pillBg }]}>
        <MagnifyingGlass size={18} weight="bold" color={mutedFg} />
        <TextInput
          accessibilityLabel="Tìm người bạn đã thích"
          placeholder="Tìm người bạn đã thích..."
          placeholderTextColor={mutedFg}
          value={query}
          onChangeText={setQuery}
          style={[styles.searchInput, { color: p.ink }]}
          returnKeyType="search"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tải lại lượt thích"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          hitSlop={6}
          onPress={triggerRefresh}
          style={({ pressed }) => [
            styles.refreshBtn,
            { backgroundColor: isDark ? '#252936' : '#E3E7F0' },
            busy && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Animated.View style={{ transform: [{ rotate: rotateRefresh }] }}>
            <ArrowClockwise size={17} weight="bold" color={p.ink} />
          </Animated.View>
        </Pressable>
      </View>

      {!current && !busy ? (
        <EmptyState
          title={
            query.trim()
              ? 'Không tìm thấy hồ sơ khớp'
              : 'Chưa có lượt thích nào'
          }
          detail={
            query.trim()
              ? 'Thử đổi từ khóa tìm kiếm hoặc nhấn biểu tượng tải lại.'
              : 'Khi bạn Thích hoặc Super Like ai đó, thẻ sẽ xuất hiện tại đây.'
          }
        />
      ) : current ? (
        <View style={styles.deckWrap}>
          <View
            style={[
              styles.stackBox,
              { width: cardSize + 36, height: cardSize + 24 },
            ]}
          >
            {peekRight && (
              <View
                pointerEvents="none"
                style={[
                  styles.peekCard,
                  styles.peekRight,
                  {
                    width: cardSize,
                    height: cardSize,
                    backgroundColor: peekRightBg,
                  },
                ]}
              >
                {peekRight.targetProfile.media[0] && (
                  <SkeletonImage
                    source={api.mediaSource(peekRight.targetProfile.media[0].url)}
                    skeletonBorderRadius={24}
                    style={styles.fullImg}
                    resizeMode="cover"
                  />
                )}
              </View>
            )}
            {peekLeft && (
              <View
                pointerEvents="none"
                style={[
                  styles.peekCard,
                  styles.peekLeft,
                  {
                    width: cardSize,
                    height: cardSize,
                    backgroundColor: peekLeftBg,
                  },
                ]}
              >
                {peekLeft.targetProfile.media[0] && (
                  <SkeletonImage
                    source={api.mediaSource(peekLeft.targetProfile.media[0].url)}
                    skeletonBorderRadius={24}
                    style={styles.fullImg}
                    resizeMode="cover"
                  />
                )}
              </View>
            )}

            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.activeSquareWrap,
                {
                  width: cardSize,
                  height: cardSize,
                  transform: [
                    { translateX: dragX },
                    { rotate: reducedMotion ? '0deg' : cardRotate },
                  ],
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xem hồ sơ ${current.targetProfile.displayName}`}
                onPress={() => onOpenProfile(current.targetProfile)}
                style={[
                  styles.squareCard,
                  {
                    width: cardSize,
                    height: cardSize,
                    backgroundColor: squareCardBg,
                  },
                ]}
              >
                {current.targetProfile.media[0] ? (
                  <SkeletonImage
                    source={api.mediaSource(current.targetProfile.media[0].url)}
                    skeletonBorderRadius={26}
                    accessibilityLabel={`Ảnh ${current.targetProfile.displayName}`}
                    style={styles.fullImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.fallbackAvatar,
                      { backgroundColor: fallbackAvatarBg },
                    ]}
                  >
                    <Text style={[styles.fallbackInitial, { color: p.accent }]}>
                      {current.targetProfile.displayName
                        .trim()
                        .slice(0, 1)
                        .toUpperCase() || '?'}
                    </Text>
                  </View>
                )}

                <View pointerEvents="none" style={styles.squareScrim}>
                  <Svg width="100%" height="100%">
                    <Defs>
                      <LinearGradient
                        id={`sentScrim-${current.targetProfile.userId}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <Stop offset="0" stopColor="#0B0C10" stopOpacity="0" />
                        <Stop
                          offset="0.55"
                          stopColor="#0B0C10"
                          stopOpacity="0.45"
                        />
                        <Stop
                          offset="1"
                          stopColor="#0B0C10"
                          stopOpacity="0.92"
                        />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      x="0"
                      y="0"
                      width="100%"
                      height="100%"
                      fill={`url(#sentScrim-${current.targetProfile.userId})`}
                    />
                  </Svg>
                </View>

                <View style={styles.cardBottomLeft}>
                  <Text numberOfLines={1} style={styles.cardName}>
                    {`${current.targetProfile.displayName}, ${current.targetProfile.age}`}
                  </Text>
                  <Text numberOfLines={1} style={styles.cardSub}>
                    {current.targetProfile.bio ||
                      current.targetProfile.interests?.[0] ||
                      'Chưa có giới thiệu'}
                  </Text>
                </View>
              </Pressable>

              <View pointerEvents="none" style={styles.badgeCornerOut}>
                <SentLikeBadge
                  action={current.action}
                  primaryColor={p.primary}
                  gradientId={`superGrad-${current.targetProfile.userId}`}
                />
              </View>

              <FloatingHeartsBurst
                triggerKey={`${safeIndex}-${current.targetProfile.userId}`}
                active={current.action === 'super_like'}
              />
            </Animated.View>
          </View>

          <View style={styles.dotsRow}>
            {filtered.map((item, idx) => {
              const active = idx === safeIndex;
              return (
                <Pressable
                  key={item.targetProfile.userId}
                  accessibilityRole="button"
                  accessibilityLabel={`Xem thẻ ${idx + 1}: ${item.targetProfile.displayName}`}
                  hitSlop={6}
                  onPress={() => setActiveIndex(idx)}
                  style={[
                    styles.dot,
                    active
                      ? [styles.dotActive, { backgroundColor: p.primary }]
                      : [styles.dotInactive, { backgroundColor: mutedFg }],
                  ]}
                />
              );
            })}
          </View>
        </View>
      ) : busy ? (
        <View style={styles.deckWrap}>
          <SkeletonBox
            width={cardSize}
            height={cardSize}
            borderRadius={26}
          />
          <SkeletonBox width={132} height={14} borderRadius={999} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 24,
  },
  topPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 0,
    paddingLeft: 16,
    paddingRight: 6,
    minHeight: 48,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14.5,
    paddingVertical: 10,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedCard: {
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  lockedTitle: {
    fontFamily: fonts.strong,
    fontSize: 17,
  },
  lockedBody: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  deckWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 26,
    paddingTop: 18,
    paddingBottom: 32,
  },
  stackBox: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  peekCard: {
    position: 'absolute',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 0,
  },
  peekLeft: {
    opacity: 0.55,
    transform: [{ rotate: '-6.5deg' }, { translateX: -12 }, { scale: 0.94 }],
  },
  peekRight: {
    opacity: 0.35,
    transform: [{ rotate: '6.5deg' }, { translateX: 12 }, { scale: 0.9 }],
  },
  activeSquareWrap: {
    position: 'relative',
  },
  squareCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 0,
    position: 'relative',
  },
  fullImg: {
    width: '100%',
    height: '100%',
  },
  fallbackAvatar: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackInitial: {
    fontFamily: fonts.display,
    fontSize: 56,
  },
  squareScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '46%',
  },
  badgeCornerOut: {
    position: 'absolute',
    top: -14,
    right: -10,
    zIndex: 10,
  },
  badgeCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  cardBottomLeft: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    gap: 3,
    zIndex: 4,
  },
  cardName: {
    color: '#FFFFFF',
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 29,
  },
  cardSub: {
    color: 'rgba(255,255,255,0.88)',
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
  },
  heartsLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 6,
    alignItems: 'center',
    zIndex: 12,
  },
  heartParticle: {
    position: 'absolute',
    bottom: 0,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 22,
  },
  dotInactive: {
    width: 6,
    opacity: 0.35,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.72,
  },
});
