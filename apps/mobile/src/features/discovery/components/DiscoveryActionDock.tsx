import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  ArrowCounterClockwise,
  Heart,
  PaperPlaneTilt,
  Star,
  X,
} from 'phosphor-react-native';
import { useReducedMotion } from '../../../shared/motion/motion';

export const PASTEL_OCEAN_BLUE = '#8FD3F4';
export const PASTEL_OCEAN_INK = '#0D3248';

export type ActionDockSurface = 'photo' | 'light' | 'dark';

interface ActionCircleProps {
  size: number;
  label: string;
  disabled?: boolean;
  baseBg: string;
  pressedBg: string;
  dragOverlayBg?: string;
  dragOverlayOpacity?: Animated.AnimatedInterpolation<number>;
  reducedMotion: boolean;
  onPress: () => void;
  onPressStateChange?: (pressed: boolean) => void;
  active?: boolean;
  activeBg?: string;
  renderIcon: (isActive: boolean) => React.ReactNode;
  renderDragIcon?: () => React.ReactNode;
}

function ActionCircle({
  size,
  label,
  disabled = false,
  baseBg,
  pressedBg,
  dragOverlayBg,
  dragOverlayOpacity,
  reducedMotion,
  onPress,
  onPressStateChange,
  active = false,
  activeBg,
  renderIcon,
  renderDragIcon,
}: ActionCircleProps) {
  const [pressed, setPressed] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => () => {
    scale.stopAnimation();
  }, [scale]);

  const animateScale = (toValue: number) => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue,
      stiffness: 420,
      damping: 24,
      useNativeDriver: true,
    }).start();
  };

  const isHighlighted = active || pressed;
  const backgroundColor = active
    ? activeBg ?? pressedBg
    : pressed
      ? pressedBg
      : baseBg;

  return (
    <Animated.View
      style={[
        styles.circleWrap,
        disabled && styles.circleDisabled,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          transform: [{ scale }],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, selected: active || undefined }}
        disabled={disabled}
        hitSlop={4}
        onPressIn={() => {
          setPressed(true);
          onPressStateChange?.(true);
          animateScale(0.91);
        }}
        onPressOut={() => {
          setPressed(false);
          onPressStateChange?.(false);
          animateScale(1);
        }}
        onPress={onPress}
        style={[
          styles.circleBtn,
          {
            width: size,
            height: size,
            minHeight: size,
            borderRadius: size / 2,
            backgroundColor,
          },
        ]}
      >
        {renderIcon(isHighlighted)}
        {dragOverlayBg && dragOverlayOpacity && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.dragOverlay,
              {
                borderRadius: size / 2,
                backgroundColor: dragOverlayBg,
                opacity: dragOverlayOpacity,
              },
            ]}
          >
            {renderDragIcon?.()}
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function DiscoveryActionDock({
  dragX,
  disabled,
  swipeDisabled,
  likeDisabled,
  canRewind,
  superLikesRemaining,
  superLikeQuota,
  surfaceMode = 'photo',
  onRewind,
  onPass,
  onSuperLike,
  onLike,
  onBoost,
}: {
  dragX?: Animated.Value;
  disabled: boolean;
  swipeDisabled: boolean;
  likeDisabled: boolean;
  canRewind: boolean;
  superLikesRemaining?: number;
  superLikeQuota?: number;
  surfaceMode?: ActionDockSurface;
  onRewind: () => void;
  onPass: () => void;
  onSuperLike: () => void;
  onLike: () => void;
  onBoost: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [superPressed, setSuperPressed] = useState(false);
  const [superFlash, setSuperFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (flashTimer.current) {
        clearTimeout(flashTimer.current);
      }
    },
    [],
  );

  const isLight = surfaceMode === 'light';
  const baseBg = isLight ? '#ECEFF4' : 'rgba(34, 36, 44, 0.92)';
  const subtlePressedBg = isLight ? '#DFE4EC' : '#2F323E';
  const boostPressedBg = isLight ? '#DCE4EC' : '#2E3440';

  const rewindIconColor = isLight
    ? canRewind
      ? '#3F4554'
      : '#6E7482'
    : canRewind
      ? '#D6DAE4'
      : '#A4AAB8';
  const passIconIdle = isLight ? '#181A20' : '#FFFFFF';
  const superStarIdle = isLight ? '#3B82A6' : '#9BC4E2';
  const likeRed = '#EF3340';
  const boostIconColor = isLight ? '#4C6B82' : '#93B4CC';

  const passDragOpacity = dragX
    ? dragX.interpolate({
        inputRange: [-95, -24],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      })
    : undefined;

  const likeDragOpacity = dragX
    ? dragX.interpolate({
        inputRange: [24, 95],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      })
    : undefined;

  const superLikeLabel =
    superLikeQuota && superLikeQuota > 0
      ? `Super Like (${superLikesRemaining ?? 0}/${superLikeQuota})`
      : 'Super Like';

  const isSuperActive = superPressed || superFlash;

  const handleSuperPress = () => {
    if (flashTimer.current) {
      clearTimeout(flashTimer.current);
    }
    setSuperFlash(true);
    flashTimer.current = setTimeout(() => {
      setSuperFlash(false);
      flashTimer.current = null;
    }, 240);
    onSuperLike();
  };

  return (
    <View style={styles.dock}>
      <ActionCircle
        size={46}
        label="Hoàn tác"
        disabled={disabled}
        baseBg={baseBg}
        pressedBg={subtlePressedBg}
        reducedMotion={reducedMotion}
        onPress={onRewind}
        renderIcon={() => (
          <ArrowCounterClockwise
            size={20}
            weight="bold"
            color={rewindIconColor}
          />
        )}
      />

      <ActionCircle
        size={62}
        label="Bỏ qua"
        disabled={swipeDisabled}
        baseBg={baseBg}
        pressedBg="#FFFFFF"
        dragOverlayBg="#FFFFFF"
        dragOverlayOpacity={passDragOpacity}
        reducedMotion={reducedMotion}
        onPress={onPass}
        renderIcon={isActive => (
          <X
            size={27}
            weight="bold"
            color={isActive ? '#141519' : passIconIdle}
          />
        )}
        renderDragIcon={() => <X size={27} weight="bold" color="#141519" />}
      />

      <ActionCircle
        size={50}
        label={superLikeLabel}
        disabled={likeDisabled}
        baseBg={baseBg}
        pressedBg={PASTEL_OCEAN_BLUE}
        active={isSuperActive}
        activeBg={PASTEL_OCEAN_BLUE}
        reducedMotion={reducedMotion}
        onPressStateChange={setSuperPressed}
        onPress={handleSuperPress}
        renderIcon={isActive => (
          <Star
            size={23}
            weight="fill"
            color={isActive ? PASTEL_OCEAN_INK : superStarIdle}
          />
        )}
      />

      <ActionCircle
        size={62}
        label="Thích"
        disabled={likeDisabled}
        baseBg={baseBg}
        pressedBg={likeRed}
        dragOverlayBg={likeRed}
        dragOverlayOpacity={likeDragOpacity}
        reducedMotion={reducedMotion}
        onPress={onLike}
        renderIcon={isActive => (
          <Heart
            size={28}
            weight="fill"
            color={isActive ? '#FFFFFF' : likeRed}
          />
        )}
        renderDragIcon={() => <Heart size={28} weight="fill" color="#FFFFFF" />}
      />

      <ActionCircle
        size={46}
        label="Boost"
        disabled={disabled}
        baseBg={baseBg}
        pressedBg={boostPressedBg}
        reducedMotion={reducedMotion}
        onPress={onBoost}
        renderIcon={() => (
          <PaperPlaneTilt size={20} weight="fill" color={boostIconColor} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 14,
  },
  circleWrap: {
    borderWidth: 0,
    overflow: 'hidden',
  },
  circleDisabled: {
    opacity: 0.45,
  },
  circleBtn: {
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dragOverlay: {
    ...StyleSheet.absoluteFill,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
