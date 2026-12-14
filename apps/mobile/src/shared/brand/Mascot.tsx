import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Pressable } from 'react-native';
import { useReducedMotion } from '../motion/motion';
import { styles } from './brandStyles';

export type MascotPose = 'welcome' | 'point' | 'celebrate' | 'listen';
const images = {
  welcome: require('../../../assets/brand/mam-welcome.png'),
  point: require('../../../assets/brand/mam-point.png'),
  celebrate: require('../../../assets/brand/mam-celebrate.png'),
  listen: require('../../../assets/brand/mam-listen.png'),
};

/** Short, interruptible gestures. No looping character or moving backdrop timer. */
export function Mascot({
  size = 150,
  lively = false,
  pose = 'welcome',
  onPress,
}: {
  size?: number;
  lively?: boolean;
  pose?: MascotPose;
  onPress?: () => void;
}) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const [reaction, setReaction] = useState(0);
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    const reset = () => {
      animation?.stop();
      progress.setValue(0);
    };
    if (
      !reduced &&
      (lively || reaction > 0) &&
      AppState.currentState === 'active'
    ) {
      animation = Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: pose === 'listen' ? 260 : 320,
          useNativeDriver: true,
        }),
        Animated.spring(progress, {
          toValue: 0,
          useNativeDriver: true,
          damping: 9,
          stiffness: 115,
        }),
      ]);
      animation.start();
    }
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        reset();
      }
    });
    return () => {
      reset();
      subscription.remove();
    };
  }, [reduced, lively, pose, reaction, progress]);
  const art = (
    <Animated.Image
      accessible={false}
      source={images[pose]}
      resizeMode="contain"
      style={{
        width: size,
        height: size,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, pose === 'celebrate' ? -20 : -7],
            }),
          },
          {
            rotate: progress.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', pose === 'listen' ? '-8deg' : '7deg'],
            }),
          },
        ],
      }}
    />
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Chào Mầm"
      accessibilityHint="Đổi cử chỉ và lời chào của Mầm"
      onPress={() => {
        setReaction(value => value + 1);
        onPress();
      }}
      style={styles.mascotTarget}
    >
      {art}
    </Pressable>
  ) : (
    art
  );
}
