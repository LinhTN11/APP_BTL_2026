import React, { useEffect, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import type { Api, Profile } from '../../../shared/api';
import { CloseIcon, HeartIcon } from '../../../shared/icons';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Button, Label, Palette, useSemanticColors, type Task } from '../../../shared/ui';
import { SafetyActions } from '../../safety/Safety';
import { ProfileCard } from './ProfileCard';

export function SwipeDeck({
  api,
  profile,
  task,
  ownProfileComplete,
  onSwipe,
  onEnded,
}: {
  api: Api;
  profile: Profile;
  task: Task;
  ownProfileComplete: boolean;
  onSwipe: (action: 'like' | 'pass') => Promise<void>;
  onEnded: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const dragX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    dragX.setValue(0);
  }, [profile.userId, dragX]);

  const swipeRef = useRef({
    swipe: onSwipe,
    enabled: false,
    reducedMotion,
  });
  swipeRef.current = {
    swipe: onSwipe,
    enabled: !!profile && ownProfileComplete && !task.busy,
    reducedMotion,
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
          Animated.timing(dragX, {
            toValue: gesture.dx > 0 ? 420 : -420,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            dragX.setValue(0);
            void swipeRef.current.swipe(action);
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
          <ProfileCard profile={profile} api={api} />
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

      {!ownProfileComplete && (
        <Label muted>
          Nút Bỏ qua và Thích đang khóa vì hồ sơ của bạn chưa đủ giới thiệu
          hoặc ảnh.
        </Label>
      )}

      <View style={styles.actionRow}>
        <View style={styles.actionCol}>
          <Button
            label="Bỏ qua"
            pill
            secondary
            icon={<CloseIcon size={17} color={p.accent} />}
            disabled={task.busy || !ownProfileComplete}
            onPress={() => onSwipe('pass')}
          />
        </View>
        <View style={styles.actionCol}>
          <Button
            label="Thích"
            pill
            primary
            icon={<HeartIcon size={18} color={p.onPrimary} filled />}
            disabled={task.busy || !ownProfileComplete}
            onPress={() => onSwipe('like')}
          />
        </View>
      </View>

      <SafetyActions
        key={profile.userId}
        api={api}
        task={task}
        targetId={profile.userId}
        targetName={profile.displayName}
        onEnded={onEnded}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  profileSection: { gap: 14 },
  deckCardFrame: { position: 'relative' },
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
});
