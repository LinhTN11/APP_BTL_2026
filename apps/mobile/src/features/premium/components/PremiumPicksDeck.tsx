import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ArrowClockwise, Heart, Star, X } from 'phosphor-react-native';
import type {
  Api,
  CuratedPick,
  EntitlementSummary,
  Profile,
} from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Palette,
  SkeletonBox,
  useSemanticColors,
} from '../../../shared/ui';
import {
  PASTEL_OCEAN_BLUE,
  PASTEL_OCEAN_INK,
} from '../../discovery/components/DiscoveryActionDock';
import { ProfileCard } from '../../discovery/components/ProfileCard';

function RefreshIconButton({
  label,
  busy,
  onPress,
}: {
  label: string;
  busy: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const spinAnim = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(
    () => () => {
      spinAnim.current?.stop();
    },
    [],
  );

  const trigger = () => {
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
    onPress();
  };

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      hitSlop={6}
      onPress={trigger}
      style={({ pressed }) => [
        styles.refreshCircle,
        { backgroundColor: isDark ? '#1A1C24' : p.soft },
        busy && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <ArrowClockwise size={18} weight="bold" color={p.ink} />
      </Animated.View>
    </Pressable>
  );
}

export function PremiumPicksDeck({
  api,
  picks,
  picksLocked,
  busy,
  entitlement,
  onRefresh,
  onAction,
  onGoToPlans,
  onOpenProfile,
}: {
  api: Api;
  picks: CuratedPick[];
  picksLocked: string | null;
  busy: boolean;
  entitlement: EntitlementSummary | null;
  onRefresh: () => void;
  onAction: (
    targetUserId: string,
    action: 'like' | 'pass' | 'super_like',
  ) => Promise<void>;
  onGoToPlans: () => void;
  onOpenProfile: (profile: Profile) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const dragX = useRef(new Animated.Value(0)).current;
  const [superPressed, setSuperPressed] = useState(false);
  const [superFlash, setSuperFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = picks[0] ?? null;
  const nextPick = picks[1] ?? null;

  useEffect(() => {
    dragX.setValue(0);
  }, [current?.profile.userId, dragX]);

  useEffect(
    () => () => {
      if (flashTimer.current) {
        clearTimeout(flashTimer.current);
      }
      dragX.stopAnimation();
    },
    [dragX],
  );

  const swipeRef = useRef({
    currentId: '',
    enabled: false,
    reducedMotion: false,
    onAction,
  });
  swipeRef.current = {
    currentId: current?.profile.userId ?? '',
    enabled: Boolean(current) && !busy,
    reducedMotion,
    onAction,
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        swipeRef.current.enabled &&
        !swipeRef.current.reducedMotion &&
        Math.abs(gesture.dx) > 14 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onPanResponderMove: (_event, gesture) => {
        dragX.setValue(gesture.dx);
      },
      onPanResponderRelease: (_event, gesture) => {
        if (Math.abs(gesture.dx) > 100 && swipeRef.current.enabled) {
          const action = gesture.dx > 0 ? 'like' : 'pass';
          const targetId = swipeRef.current.currentId;
          Animated.timing(dragX, {
            toValue: gesture.dx > 0 ? 420 : -420,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            dragX.setValue(0);
            void swipeRef.current.onAction(targetId, action);
          });
          return;
        }
        Animated.spring(dragX, {
          toValue: 0,
          stiffness: 260,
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

  const cardRotate = dragX.interpolate({
    inputRange: [-220, 0, 220],
    outputRange: ['-10deg', '0deg', '10deg'],
    extrapolate: 'clamp',
  });
  const likeOpacity = dragX.interpolate({
    inputRange: [24, 110],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const passOpacity = dragX.interpolate({
    inputRange: [-110, -24],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const nextScale = dragX.interpolate({
    inputRange: [-140, 0, 140],
    outputRange: [1, 0.95, 1],
    extrapolate: 'clamp',
  });
  const nextOpacity = dragX.interpolate({
    inputRange: [-140, 0, 140],
    outputRange: [1, 0.65, 1],
    extrapolate: 'clamp',
  });

  const mutedFg = isDark ? '#A5AAB8' : p.muted;
  const matteCardBg = isDark ? '#14161D' : '#FFFFFF';
  const reasonPillBg = isDark ? '#1F222C' : p.soft;
  const isSuperActive = superPressed || superFlash;
  const actionCircleBg = isDark
    ? 'rgba(34, 36, 44, 0.92)'
    : 'rgba(24, 26, 32, 0.78)';

  const triggerSuperLike = () => {
    if (!current) {
      return;
    }
    if (flashTimer.current) {
      clearTimeout(flashTimer.current);
    }
    setSuperFlash(true);
    flashTimer.current = setTimeout(() => {
      setSuperFlash(false);
      flashTimer.current = null;
    }, 240);
    void onAction(current.profile.userId, 'super_like');
  };

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: p.ink }]}>Lựa chọn gợi ý</Text>
          <Text style={[styles.subtitle, { color: mutedFg }]}>
            Xếp hạng theo sở thích chung, mục đích &amp; lối sống
          </Text>
        </View>
        <RefreshIconButton
          label="Tải lại gợi ý"
          busy={busy}
          onPress={onRefresh}
        />
      </View>

      {picksLocked ? (
        <View style={[styles.lockedCard, { backgroundColor: matteCardBg }]}>
          <Text style={[styles.lockedTitle, { color: p.ink }]}>
            Yêu cầu gói Gặp Gold
          </Text>
          <Text style={[styles.lockedBody, { color: mutedFg }]}>
            {picksLocked}
          </Text>
          <Button
            pill
            primary
            label="Xem gói Gặp Gold"
            onPress={onGoToPlans}
          />
        </View>
      ) : !current && !busy ? (
        <EmptyState
          title="Chưa có gợi ý mới"
          detail="Hiện chưa có hồ sơ công khai mới phù hợp để gợi ý."
        />
      ) : current ? (
        <View style={styles.deckArea}>
          <View style={styles.reasonBar}>
            <View
              style={[styles.scorePill, { backgroundColor: p.primary }]}
            >
              <Text style={styles.scorePillText}>
                {`Điểm phù hợp: ${current.score}`}
              </Text>
            </View>
            {current.reasons.map(reason => (
              <View
                key={reason}
                style={[styles.reasonPill, { backgroundColor: reasonPillBg }]}
              >
                <Text style={[styles.reasonPillText, { color: p.ink }]}>
                  {reason}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.stackStage}>
            {nextPick && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.nextCardLayer,
                  reducedMotion
                    ? styles.nextCardStatic
                    : {
                        opacity: nextOpacity,
                        transform: [{ scale: nextScale }],
                      },
                ]}
              >
                <ProfileCard
                  profile={nextPick.profile}
                  api={api}
                  immersive
                  interactive={false}
                />
              </Animated.View>
            )}

            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.activeCardLayer,
                {
                  transform: [
                    { translateX: dragX },
                    { rotate: reducedMotion ? '0deg' : cardRotate },
                  ],
                },
              ]}
            >
              <View style={styles.cardFrame}>
                <ProfileCard
                  profile={current.profile}
                  api={api}
                  immersive
                  onOpenDetail={() => onOpenProfile(current.profile)}
                  footerOverlay={
                    <View style={styles.actionRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Bỏ qua"
                        disabled={busy}
                        onPress={() => {
                          void onAction(current.profile.userId, 'pass');
                        }}
                        style={({ pressed }) => [
                          styles.actionCircleLg,
                          {
                            backgroundColor: pressed
                              ? '#FFFFFF'
                              : actionCircleBg,
                          },
                          busy && styles.disabled,
                        ]}
                      >
                        {({ pressed }) => (
                          <X
                            size={26}
                            weight="bold"
                            color={pressed ? '#141519' : '#FFFFFF'}
                          />
                        )}
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          entitlement?.features?.superLikeDailyQuota
                            ? `Super Like (${entitlement.superLikesRemaining}/${entitlement.features.superLikeDailyQuota})`
                            : 'Super Like'
                        }
                        disabled={busy}
                        onPressIn={() => setSuperPressed(true)}
                        onPressOut={() => setSuperPressed(false)}
                        onPress={triggerSuperLike}
                        style={[
                          styles.actionCircleMd,
                          {
                            backgroundColor: isSuperActive
                              ? PASTEL_OCEAN_BLUE
                              : actionCircleBg,
                          },
                          busy && styles.disabled,
                        ]}
                      >
                        <Star
                          size={22}
                          weight="fill"
                          color={isSuperActive ? PASTEL_OCEAN_INK : '#9BC4E2'}
                        />
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Thích"
                        disabled={busy}
                        onPress={() => {
                          void onAction(current.profile.userId, 'like');
                        }}
                        style={({ pressed }) => [
                          styles.actionCircleLg,
                          {
                            backgroundColor: pressed
                              ? '#EF3340'
                              : actionCircleBg,
                          },
                          busy && styles.disabled,
                        ]}
                      >
                        {({ pressed }) => (
                          <Heart
                            size={26}
                            weight="fill"
                            color={pressed ? '#FFFFFF' : '#EF3340'}
                          />
                        )}
                      </Pressable>
                    </View>
                  }
                />

                {!reducedMotion && (
                  <>
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.dragOverlayIcon,
                        styles.dragLike,
                        { opacity: likeOpacity },
                      ]}
                    >
                      <Heart size={76} weight="fill" color="#EF3340" />
                    </Animated.View>
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.dragOverlayIcon,
                        styles.dragPass,
                        { opacity: passOpacity },
                      ]}
                    >
                      <X size={80} weight="bold" color="#FFFFFF" />
                    </Animated.View>
                  </>
                )}
              </View>
            </Animated.View>
          </View>
        </View>
      ) : busy ? (
        <View style={styles.skeletonWrap}>
          <View style={styles.skeletonChips}>
            <SkeletonBox width={126} height={28} borderRadius={999} />
            <SkeletonBox width={96} height={28} borderRadius={999} />
          </View>
          <SkeletonBox
            width="100%"
            height="100%"
            borderRadius={26}
            style={styles.skeletonCardFlex}
          />
          <View style={styles.skeletonActions}>
            <SkeletonBox width={56} height={56} borderRadius={28} />
            <SkeletonBox width={52} height={52} borderRadius={26} />
            <SkeletonBox width={56} height={56} borderRadius={28} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 16,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 21,
    lineHeight: 26,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
  },
  refreshCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
  deckArea: {
    flex: 1,
    gap: 8,
  },
  reasonBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 2,
  },
  scorePill: {
    borderRadius: 999,
    borderWidth: 0,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  scorePillText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 12,
    includeFontPadding: false,
  },
  reasonPill: {
    borderRadius: 999,
    borderWidth: 0,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  reasonPillText: {
    fontFamily: fonts.body,
    fontSize: 12,
    includeFontPadding: false,
  },
  stackStage: {
    flex: 1,
    minHeight: 420,
    position: 'relative',
  },
  nextCardLayer: {
    ...StyleSheet.absoluteFill,
  },
  nextCardStatic: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  activeCardLayer: {
    flex: 1,
  },
  cardFrame: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingTop: 10,
    paddingBottom: 14,
  },
  actionCircleLg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCircleMd: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragOverlayIcon: {
    position: 'absolute',
    top: 26,
    zIndex: 9,
  },
  dragLike: {
    left: 22,
  },
  dragPass: {
    right: 22,
  },
  disabled: {
    opacity: 0.45,
  },
  skeletonWrap: {
    flex: 1,
    gap: 12,
    paddingTop: 4,
  },
  skeletonChips: {
    flexDirection: 'row',
    gap: 8,
  },
  skeletonCardFlex: {
    flex: 1,
  },
  skeletonActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    paddingTop: 4,
  },
  pressed: {
    opacity: 0.72,
  },
});
