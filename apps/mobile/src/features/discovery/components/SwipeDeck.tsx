import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import type { Api, EntitlementSummary, Profile } from '../../../shared/api';
import { CloseIcon, HeartIcon } from '../../../shared/icons';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Field,
  Label,
  Palette,
  Panel,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import { SafetyActions } from '../../safety/Safety';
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
  onEnded: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const dragX = useRef(new Animated.Value(0)).current;
  const [gateAnswer, setGateAnswer] = useState('');

  useEffect(() => {
    dragX.setValue(0);
    setGateAnswer('');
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
            toValue: gesture.dx > 0 ? 420 : -420,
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
    outputRange: ['-7deg', '0deg', '7deg'],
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

  return (
    <View style={styles.profileSection}>
      <View style={styles.stackStage}>
        {nextProfile && (
          <View
            pointerEvents="none"
            style={[
              styles.nextCardBackdrop,
              {
                backgroundColor: p.surface,
                borderColor: p.border,
              },
            ]}
          />
        )}
        <Animated.View
          {...panResponder.panHandlers}
          style={{
            transform: [
              { translateX: dragX },
              { rotate: reducedMotion ? '0deg' : cardRotate },
            ],
          }}
        >
          <View style={styles.deckCardFrame}>
            <ProfileCard
              profile={profile}
              api={api}
              onOpenDetail={
                onOpenProfile ? () => onOpenProfile(profile) : undefined
              }
            />
          {!reducedMotion && (
            <>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.stampBadge,
                  styles.stampLike,
                  { opacity: likeOpacity, borderColor: semantic.success },
                ]}
              >
                <Text style={[styles.stampText, { color: semantic.success }]}>
                  THÍCH
                </Text>
              </Animated.View>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.stampBadge,
                  styles.stampPass,
                  { opacity: passOpacity, borderColor: p.error },
                ]}
              >
                <Text style={[styles.stampText, { color: p.error }]}>
                  BỎ QUA
                </Text>
              </Animated.View>
            </>
          )}
        </View>
      </Animated.View>
      </View>

      {!ownProfileComplete && (
        <Label muted>
          Nút Bỏ qua và Thích đang khóa vì hồ sơ của bạn chưa đủ giới thiệu
          hoặc ảnh.
        </Label>
      )}

      {profile.likeGate && (
        <Panel style={styles.gateBox}>
          <Label>Câu hỏi trước khi thích: {profile.likeGate.question}</Label>
          <Field
            label="Nhập câu trả lời của bạn"
            value={gateAnswer}
            editable={!task.busy}
            onChangeText={setGateAnswer}
          />
        </Panel>
      )}

      <View style={styles.tinderCircleDock}>
        <Button
          iconOnly
          circleSize={44}
          label="Hoàn tác"
          icon={<Text style={[styles.dockGlyph, { color: '#F59E0B' }]}>↺</Text>}
          disabled={task.busy}
          onPress={() => {
            if (onRewind) {
              void onRewind();
            } else if (onOpenPremium) {
              onOpenPremium();
            }
          }}
        />
        <Button
          iconOnly
          circleSize={58}
          label="Bỏ qua"
          icon={<CloseIcon size={24} color={p.error} />}
          disabled={task.busy || !ownProfileComplete}
          onPress={() => onSwipe('pass')}
        />
        <Button
          iconOnly
          circleSize={46}
          label={
            (entitlement?.features?.superLikeDailyQuota ?? 0) > 0
              ? `Super Like (${entitlement?.superLikesRemaining ?? 0}/${entitlement?.features?.superLikeDailyQuota})`
              : 'Super Like'
          }
          icon={<Text style={[styles.dockGlyph, { color: '#3B82F6' }]}>★</Text>}
          disabled={
            task.busy ||
            !ownProfileComplete ||
            (!!profile.likeGate && !gateAnswer.trim())
          }
          onPress={() => {
            if (
              (entitlement?.features?.superLikeDailyQuota ?? 0) <= 0 &&
              onOpenPremium
            ) {
              onOpenPremium();
              return;
            }
            if (onSuperLike) {
              void onSuperLike(
                profile.likeGate ? gateAnswer.trim() : undefined,
              );
            }
          }}
        />
        <Button
          iconOnly
          circleSize={58}
          primary
          label="Thích"
          icon={<HeartIcon size={24} color={p.onPrimary} filled />}
          disabled={
            task.busy ||
            !ownProfileComplete ||
            (!!profile.likeGate && !gateAnswer.trim())
          }
          onPress={() =>
            onSwipe('like', profile.likeGate ? gateAnswer.trim() : undefined)
          }
        />
        <Button
          iconOnly
          circleSize={44}
          label="Boost"
          icon={<Text style={[styles.dockGlyph, { color: '#A855F7' }]}>✦</Text>}
          disabled={task.busy}
          onPress={() => {
            if (onOpenPremium) {
              onOpenPremium();
            }
          }}
        />
      </View>

      <SafetyActions
        key={profile.userId}
        api={api}
        task={task}
        targetId={profile.userId}
        targetName={profile.displayName}
        compact
        onEnded={onEnded}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  profileSection: { gap: 12 },
  stackStage: { position: 'relative', paddingBottom: 10 },
  nextCardBackdrop: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 14,
    bottom: 0,
    borderRadius: 28,
    borderWidth: 1,
    opacity: 0.72,
  },
  deckCardFrame: { position: 'relative' },
  tinderCircleDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  dockGlyph: {
    fontFamily: fonts.strong,
    fontSize: 19,
    lineHeight: 21,
    textAlign: 'center',
    includeFontPadding: false,
  },
  stampBadge: {
    position: 'absolute',
    top: 28,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  stampLike: { left: 20, transform: [{ rotate: '-14deg' }] },
  stampPass: { right: 20, transform: [{ rotate: '14deg' }] },
  stampText: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 1.5 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionCol: { flex: 1 },
  gateBox: { padding: 14, borderRadius: 18, gap: 8 },
});
