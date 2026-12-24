import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DotsThreeVertical, Heart, X } from 'phosphor-react-native';
import type { Api, EntitlementSummary, Profile } from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Field,
  Label,
  Palette,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import { SafetyActions } from '../../safety/Safety';
import { DiscoveryActionDock } from './DiscoveryActionDock';
import { ProfileCard } from './ProfileCard';

export function SwipeDeck({
  api,
  profile,
  nextProfile,
  task,
  ownProfileComplete,
  entitlement,
  onSwipe,
  onSuperLike,
  onRewind,
  onOpenPremium,
  onOpenProfile,
  onEnded,
}: {
  api: Api;
  profile: Profile;
  nextProfile?: Profile;
  task: Task;
  ownProfileComplete: boolean;
  entitlement?: EntitlementSummary | null;
  onSwipe: (action: 'like' | 'pass', gateAnswer?: string) => Promise<void>;
  onSuperLike?: (gateAnswer?: string) => Promise<void>;
  onRewind?: () => Promise<void>;
  onOpenPremium?: () => void;
  onOpenProfile?: (profile: Profile) => void;
  onEnded: (targetId?: string) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const dragX = useRef(new Animated.Value(0)).current;
  const [gateAnswer, setGateAnswer] = useState('');
  const [safetyOpen, setSafetyOpen] = useState(false);

  const cardTargetId = profile.userId;

  useEffect(() => {
    dragX.setValue(0);
    setGateAnswer('');
    setSafetyOpen(false);
  }, [profile.userId, dragX]);

  const swipeRef = useRef({
    swipe: onSwipe,
    enabled: false,
    reducedMotion,
    hasLikeGate: false,
    gateAnswer: '',
  });
  swipeRef.current = {
    swipe: onSwipe,
    enabled: !!profile && ownProfileComplete && !task.busy,
    reducedMotion,
    hasLikeGate: !!profile.likeGate,
    gateAnswer: gateAnswer.trim(),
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
        if (Math.abs(gesture.dx) > 110 && swipeRef.current.enabled) {
          const action = gesture.dx > 0 ? 'like' : 'pass';
          if (
            action === 'like' &&
            swipeRef.current.hasLikeGate &&
            !swipeRef.current.gateAnswer
          ) {
            Animated.spring(dragX, {
              toValue: 0,
              stiffness: 260,
              damping: 22,
              useNativeDriver: true,
            }).start();
            return;
          }
          const answer =
            action === 'like' && swipeRef.current.hasLikeGate
              ? swipeRef.current.gateAnswer
              : undefined;
          Animated.timing(dragX, {
            toValue: gesture.dx > 0 ? 440 : -440,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            dragX.setValue(0);
            void swipeRef.current.swipe(action, answer);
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
  const passVignetteOpacity = dragX.interpolate({
    inputRange: [-140, -24],
    outputRange: [0.35, 0],
    extrapolate: 'clamp',
  });
  const nextCardScale = dragX.interpolate({
    inputRange: [-140, 0, 140],
    outputRange: [1, 0.95, 1],
    extrapolate: 'clamp',
  });
  const nextCardOpacity = dragX.interpolate({
    inputRange: [-140, 0, 140],
    outputRange: [1, 0.65, 1],
    extrapolate: 'clamp',
  });

  const hasPhoto = profile.media.some(item => item.kind === 'image');
  const dockSurface = hasPhoto ? 'photo' : isDark ? 'dark' : 'light';

  const footerOverlay = (
    <View style={styles.footerWrap}>
      {profile.likeGate && (
        <View style={styles.gateBox}>
          <Text style={styles.gateQuestion}>
            Câu hỏi trước khi thích: {profile.likeGate.question}
          </Text>
          <Field
            label="Nhập câu trả lời của bạn"
            value={gateAnswer}
            editable={!task.busy}
            compact
            pill
            borderless
            backgroundColor="rgba(255,255,255,0.12)"
            onChangeText={setGateAnswer}
          />
        </View>
      )}
      {!ownProfileComplete && (
        <View style={styles.incompleteNoteWrap}>
          <Label muted>
            Nút Bỏ qua và Thích đang khóa vì hồ sơ của bạn chưa đủ giới thiệu
            hoặc ảnh.
          </Label>
        </View>
      )}
      <DiscoveryActionDock
        dragX={reducedMotion ? undefined : dragX}
        disabled={task.busy}
        swipeDisabled={task.busy || !ownProfileComplete}
        likeDisabled={
          task.busy ||
          !ownProfileComplete ||
          (!!profile.likeGate && !gateAnswer.trim())
        }
        canRewind={!!onRewind}
        superLikesRemaining={entitlement?.superLikesRemaining}
        superLikeQuota={entitlement?.features?.superLikeDailyQuota}
        surfaceMode={dockSurface}
        onRewind={() => {
          if (onRewind) {
            void onRewind();
          } else if (onOpenPremium) {
            onOpenPremium();
          }
        }}
        onPass={() => onSwipe('pass')}
        onSuperLike={() => {
          if (
            (entitlement?.features?.superLikeDailyQuota ?? 0) <= 0 &&
            onOpenPremium
          ) {
            onOpenPremium();
            return;
          }
          if (onSuperLike) {
            void onSuperLike(profile.likeGate ? gateAnswer.trim() : undefined);
          }
        }}
        onLike={() =>
          onSwipe('like', profile.likeGate ? gateAnswer.trim() : undefined)
        }
        onBoost={() => {
          if (onOpenPremium) {
            onOpenPremium();
          }
        }}
      />
    </View>
  );

  const safetyTrigger = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Tùy chọn an toàn"
      hitSlop={6}
      onPress={() => setSafetyOpen(true)}
      style={({ pressed }) => [
        styles.safetyBtn,
        pressed && styles.safetyBtnPressed,
      ]}
    >
      <DotsThreeVertical size={20} weight="bold" color="#FFFFFF" />
    </Pressable>
  );

  return (
    <View style={styles.deckRoot}>
      <View style={styles.stackStage}>
        {nextProfile && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.nextCardLayer,
              reducedMotion
                ? styles.nextCardStatic
                : {
                    opacity: nextCardOpacity,
                    transform: [{ scale: nextCardScale }],
                  },
            ]}
          >
            <ProfileCard
              profile={nextProfile}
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
          <View style={styles.deckCardFrame}>
            <ProfileCard
              profile={profile}
              api={api}
              immersive
              topRightAction={safetyTrigger}
              footerOverlay={footerOverlay}
              onOpenDetail={
                onOpenProfile ? () => onOpenProfile(profile) : undefined
              }
            />

            {!reducedMotion && (
              <>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.passVignette,
                    { opacity: passVignetteOpacity },
                  ]}
                />
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.overlayIcon,
                    styles.overlayLike,
                    { opacity: likeOpacity },
                  ]}
                >
                  <Heart size={84} weight="fill" color="#EF3340" />
                </Animated.View>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.overlayIcon,
                    styles.overlayPass,
                    { opacity: passOpacity },
                  ]}
                >
                  <X size={88} weight="bold" color="#FFFFFF" />
                </Animated.View>
              </>
            )}
          </View>
        </Animated.View>
      </View>

      <BottomSheet
        visible={safetyOpen}
        useModal
        expandable={false}
        initialHeightRatio={0.48}
        title="An toàn & báo cáo"
        onClose={() => setSafetyOpen(false)}
      >
        <View style={[styles.safetySheetBody, { backgroundColor: p.bg }]}>
          <SafetyActions
            key={cardTargetId}
            api={api}
            task={task}
            targetId={cardTargetId}
            targetName={profile.displayName}
            onEnded={() => {
              setSafetyOpen(false);
              onEnded(cardTargetId);
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  deckRoot: {
    flex: 1,
    marginHorizontal: 6,
    marginBottom: 86,
  },
  stackStage: {
    flex: 1,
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
  deckCardFrame: {
    flex: 1,
    position: 'relative',
    borderRadius: 24,
    overflow: 'hidden',
  },
  footerWrap: {
    gap: 6,
  },
  gateBox: {
    marginHorizontal: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 20, 26, 0.88)',
    gap: 6,
  },
  gateQuestion: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  incompleteNoteWrap: {
    paddingHorizontal: 18,
  },
  safetyBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 20, 26, 0.52)',
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyBtnPressed: {
    opacity: 0.72,
  },
  passVignette: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
    borderRadius: 24,
    zIndex: 8,
  },
  overlayIcon: {
    position: 'absolute',
    top: 28,
    zIndex: 9,
  },
  overlayLike: {
    left: 24,
  },
  overlayPass: {
    right: 24,
  },
  safetySheetBody: {
    paddingBottom: 16,
  },
});
