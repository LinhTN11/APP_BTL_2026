import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { X } from 'phosphor-react-native';
import { useReducedMotion } from '../motion/motion';
import { Palette, useSemanticColors } from '../theme/palette';
import { fonts } from '../theme/typography';

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function BottomSheet({
  visible,
  onClose,
  title,
  headerIcon,
  headerRight,
  footer,
  useModal = false,
  expandable = true,
  initialHeightRatio = 0.66,
  expandedHeightRatio = 0.88,
  scrollable = true,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  headerIcon?: React.ReactNode;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  useModal?: boolean;
  expandable?: boolean;
  initialHeightRatio?: number;
  expandedHeightRatio?: number;
  scrollable?: boolean;
  children: React.ReactNode;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const topInset = Math.max(0, insets.top);
  const bottomInset = Math.max(0, insets.bottom);

  const safeExpandedRatio = clamp(expandedHeightRatio, 0.45, 0.94);
  const safeInitialRatio = clamp(initialHeightRatio, 0.3, safeExpandedRatio);
  const expandedHeight = Math.round(windowHeight * safeExpandedRatio) + bottomInset;
  const initialHeight = Math.round(windowHeight * safeInitialRatio) + bottomInset;
  const dockedOffset = expandable ? Math.max(0, expandedHeight - initialHeight) : 0;
  const dismissTargetY = expandedHeight;

  const [mounted, setMounted] = useState(visible);
  const [expanded, setExpanded] = useState(false);

  const translateYAnim = useRef(new Animated.Value(dismissTargetY)).current;
  const currentYRef = useRef(dismissTargetY);
  const grantPageYRef = useRef(0);
  const dragStartYRef = useRef(dismissTargetY);
  const draggingRef = useRef(false);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const sessionRef = useRef(0);

  useEffect(() => {
    const id = translateYAnim.addListener(({ value }) => {
      currentYRef.current = value;
    });
    return () => {
      translateYAnim.removeListener(id);
    };
  }, [translateYAnim]);

  const animateYTo = useCallback(
    (target: number, duration = 240, done?: () => void) => {
      activeAnimRef.current?.stop();
      if (reduceMotion) {
        activeAnimRef.current = null;
        currentYRef.current = target;
        translateYAnim.setValue(target);
        done?.();
        return;
      }
      const anim = Animated.timing(translateYAnim, {
        toValue: target,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      });
      activeAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (activeAnimRef.current === anim) {
          activeAnimRef.current = null;
        }
        if (finished) {
          currentYRef.current = target;
          done?.();
        }
      });
    },
    [reduceMotion, translateYAnim],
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
    if (visible) {
      setExpanded(false);
      currentYRef.current = dismissTargetY;
      translateYAnim.setValue(dismissTargetY);
      animateYTo(dockedOffset, 250);
    } else {
      animateYTo(dismissTargetY, 190, () => {
        if (sessionRef.current === session) {
          setMounted(false);
          setExpanded(false);
        }
      });
    }
    return () => {
      activeAnimRef.current?.stop();
    };
    // Only trigger open/close animations when visibility toggles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, visible]);

  const requestClose = useCallback(() => {
    animateYTo(dismissTargetY, 190, () => {
      onClose();
    });
  }, [animateYTo, dismissTargetY, onClose]);

  const toggleExpand = useCallback(() => {
    if (!expandable) {
      return;
    }
    const next = !expanded;
    setExpanded(next);
    animateYTo(next ? 0 : dockedOffset, 240);
  }, [animateYTo, dockedOffset, expandable, expanded]);

  const stateRef = useRef({
    expanded,
    expandable,
    dockedOffset,
    dismissTargetY,
    animateYTo,
    requestClose,
  });
  stateRef.current = {
    expanded,
    expandable,
    dockedOffset,
    dismissTargetY,
    animateYTo,
    requestClose,
  };

  const dragResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: event => {
        draggingRef.current = true;
        activeAnimRef.current?.stop();
        activeAnimRef.current = null;
        translateYAnim.stopAnimation();
        grantPageYRef.current = event.nativeEvent.pageY;
        dragStartYRef.current = currentYRef.current;
      },
      onPanResponderMove: event => {
        const dy = event.nativeEvent.pageY - grantPageYRef.current;
        const { dismissTargetY: maxY, expandable: canExpand, dockedOffset: dockY } =
          stateRef.current;
        const minY = canExpand ? 0 : dockY;
        const nextY = clamp(dragStartYRef.current + dy, minY, maxY);
        currentYRef.current = nextY;
        translateYAnim.setValue(nextY);
      },
      onPanResponderRelease: (event, gesture) => {
        draggingRef.current = false;
        const dy = event.nativeEvent.pageY - grantPageYRef.current;
        const {
          expanded: isExp,
          expandable: canExpand,
          dockedOffset: dockY,
          animateYTo: animateTo,
          requestClose: closeFn,
        } = stateRef.current;

        if (canExpand && !isExp && (dy < -42 || gesture.vy < -0.35)) {
          setExpanded(true);
          animateTo(0, 240);
        } else if (isExp && (dy > 190 || gesture.vy > 1.25)) {
          closeFn();
        } else if (canExpand && isExp && (dy > 42 || gesture.vy > 0.35)) {
          setExpanded(false);
          animateTo(dockY, 240);
        } else if (!isExp && (dy > 65 || gesture.vy > 0.45)) {
          closeFn();
        } else {
          animateTo(isExp ? 0 : dockY, 210);
        }
      },
      onPanResponderTerminate: () => {
        draggingRef.current = false;
        const { expanded: isExp, dockedOffset: dockY, animateYTo: animateTo } =
          stateRef.current;
        animateTo(isExp ? 0 : dockY, 210);
      },
    }),
  ).current;

  if (!mounted) {
    return null;
  }

  const sheetBg = isDark ? '#111217' : p.bg;
  const handleBg = isDark ? '#4E5360' : p.border;
  const closeBg = isDark ? '#222530' : p.soft;
  const closeFg = isDark ? '#FFFFFF' : p.ink;
  const iconBadgeBg = isDark ? 'rgba(255, 75, 127, 0.16)' : p.soft;

  const backdropOpacity = translateYAnim.interpolate({
    inputRange: [0, Math.max(1, dockedOffset), Math.max(dockedOffset + 1, dismissTargetY)],
    outputRange: [0.58, 0.46, 0],
    extrapolate: 'clamp',
  });

  const scrollBottomPad = footer
    ? 24
    : (expanded ? 32 : dockedOffset + 48) + bottomInset;

  const content = (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        useModal
          ? styles.modalOverlay
          : {
              top: -topInset,
              bottom: -bottomInset,
            },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.backdrop, { opacity: backdropOpacity }]}
      />
      {visible && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng bảng công cụ"
          style={styles.backdropHit}
          onPress={requestClose}
        />
      )}

      <Animated.View
        style={[
          styles.sheet,
          {
            height: expandedHeight,
            backgroundColor: sheetBg,
            transform: [{ translateY: translateYAnim }],
          },
        ]}
      >
        <View {...dragResponder.panHandlers}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              expandable
                ? expanded
                  ? 'Thu gọn bảng'
                  : 'Mở rộng bảng'
                : 'Thanh kéo bảng'
            }
            onPress={toggleExpand}
            style={styles.handleZone}
          >
            <View style={[styles.handleBar, { backgroundColor: handleBg }]} />
          </Pressable>

          {(title || headerIcon || headerRight) && (
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                {headerIcon && (
                  <View
                    style={[styles.iconBadge, { backgroundColor: iconBadgeBg }]}
                  >
                    {headerIcon}
                  </View>
                )}
                {!!title && (
                  <Text
                    numberOfLines={1}
                    style={[styles.title, { color: p.ink }]}
                  >
                    {title}
                  </Text>
                )}
              </View>
              <View style={styles.headerRight}>
                {headerRight}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                  hitSlop={8}
                  onPress={requestClose}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    { backgroundColor: closeBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <X size={18} color={closeFg} weight="bold" />
                </Pressable>
              </View>
            </View>
          )}
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.kav}
        >
          {scrollable ? (
            <ScrollView
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              scrollEnabled
              style={styles.scrollView}
              contentContainerStyle={[
                styles.scrollBody,
                { paddingBottom: scrollBottomPad },
              ]}
            >
              {children}
            </ScrollView>
          ) : (
            <View
              style={[
                styles.fillBody,
                { paddingBottom: footer ? 0 : bottomInset },
              ]}
            >
              {children}
            </View>
          )}

          {footer && (
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: p.border,
                  backgroundColor: sheetBg,
                  paddingBottom: Math.max(14, bottomInset),
                },
              ]}
            >
              {footer}
            </View>
          )}
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );

  if (useModal) {
    return (
      <Modal
        visible={mounted}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={requestClose}
      >
        {content}
      </Modal>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 40,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    top: 0,
    bottom: 0,
  },
  kav: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
  },
  backdropHit: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -4 },
    elevation: 18,
  },
  handleZone: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.strong,
    fontSize: 16.5,
    flex: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollBody: {
    paddingHorizontal: 16,
  },
  fillBody: {
    flex: 1,
    paddingHorizontal: 16,
  },
  pressed: { opacity: 0.65 },
});
