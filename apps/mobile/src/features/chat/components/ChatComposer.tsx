import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useReducedMotion } from '../../../shared/motion/motion';
import { Button, Field, Palette, useSemanticColors } from '../../../shared/ui';
import {
  ChevronRightIcon,
  PhotoIcon,
  PlusCircleIcon,
  SendPlaneIcon,
  StickerIcon,
} from './ChatIcons';

export function ChatComposer({
  draft,
  catalogOpen = false,
  catalogBusy = false,
  taskBusy,
  locationBusy = false,
  hasFailed,
  plusOpen = false,
  onTogglePlus,
  onChangeDraft,
  onToggleCatalog,
  onCloseCatalog,
  onPickImage,
  onSend,
  bottomInset = 0,
}: {
  draft: string;
  catalogOpen?: boolean;
  catalogBusy?: boolean;
  taskBusy: boolean;
  locationBusy?: boolean;
  hasFailed: boolean;
  plusOpen?: boolean;
  onTogglePlus?: () => void;
  onChangeDraft: (value: string) => void;
  onToggleCatalog?: () => void;
  onCloseCatalog?: () => void;
  onPickImage?: () => void;
  onSend: () => void;
  bottomInset?: number;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const plusRotate = useRef(new Animated.Value(0)).current;
  const canSend =
    !taskBusy && !hasFailed && !!draft.trim() && draft.length <= 2000;
  const hasLeadingTools = Boolean(onTogglePlus || onPickImage);
  const showChevron =
    hasLeadingTools && focused && !toolsExpanded && !plusOpen && !catalogOpen;

  useEffect(() => {
    const target = plusOpen ? 1 : 0;
    if (reduceMotion) {
      plusRotate.setValue(target);
      return;
    }
    const animation = Animated.timing(plusRotate, {
      toValue: target,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    return () => {
      animation.stop();
    };
  }, [plusOpen, plusRotate, reduceMotion]);

  const plusRotation = plusRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const inputBg = isDark
    ? focused
      ? '#262A34'
      : '#1B1E26'
    : focused
      ? '#EAECEF'
      : p.soft;

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: p.bg, paddingBottom: 7 + bottomInset },
      ]}
    >
      {hasLeadingTools ? (
        showChevron ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mở rộng công cụ"
            hitSlop={6}
            onPress={() => setToolsExpanded(true)}
            style={({ pressed }) => [
              styles.chevronBtn,
              pressed && styles.pressed,
            ]}
          >
            <ChevronRightIcon size={22} color={p.accent} />
          </Pressable>
        ) : (
          <View style={styles.leadingRow}>
            {onTogglePlus && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  locationBusy ? 'Đang lấy vị trí' : 'Thêm tiện ích'
                }
                accessibilityState={{
                  busy: locationBusy,
                  disabled: taskBusy || hasFailed || locationBusy,
                  expanded: plusOpen,
                }}
                disabled={taskBusy || hasFailed || locationBusy}
                hitSlop={4}
                onPress={onTogglePlus}
                style={({ pressed }) => [
                  styles.plusBtn,
                  (pressed || taskBusy || hasFailed) && styles.pressed,
                ]}
              >
                {locationBusy ? (
                  <ActivityIndicator size="small" color={p.accent} />
                ) : (
                  <Animated.View style={{ transform: [{ rotate: plusRotation }] }}>
                    <PlusCircleIcon size={24} color={p.accent} />
                  </Animated.View>
                )}
              </Pressable>
            )}
            {onPickImage && (
              <Button
                iconOnly
                ghost
                circleSize={36}
                label="Gửi ảnh"
                disabled={taskBusy || hasFailed}
                icon={<PhotoIcon size={22} color={p.accent} />}
                onPress={onPickImage}
              />
            )}
          </View>
        )
      ) : null}

      <View style={styles.inputSlot}>
        <Field
          label="Tin nhắn (tối đa 2000 ký tự)"
          value={draft}
          multiline
          compact
          pill
          borderless
          showLabel={false}
          maxLength={2000}
          placeholder="Nhắn tin"
          backgroundColor={inputBg}
          rightAction={
            onToggleCatalog ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={catalogOpen ? 'Đóng GIF' : 'GIF / sticker'}
                accessibilityState={{
                  disabled: taskBusy || catalogBusy || hasFailed,
                  selected: catalogOpen,
                }}
                disabled={taskBusy || catalogBusy || hasFailed}
                hitSlop={6}
                onPress={onToggleCatalog}
                style={({ pressed }) => [
                  styles.inlineStickerBtn,
                  (pressed || taskBusy || catalogBusy || hasFailed) &&
                    styles.pressed,
                ]}
              >
                <StickerIcon
                  size={22}
                  color={catalogOpen ? p.primary : p.accent}
                />
              </Pressable>
            ) : undefined
          }
          onFocus={() => {
            setFocused(true);
            setToolsExpanded(false);
            onCloseCatalog?.();
          }}
          onBlur={() => {
            setFocused(false);
            setToolsExpanded(false);
          }}
          onChangeText={value => {
            onChangeDraft(value);
            if (toolsExpanded) {
              setToolsExpanded(false);
            }
          }}
        />
      </View>

      <View style={styles.sendSlot}>
        <Button
          iconOnly
          ghost
          circleSize={36}
          label="Gửi tin nhắn"
          disabled={!canSend}
          icon={<SendPlaneIcon size={26} color={p.primary} />}
          onPress={onSend}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
  },
  leadingRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  chevronBtn: {
    width: 30,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusBtn: {
    width: 34,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineStickerBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendSlot: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputSlot: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
});
