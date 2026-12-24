import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Flag,
  Prohibit,
  UserMinus,
} from 'phosphor-react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Palette,
  useSemanticColors,
} from '../../../shared/ui';

export const SAFETY_REPORT_REASONS: ReadonlyArray<[string, string]> = [
  ['spam', 'Tin rác'],
  ['harassment', 'Quấy rối'],
  ['unsafe', 'Không an toàn'],
  ['other', 'Khác'],
];

const noop = () => {};

export function SafetyConfirmSheet({
  kind,
  targetName,
  busy = false,
  onClose,
  onConfirm,
}: {
  kind: 'unmatch' | 'block' | null;
  targetName: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const dangerSoft = isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEE2E2';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  const [mounted, setMounted] = useState(kind !== null);
  const lastKindRef = useRef<'unmatch' | 'block' | null>(kind);
  const lastTargetRef = useRef(targetName);
  if (kind !== null) {
    lastKindRef.current = kind;
    lastTargetRef.current = targetName;
  }

  const backdropOpacity = useRef(new Animated.Value(kind !== null ? 1 : 0)).current;
  const cardOpacity = useRef(new Animated.Value(kind !== null ? 1 : 0)).current;
  const cardScale = useRef(new Animated.Value(kind !== null ? 1 : 0.92)).current;

  useEffect(() => {
    if (kind !== null) {
      setMounted(true);
      Animated.parallel([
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
          damping: 18,
          stiffness: 260,
          mass: 1,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 140,
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 0,
        duration: 140,
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 0.96,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setMounted(false);
      }
    });
  }, [kind, backdropOpacity, cardOpacity, cardScale]);

  const activeKind = kind ?? lastKindRef.current;
  const activeTarget = kind !== null ? targetName : lastTargetRef.current;
  const isVisible = kind !== null || mounted;
  const isBlock = activeKind === 'block';
  const title = isBlock
    ? `Chặn ${activeTarget}?`
    : `Hủy ghép đôi với ${activeTarget}?`;
  const description = isBlock
    ? 'Hai bạn sẽ ngừng kết nối và không còn thấy hồ sơ của nhau. Bỏ chặn sau này sẽ không khôi phục lại cuộc trò chuyện cũ.'
    : 'Cuộc trò chuyện sẽ kết thúc và hai bạn sẽ không thể gửi hay đọc tiếp tin nhắn. Thao tác này không thể tự hoàn tác.';
  const confirmLabel = isBlock ? 'Chặn ngay' : 'Hủy ghép đôi';

  return (
    <Modal
      transparent
      visible={isVisible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={busy ? noop : onClose}
    >
      <View style={styles.dialogRoot}>
        <Animated.View
          style={[styles.backdrop, { opacity: backdropOpacity }]}
        >
          <Pressable
            accessibilityLabel="Đóng hộp thoại"
            style={styles.backdropPress}
            onPress={busy ? noop : onClose}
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
          <View style={[styles.iconCircle, { backgroundColor: dangerSoft }]}>
            {isBlock ? (
              <Prohibit size={28} weight="fill" color={p.error} />
            ) : (
              <UserMinus size={28} weight="fill" color={p.error} />
            )}
          </View>

          <View style={styles.confirmCopy}>
            <Text style={[styles.confirmTitle, { color: p.ink }]}>{title}</Text>
            <Text style={[styles.confirmDesc, { color: mutedFg }]}>
              {description}
            </Text>
          </View>

          <View style={styles.confirmActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Để sau"
              disabled={busy}
              onPress={onClose}
              style={({ pressed }) => [
                styles.halfBtn,
                { backgroundColor: inputBg },
                (pressed || busy) && styles.pressed,
              ]}
            >
              <Text style={[styles.halfBtnText, { color: p.ink }]}>Để sau</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              disabled={busy}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.halfBtn,
                { backgroundColor: p.error },
                (pressed || busy) && styles.pressed,
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={[styles.halfBtnText, styles.whiteText]}>
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function SafetyReportSheet({
  visible,
  targetName,
  reason,
  detail,
  busy = false,
  onChangeReason,
  onChangeDetail,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  targetName: string;
  reason: string;
  detail: string;
  busy?: boolean;
  onChangeReason: (code: string) => void;
  onChangeDetail: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;
  const canSubmit = Boolean(reason.trim() && !busy);

  return (
    <BottomSheet
      visible={visible}
      useModal
      onClose={busy ? noop : onClose}
      title={`Báo cáo ${targetName}`}
      headerIcon={<Flag size={18} weight="fill" color={p.primary} />}
    >
      <View style={styles.reportBody}>
        <Text style={[styles.reportHint, { color: mutedFg }]}>
          Thông tin báo cáo được giữ kín. Đội ngũ kiểm duyệt sẽ xem xét sớm nhất có thể.
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: mutedFg }]}>
            Chọn lý do báo cáo
          </Text>
          <View style={styles.reasonWrap}>
            {SAFETY_REPORT_REASONS.map(([code, label]) => {
              const active = reason === code;
              return (
                <Pressable
                  key={code}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active, disabled: busy }}
                  disabled={busy}
                  onPress={() => onChangeReason(code)}
                  style={({ pressed }) => [
                    styles.reasonPill,
                    { backgroundColor: active ? p.primary : inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.reasonText,
                      { color: active ? p.onPrimary : p.ink },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: mutedFg }]}>
            Chi tiết báo cáo (tùy chọn)
          </Text>
          <TextInput
            accessibilityLabel="Chi tiết báo cáo"
            value={detail}
            onChangeText={onChangeDetail}
            multiline
            textAlignVertical="top"
            placeholder="Mô tả ngắn điều đã xảy ra để đội ngũ kiểm duyệt hỗ trợ nhanh hơn"
            placeholderTextColor={mutedFg}
            maxLength={500}
            editable={!busy}
            style={[
              styles.reportInput,
              { backgroundColor: inputBg, color: p.ink },
            ]}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gửi báo cáo"
          disabled={!canSubmit}
          onPress={onSubmit}
          style={({ pressed }) => [
            styles.submitBtn,
            { backgroundColor: canSubmit ? p.primary : inputBg },
            pressed && styles.pressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={p.onPrimary} />
          ) : (
            <Text
              style={[
                styles.submitText,
                { color: canSubmit ? p.onPrimary : mutedFg },
              ]}
            >
              Gửi báo cáo
            </Text>
          )}
        </Pressable>
      </View>
    </BottomSheet>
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
  confirmCopy: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  confirmTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    textAlign: 'center',
    includeFontPadding: false,
  },
  confirmDesc: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  halfBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halfBtnText: {
    fontFamily: fonts.strong,
    fontSize: 15,
    includeFontPadding: false,
  },
  whiteText: {
    color: '#FFFFFF',
  },
  reportBody: {
    gap: 16,
    paddingBottom: 8,
  },
  reportHint: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  fieldGroup: {
    gap: 10,
  },
  fieldLabel: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  reasonWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  reasonText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  reportInput: {
    width: '100%',
    minHeight: 120,
    maxHeight: 200,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
  },
  submitBtn: {
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitText: {
    fontFamily: fonts.strong,
    fontSize: 15,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
});
