import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from '../motion/motion';
import { fonts } from '../theme/typography';

export type JellyPillTab = {
  key: string;
  label?: string;
  accessibilityLabel?: string;
  renderItem?: (state: {
    active: boolean;
    highlighted: boolean;
  }) => React.ReactNode;
};

export interface JellyScrubInput {
  touchX: number;
  startX: number;
  prevX: number;
  vx: number;
  slotWidth: number;
  tabCount: number;
  pillWidth?: number;
  prevHoveredIndex?: number;
}

export interface JellyScrubFrame {
  hoveredIndex: number;
  translateX: number;
  scaleX: number;
  scaleY: number;
  resistanceFactor: number;
  glowOpacity: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function computeJellyScrubFrame({
  touchX,
  startX,
  prevX,
  vx,
  slotWidth,
  tabCount,
  pillWidth,
  prevHoveredIndex,
}: JellyScrubInput): JellyScrubFrame {
  const count = Math.max(1, tabCount);
  const slot = Math.max(1, slotWidth);
  const trackWidth = count * slot;
  const actualPillWidth = pillWidth && pillWidth < slot ? pillWidth : slot;

  const rawIndex = clamp(Math.floor(touchX / slot), 0, count - 1);
  const deadband = Math.min(slot * 0.07, 6);
  let hoveredIndex = rawIndex;
  if (
    typeof prevHoveredIndex === 'number' &&
    prevHoveredIndex >= 0 &&
    prevHoveredIndex < count
  ) {
    if (rawIndex > prevHoveredIndex) {
      const boundary = (prevHoveredIndex + 1) * slot;
      if (touchX < boundary + deadband) {
        hoveredIndex = prevHoveredIndex;
      }
    } else if (rawIndex < prevHoveredIndex) {
      const boundary = prevHoveredIndex * slot;
      if (touchX > boundary - deadband) {
        hoveredIndex = prevHoveredIndex;
      }
    }
  }

  const startIndex = clamp(Math.floor(startX / slot), 0, count - 1);
  const startRestLeft = startIndex * slot + (slot - actualPillWidth) / 2;
  const startSlotCenter = startIndex * slot + slot / 2;
  const fingerOffsetRatio = clamp(
    (touchX - startSlotCenter) / (slot / 2),
    -1,
    1,
  );
  const pressTranslateX =
    startRestLeft + fingerOffsetRatio * Math.min(slot * 0.16, 14);

  const absTravel = Math.abs(touchX - startX);
  const stepDx = touchX - prevX;
  const speed = Math.abs(vx);

  const travelRatio = clamp(absTravel / Math.min(slot * 0.24, 20), 0, 1);
  const travelSmooth = travelRatio * travelRatio * (3 - 2 * travelRatio);
  const speedRatio = clamp(speed / 0.22, 0, 1);
  const pressBlend = (1 - travelSmooth) * (1 - speedRatio * speedRatio);

  let clampedCenter = touchX;
  let overdrag = 0;
  if (touchX < slot / 2) {
    overdrag = slot / 2 - touchX;
    clampedCenter = slot / 2 - Math.min(slot * 0.3, overdrag * 0.28);
  } else if (touchX > trackWidth - slot / 2) {
    overdrag = touchX - (trackWidth - slot / 2);
    clampedCenter =
      trackWidth - slot / 2 + Math.min(slot * 0.3, overdrag * 0.28);
  }

  const followLeft = clampedCenter - actualPillWidth / 2;
  const slotAngle = ((clampedCenter - slot / 2) / slot) * Math.PI * 2;
  const magneticPull = -Math.sin(slotAngle) * Math.min(slot * 0.03, 3);
  const scrubLeft = followLeft + magneticPull;
  const translateX = pressTranslateX * pressBlend + scrubLeft * (1 - pressBlend);

  const edgeResistance = clamp(overdrag / (slot * 0.28), 0, 1);
  const reverseAmount =
    stepDx * vx < 0 ? clamp((-stepDx * vx) / 0.35, 0, 1) : 0;
  const centerCapture = 0.5 * (1 + Math.cos(slotAngle));
  const glideAmount =
    clamp(speed / 0.12, 0, 1) * clamp((0.85 - speed) / 0.4, 0, 1);
  const inertiaResistance = clamp(
    Math.max(
      edgeResistance,
      reverseAmount * 0.85,
      centerCapture * 0.72 + glideAmount * 0.25,
    ),
    0,
    1,
  );

  const squeeze = 0.2 + inertiaResistance * 0.8;
  const bunchScaleX = 1 - 0.15 * squeeze;
  const bunchScaleY = 1 + 0.17 * squeeze;

  const stretchT = clamp((speed - 0.5) / 0.45, 0, 1);
  const stretchBlend =
    stretchT *
    stretchT *
    (3 - 2 * stretchT) *
    (1 - edgeResistance) *
    (1 - reverseAmount);
  const stretchAmount = clamp((speed - 0.65) / 1.4, 0, 1);
  const stretchScaleX = 1.06 + stretchAmount * 0.08;
  const stretchScaleY = 0.95 - stretchAmount * 0.05;

  const moveScaleX =
    bunchScaleX * (1 - stretchBlend) + stretchScaleX * stretchBlend;
  const moveScaleY =
    bunchScaleY * (1 - stretchBlend) + stretchScaleY * stretchBlend;

  const scaleX = Number(
    (1.1 * pressBlend + moveScaleX * (1 - pressBlend)).toFixed(3),
  );
  const scaleY = Number(
    (1.14 * pressBlend + moveScaleY * (1 - pressBlend)).toFixed(3),
  );
  const resistanceFactor = Number(
    ((1 - pressBlend) * (1 - stretchBlend) * inertiaResistance).toFixed(3),
  );
  const glowOpacity = Number((1 - stretchBlend * 0.08).toFixed(3));

  return {
    hoveredIndex,
    translateX,
    scaleX,
    scaleY,
    resistanceFactor,
    glowOpacity,
  };
}

export function JellyPillBar({
  tabs,
  activeKey,
  onSelect,
  trackColor,
  pillColor,
  activeLabelColor = '#FFFFFF',
  mutedLabelColor = '#8E94A3',
  pillHeight,
  pillRadius = 999,
  allowReselect = false,
  style,
}: {
  tabs: JellyPillTab[];
  activeKey: string;
  onSelect: (key: string) => void;
  trackColor: string;
  pillColor: string;
  activeLabelColor?: string;
  mutedLabelColor?: string;
  pillHeight?: number;
  pillRadius?: number;
  allowReselect?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const [trackLayout, setTrackLayout] = useState({ width: 0, height: 0 });
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const count = Math.max(1, tabs.length);
  const activeIndex = Math.max(
    0,
    tabs.findIndex(tab => tab.key === activeKey),
  );
  const slotWidth = trackLayout.width > 0 ? trackLayout.width / count : 0;
  const resolvedPillHeight = pillHeight ?? trackLayout.height;
  const pillTop =
    trackLayout.height > resolvedPillHeight && resolvedPillHeight > 0
      ? (trackLayout.height - resolvedPillHeight) / 2
      : 0;

  const restLeftForIndex = useCallback(
    (index: number) => {
      if (slotWidth <= 0) {
        return 0;
      }
      return clamp(index, 0, count - 1) * slotWidth;
    },
    [count, slotWidth],
  );

  const animX = useRef(new Animated.Value(0)).current;
  const animScaleX = useRef(new Animated.Value(1)).current;
  const animScaleY = useRef(new Animated.Value(1)).current;
  const animGlow = useRef(new Animated.Value(0)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const didMeasureRef = useRef(false);
  const scrubbingRef = useRef(false);

  const scrubSessionRef = useRef({
    grantX: 0,
    smoothedX: 0,
    prevX: 0,
    smoothedVx: 0,
    smoothedScaleX: 1,
    smoothedScaleY: 1,
    hoveredIndex: activeIndex,
  });

  const latestRef = useRef({
    tabs,
    activeIndex,
    slotWidth,
    count,
    reduceMotion,
    onSelect,
    allowReselect,
    restLeftForIndex,
  });
  latestRef.current = {
    tabs,
    activeIndex,
    slotWidth,
    count,
    reduceMotion,
    onSelect,
    allowReselect,
    restLeftForIndex,
  };

  const stopAnimations = useCallback(() => {
    activeAnimRef.current?.stop();
    activeAnimRef.current = null;
  }, []);

  const runSettleJelly = useCallback(
    (targetIndex: number, fromScrub: boolean) => {
      const { reduceMotion: reduced, restLeftForIndex: getLeft } =
        latestRef.current;
      const targetX = getLeft(targetIndex);
      stopAnimations();
      if (reduced) {
        animX.setValue(targetX);
        animScaleX.setValue(1);
        animScaleY.setValue(1);
        animGlow.setValue(0);
        return;
      }

      const bunchX = fromScrub ? 0.85 : 0.87;
      const bunchY = fromScrub ? 1.16 : 1.13;

      const anim = Animated.sequence([
        Animated.parallel([
          Animated.timing(animX, {
            toValue: targetX,
            duration: 115,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleX, {
            toValue: bunchX,
            duration: 85,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleY, {
            toValue: bunchY,
            duration: 85,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(animScaleX, {
            toValue: 1.07,
            duration: 100,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleY, {
            toValue: 0.93,
            duration: 100,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(animGlow, {
            toValue: 0.25,
            duration: 100,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(animScaleX, {
            toValue: 0.98,
            duration: 75,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleY, {
            toValue: 1.02,
            duration: 75,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(animScaleX, {
            toValue: 1,
            duration: 70,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleY, {
            toValue: 1,
            duration: 70,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(animGlow, {
            toValue: 0,
            duration: 80,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]);
      activeAnimRef.current = anim;
      anim.start(() => {
        if (activeAnimRef.current === anim) {
          activeAnimRef.current = null;
        }
      });
    },
    [animGlow, animScaleX, animScaleY, animX, stopAnimations],
  );

  useEffect(() => {
    if (slotWidth <= 0 || scrubbingRef.current) {
      return;
    }
    const targetX = restLeftForIndex(activeIndex);
    if (!didMeasureRef.current) {
      didMeasureRef.current = true;
      animX.setValue(targetX);
      animScaleX.setValue(1);
      animScaleY.setValue(1);
      animGlow.setValue(0);
      return;
    }
    runSettleJelly(activeIndex, false);
  }, [
    activeIndex,
    animGlow,
    animScaleX,
    animScaleY,
    animX,
    restLeftForIndex,
    runSettleJelly,
    slotWidth,
  ]);

  useEffect(() => () => stopAnimations(), [stopAnimations]);

  const applyFrameAtTouch = useCallback(
    (
      event: GestureResponderEvent,
      dx: number | null,
      vx: number,
      isGrant: boolean,
    ) => {
      const state = latestRef.current;
      if (state.slotWidth <= 0 || state.tabs.length === 0) {
        return;
      }

      const session = scrubSessionRef.current;
      const trackWidth = state.slotWidth * state.count;
      let touchX: number;
      let filteredVx: number;

      if (isGrant) {
        const grantX = clamp(event.nativeEvent.locationX, 0, trackWidth);
        session.grantX = grantX;
        session.smoothedX = grantX;
        session.prevX = grantX;
        session.smoothedVx = 0;
        session.hoveredIndex = clamp(
          Math.floor(grantX / state.slotWidth),
          0,
          state.count - 1,
        );
        touchX = grantX;
        filteredVx = 0;
      } else {
        const rawTouchX =
          typeof dx === 'number'
            ? session.grantX + dx
            : event.nativeEvent.locationX;
        const rawDelta = Math.abs(rawTouchX - session.smoothedX);
        const posAlpha = clamp(0.52 + rawDelta * 0.06, 0.52, 0.92);
        const nextSmoothedX =
          session.smoothedX + (rawTouchX - session.smoothedX) * posAlpha;
        const nextSmoothedVx = session.smoothedVx * 0.6 + vx * 0.4;
        touchX = nextSmoothedX;
        filteredVx = nextSmoothedVx;
        session.smoothedX = nextSmoothedX;
        session.smoothedVx = nextSmoothedVx;
      }

      const frame = computeJellyScrubFrame({
        touchX,
        startX: session.grantX,
        prevX: session.prevX,
        vx: filteredVx,
        slotWidth: state.slotWidth,
        tabCount: state.count,
        pillWidth: state.slotWidth,
        prevHoveredIndex: isGrant ? undefined : session.hoveredIndex,
      });

      session.prevX = touchX;
      session.hoveredIndex = frame.hoveredIndex;
      const nextKey = state.tabs[frame.hoveredIndex]?.key ?? null;
      setHoveredKey(current => (current === nextKey ? current : nextKey));

      stopAnimations();
      if (state.reduceMotion) {
        animX.setValue(frame.translateX);
        animScaleX.setValue(1);
        animScaleY.setValue(1);
        animGlow.setValue(0);
        return;
      }

      if (isGrant) {
        session.smoothedScaleX = frame.scaleX;
        session.smoothedScaleY = frame.scaleY;
        const grantAnim = Animated.parallel([
          Animated.timing(animX, {
            toValue: frame.translateX,
            duration: 80,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleX, {
            toValue: frame.scaleX,
            duration: 90,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(animScaleY, {
            toValue: frame.scaleY,
            duration: 90,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(animGlow, {
            toValue: frame.glowOpacity * 0.25,
            duration: 90,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]);
        activeAnimRef.current = grantAnim;
        grantAnim.start(() => {
          if (activeAnimRef.current === grantAnim) {
            activeAnimRef.current = null;
          }
        });
      } else {
        const scaleAlpha = 0.38;
        const smoothedScaleX =
          session.smoothedScaleX +
          (frame.scaleX - session.smoothedScaleX) * scaleAlpha;
        const smoothedScaleY =
          session.smoothedScaleY +
          (frame.scaleY - session.smoothedScaleY) * scaleAlpha;
        session.smoothedScaleX = smoothedScaleX;
        session.smoothedScaleY = smoothedScaleY;
        animX.setValue(frame.translateX);
        animScaleX.setValue(smoothedScaleX);
        animScaleY.setValue(smoothedScaleY);
        animGlow.setValue(frame.glowOpacity * 0.25);
      }
    },
    [animGlow, animScaleX, animScaleY, animX, stopAnimations],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: event => {
          scrubbingRef.current = true;
          applyFrameAtTouch(event, null, 0, true);
        },
        onPanResponderMove: (event, gestureState) => {
          applyFrameAtTouch(event, gestureState.dx, gestureState.vx, false);
        },
        onPanResponderRelease: () => {
          const state = latestRef.current;
          const targetIdx = scrubSessionRef.current.hoveredIndex;
          const targetTab = state.tabs[targetIdx];
          scrubbingRef.current = false;
          setHoveredKey(null);
          runSettleJelly(targetIdx, true);
          if (
            targetTab &&
            (state.allowReselect ||
              targetTab.key !== state.tabs[state.activeIndex]?.key)
          ) {
            state.onSelect(targetTab.key);
          }
        },
        onPanResponderTerminate: () => {
          const state = latestRef.current;
          scrubbingRef.current = false;
          setHoveredKey(null);
          runSettleJelly(state.activeIndex, false);
        },
      }),
    [applyFrameAtTouch, runSettleJelly],
  );

  return (
    <View
      style={[
        styles.segmentTrack,
        { backgroundColor: trackColor, borderRadius: pillRadius },
        style,
      ]}
    >
      <View
        accessibilityRole="tablist"
        pointerEvents="box-only"
        onLayout={event => {
          const { width, height } = event.nativeEvent.layout;
          setTrackLayout(prev =>
            prev.width === width && prev.height === height
              ? prev
              : { width, height },
          );
        }}
        style={[styles.innerTrack, { minHeight: resolvedPillHeight || 36 }]}
        {...panResponder.panHandlers}
      >
        {slotWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pillBase,
              {
                backgroundColor: pillColor,
                borderRadius: pillRadius,
                height: resolvedPillHeight,
                top: pillTop,
                width: slotWidth,
                transform: [
                  { translateX: animX },
                  { scaleX: animScaleX },
                  { scaleY: animScaleY },
                ],
              },
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                styles.pillHighlight,
                { borderRadius: pillRadius, opacity: animGlow },
              ]}
            />
          </Animated.View>
        )}

        <View pointerEvents="none" style={styles.tabsRow}>
          {tabs.map((tab, index) => {
            const active = index === activeIndex;
            const highlighted =
              hoveredKey !== null ? hoveredKey === tab.key : active;
            return (
              <View
                key={tab.key}
                accessible
                accessibilityRole="tab"
                accessibilityLabel={tab.accessibilityLabel ?? tab.label}
                accessibilityState={{ selected: active }}
                style={[styles.tabSlot, { height: resolvedPillHeight || 36 }]}
                // Allows direct accessibility/test invocation alongside PanResponder scrubbing.
                {...({
                  onPress: () => onSelect(tab.key),
                } as object)}
              >
                {tab.renderItem ? (
                  tab.renderItem({ active, highlighted })
                ) : (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.defaultLabel,
                      { color: highlighted ? activeLabelColor : mutedLabelColor },
                    ]}
                  >
                    {tab.label}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segmentTrack: {
    padding: 4,
  },
  innerTrack: {
    position: 'relative',
    width: '100%',
  },
  pillBase: {
    left: 0,
    top: 0,
    overflow: 'hidden',
    position: 'absolute',
  },
  pillHighlight: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  tabsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    width: '100%',
    zIndex: 1,
  },
  tabSlot: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  defaultLabel: {
    fontFamily: fonts.strong,
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});
