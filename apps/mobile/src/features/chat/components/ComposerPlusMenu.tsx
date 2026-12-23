import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import {
  CalendarIcon,
  GamepadIcon,
  MapPinIcon,
  SparkIcon,
} from './ChatIcons';

export type PlusMenuTool = 'location' | 'date' | 'ai' | 'game';

const ITEMS: ReadonlyArray<{ id: PlusMenuTool; label: string }> = [
  { id: 'location', label: 'Vị trí' },
  { id: 'date', label: 'Lịch hẹn' },
  { id: 'ai', label: 'Trợ lý AI' },
  { id: 'game', label: 'Phá băng' },
];

const PILL_ENTRANCE_MS = 210;
const PILL_STAGGER_MS = 50;
const PILL_EXIT_MS = 130;

function PlusMenuGlyph({ id, color }: { id: PlusMenuTool; color: string }) {
  if (id === 'location') {
    return <MapPinIcon size={17} color={color} />;
  }
  if (id === 'ai') {
    return <SparkIcon size={17} color={color} />;
  }
  if (id === 'date') {
    return <CalendarIcon size={17} color={color} />;
  }
  return <GamepadIcon size={17} color={color} />;
}

export function ComposerPlusMenu({
  visible,
  disabled = false,
  onSelect,
  onClose,
}: {
  visible: boolean;
  disabled?: boolean;
  onSelect: (tool: PlusMenuTool) => void;
  onClose: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const sessionRef = useRef(0);
  const animsRef = useRef<Animated.Value[]>(
    ITEMS.map(() => new Animated.Value(0)),
  );

  useLayoutEffect(() => {
    if (visible) {
      setMounted(true);
    }
  }, [visible]);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    const session = ++sessionRef.current;
    const anims = animsRef.current;
    anims.forEach(val => val.stopAnimation());

    if (reduceMotion) {
      anims.forEach(val => val.setValue(visible ? 1 : 0));
      if (!visible) {
        setMounted(false);
      }
      return;
    }

    if (visible) {
      anims.forEach(val => val.setValue(0));
      const entrance = Animated.stagger(
        PILL_STAGGER_MS,
        anims.map(val =>
          Animated.timing(val, {
            toValue: 1,
            duration: PILL_ENTRANCE_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
            isInteraction: false,
          }),
        ),
      );
      entrance.start();
      return () => {
        entrance.stop();
      };
    }

    const exit = Animated.parallel(
      anims.map(val =>
        Animated.timing(val, {
          toValue: 0,
          duration: PILL_EXIT_MS,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ),
    );
    exit.start(({ finished }) => {
      if (finished && sessionRef.current === session) {
        setMounted(false);
      }
    });
    return () => {
      exit.stop();
    };
  }, [mounted, reduceMotion, visible]);

  if (!mounted) {
    return null;
  }

  const pillBg = isDark
    ? 'rgba(30, 32, 38, 0.88)'
    : 'rgba(255, 255, 255, 0.92)';
  const pillPressedBg = isDark
    ? 'rgba(42, 45, 54, 0.92)'
    : 'rgba(242, 244, 248, 0.96)';

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {visible && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng menu tiện ích"
          style={styles.backdrop}
          onPress={onClose}
        />
      )}
      <View style={styles.stack} pointerEvents={visible ? 'box-none' : 'none'}>
        {ITEMS.map((item, index) => {
          const anim = animsRef.current[index];
          const translateX = anim.interpolate({
            inputRange: [0, 1],
            outputRange: [-28, 0],
          });
          const scale = anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.92, 1],
          });
          const opacity = anim.interpolate({
            inputRange: [0, 0.35, 1],
            outputRange: [0, 1, 1],
          });
          return (
            <Animated.View
              key={item.id}
              style={[
                styles.pillMotion,
                { opacity, transform: [{ translateX }, { scale }] },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.label}
                disabled={!visible || disabled}
                onPress={() => onSelect(item.id)}
                style={({ pressed }) => [
                  styles.pill,
                  { backgroundColor: pressed ? pillPressedBg : pillBg },
                  disabled && styles.pillDisabled,
                ]}
              >
                <PlusMenuGlyph id={item.id} color={p.accent} />
                <Text numberOfLines={1} style={[styles.pillLabel, { color: p.ink }]}>
                  {item.label}
                </Text>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 25,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  stack: {
    position: 'absolute',
    left: 12,
    bottom: 66,
    zIndex: 26,
    gap: 8,
    alignItems: 'flex-start',
  },
  pillMotion: {
    alignSelf: 'flex-start',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 40,
    paddingLeft: 14,
    paddingRight: 16,
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  pillDisabled: { opacity: 0.5 },
  pillLabel: {
    fontFamily: fonts.strong,
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
  },
});
