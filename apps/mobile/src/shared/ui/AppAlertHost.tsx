import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Info, WarningCircle } from 'phosphor-react-native';
import { useReducedMotion } from '../motion/motion';
import { Palette, useSemanticColors } from '../theme/palette';
import { fonts } from '../theme/typography';

export type AppAlertButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

export type AppAlertOptions = {
  title: string;
  message?: string;
  buttons?: AppAlertButton[];
  cancelable?: boolean;
  onDismiss?: () => void;
};

let activeListener: ((options: AppAlertOptions | null) => void) | null = null;

export function showAppAlert(options: AppAlertOptions) {
  if (activeListener) {
    activeListener(options);
    return;
  }
  if (options.cancelable !== undefined || options.onDismiss !== undefined) {
    Alert.alert(options.title, options.message, options.buttons, {
      cancelable: options.cancelable,
      onDismiss: options.onDismiss,
    });
    return;
  }
  Alert.alert(options.title, options.message, options.buttons);
}

const DEFAULT_BUTTONS: AppAlertButton[] = [{ text: 'Đóng', style: 'default' }];

export function AppAlertHost() {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const { isDark } = semantic;
  const reducedMotion = useReducedMotion();

  const [current, setCurrent] = useState<AppAlertOptions | null>(null);
  const [mounted, setMounted] = useState(false);
  const settledRef = useRef(false);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    const listener = (options: AppAlertOptions | null) => {
      settledRef.current = false;
      setCurrent(options);
    };
    activeListener = listener;
    return () => {
      if (activeListener === listener) {
        activeListener = null;
      }
    };
  }, []);

  useEffect(() => {
    if (current) {
      setMounted(true);
      if (reducedMotion) {
        backdropOpacity.setValue(1);
        cardOpacity.setValue(1);
        cardScale.setValue(1);
        return;
      }
      backdropOpacity.setValue(0);
      cardOpacity.setValue(0);
      cardScale.setValue(0.94);
      const anim = Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(cardScale, {
          toValue: 1,
          damping: 20,
          stiffness: 260,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]);
      anim.start();
      return () => anim.stop();
    }

    if (!mounted) {
      return;
    }

    if (reducedMotion) {
      setMounted(false);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 0.96,
        duration: 150,
        useNativeDriver: true,
      }),
    ]);
    anim.start(({ finished }) => {
      if (finished) {
        setMounted(false);
      }
    });
    return () => anim.stop();
  }, [backdropOpacity, cardOpacity, cardScale, current, mounted, reducedMotion]);

  const displayedRef = useRef<AppAlertOptions | null>(null);
  if (current) {
    displayedRef.current = current;
  }
  const active = current ?? (mounted ? displayedRef.current : null);

  if (!mounted || !active) {
    return null;
  }

  const buttons =
    active.buttons && active.buttons.length > 0
      ? active.buttons
      : DEFAULT_BUTTONS;
  const isDestructive = buttons.some(btn => btn.style === 'destructive');
  const isStacked = buttons.length >= 3;
  const canCancel = active.cancelable !== false;

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242834' : '#F1F3F8';
  const mutedFg = isDark ? '#9BA1B0' : p.muted;
  const iconBg = isDestructive
    ? isDark
      ? 'rgba(255, 82, 82, 0.14)'
      : 'rgba(229, 57, 53, 0.12)'
    : isDark
      ? 'rgba(255, 79, 130, 0.14)'
      : semantic.accentSoft;

  const handleDismiss = () => {
    if (!canCancel || settledRef.current) {
      return;
    }
    settledRef.current = true;
    const onDismiss = active.onDismiss;
    const cancelBtn = buttons.find(btn => btn.style === 'cancel');
    setCurrent(null);
    if (onDismiss) {
      onDismiss();
    } else if (cancelBtn?.onPress) {
      cancelBtn.onPress();
    }
  };

  const handleButtonPress = (button: AppAlertButton) => {
    if (settledRef.current) {
      return;
    }
    settledRef.current = true;
    setCurrent(null);
    button.onPress?.();
  };

  return (
    <Modal
      transparent
      visible={mounted}
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <View style={styles.dialogRoot}>
        <Animated.View
          style={[styles.backdrop, { opacity: backdropOpacity }]}
        >
          <Pressable
            accessibilityLabel="Đóng hộp thoại"
            style={styles.backdropPress}
            onPress={handleDismiss}
          />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.dialogCard,
            {
              backgroundColor: cardBg,
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
            {isDestructive ? (
              <WarningCircle size={28} weight="fill" color={p.error} />
            ) : (
              <Info size={28} weight="fill" color={p.primary} />
            )}
          </View>

          <View style={styles.copy}>
            <Text style={[styles.title, { color: p.ink }]}>{active.title}</Text>
            {!!active.message && (
              <Text style={[styles.message, { color: mutedFg }]}>
                {active.message}
              </Text>
            )}
          </View>

          <View style={[styles.actions, isStacked && styles.actionsStacked]}>
            {buttons.map((button, index) => {
              const btnBg =
                button.style === 'destructive'
                  ? p.error
                  : button.style === 'cancel'
                    ? inputBg
                    : p.primary;
              const btnColor =
                button.style === 'destructive'
                  ? '#FFFFFF'
                  : button.style === 'cancel'
                    ? p.ink
                    : p.onPrimary;
              return (
                <Pressable
                  key={`${button.text}-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel={button.text}
                  onPress={() => handleButtonPress(button)}
                  style={({ pressed }) => [
                    isStacked ? styles.fullBtn : styles.halfBtn,
                    { backgroundColor: btnBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.btnText, { color: btnColor }]}>
                    {button.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dialogRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  backdropPress: {
    flex: 1,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 28,
    padding: 24,
    gap: 16,
    alignItems: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 20,
    textAlign: 'center',
    includeFontPadding: false,
  },
  message: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  actionsStacked: {
    flexDirection: 'column',
    gap: 8,
  },
  halfBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontFamily: fonts.strong,
    fontSize: 15,
    includeFontPadding: false,
  },
  pressed: {
    opacity: 0.72,
  },
});
