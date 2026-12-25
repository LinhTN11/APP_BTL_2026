import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Camera,
  CheckCircle,
  Clock,
  SealCheck,
} from 'phosphor-react-native';
import type { Capability } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import type { VerificationStatus } from '../profileApi';

export function SelfieVerificationPanel({
  selfieCapability,
  verification,
  busy,
  onCheck,
  onSendSelfie,
}: {
  selfieCapability: Capability | null;
  verification: VerificationStatus | null;
  busy: boolean;
  onCheck: () => void;
  onSendSelfie: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  const isPending = verification?.status === 'pending';
  const canSend =
    selfieCapability?.mode === 'demo' &&
    verification?.status === 'not_submitted';

  const activeStep = isPending ? 3 : selfieCapability?.mode === 'demo' ? 2 : 1;

  return (
    <View style={styles.root}>
      <View style={[styles.heroCard, { backgroundColor: cardBg }]}>
        <View style={[styles.heroIcon, { backgroundColor: inputBg }]}>
          {isPending ? (
            <Clock size={28} weight="fill" color="#F59E0B" />
          ) : (
            <SealCheck size={28} weight="fill" color={p.accent} />
          )}
        </View>
        <Text style={[styles.heroTitle, { color: p.ink }]}>
          {isPending
            ? 'Ảnh đã được nhận · DEMO'
            : 'Xác minh hồ sơ bằng selfie'}
        </Text>
        <Text style={[styles.heroDesc, { color: mutedFg }]}>
          {selfieCapability?.mode === 'unavailable'
            ? selfieCapability.reason ?? 'Provider selfie chưa khả dụng.'
            : selfieCapability?.mode === 'demo'
              ? 'DEMO · Không xác minh khuôn mặt thật.'
              : 'Kiểm tra trạng thái từ máy chủ trước khi chụp ảnh selfie.'}
        </Text>

        <View style={styles.stepRow}>
          {[
            [1, 'Kiểm tra'],
            [2, 'Chụp ảnh'],
            [3, 'Trạng thái'],
          ].map(([num, label]) => {
            const active = activeStep === num;
            const done = activeStep > Number(num);
            return (
              <View
                key={String(num)}
                style={[
                  styles.stepPill,
                  {
                    backgroundColor: active
                      ? p.primary
                      : done
                        ? '#10B981'
                        : inputBg,
                  },
                ]}
              >
                {done && <CheckCircle size={13} weight="fill" color="#FFFFFF" />}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.stepText,
                    { color: active || done ? '#FFFFFF' : mutedFg },
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>

        {verification && !isPending && (
          <Text style={[styles.statusNote, { color: p.ink }]}>
            {(verification.status as string) === 'verified'
              ? 'Ảnh selfie đã được xác minh.'
              : (verification.status as string) === 'rejected'
                ? 'Ảnh selfie chưa đạt yêu cầu. Vui lòng thử lại.'
                : 'Chưa gửi ảnh selfie.'}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kiểm tra trạng thái xác minh"
          disabled={busy}
          onPress={onCheck}
          style={({ pressed }) => [
            styles.secondaryBtn,
            { backgroundColor: inputBg },
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={p.ink} />
          ) : (
            <Text style={[styles.secondaryText, { color: p.ink }]}>
              Kiểm tra trạng thái xác minh
            </Text>
          )}
        </Pressable>

        {canSend && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chụp và gửi selfie demo"
            disabled={busy}
            onPress={onSendSelfie}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: p.primary },
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={p.onPrimary} />
            ) : (
              <>
                <Camera size={18} weight="fill" color={p.onPrimary} />
                <Text style={[styles.primaryText, { color: p.onPrimary }]}>
                  Chụp và gửi selfie demo
                </Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontFamily: fonts.strong,
    fontSize: 17,
    textAlign: 'center',
  },
  heroDesc: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  stepRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 2,
  },
  stepPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 999,
  },
  stepText: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  statusNote: {
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  secondaryBtn: {
    height: 44,
    alignSelf: 'stretch',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  primaryBtn: {
    height: 46,
    alignSelf: 'stretch',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.6 },
});
