import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Capability } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Label,
  Palette,
  Panel,
  Title,
  useSemanticColors,
} from '../../../shared/ui';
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
  const semantic = useSemanticColors();
  const activeStep =
    verification?.status === 'pending'
      ? 3
      : selfieCapability?.mode === 'demo'
        ? 2
        : 1;

  return (
    <Panel style={styles.sectionCard}>
      <View style={styles.headerRow}>
        <Title>Xác minh selfie</Title>
        <View
          style={[styles.modeBadge, { backgroundColor: semantic.accentSoft }]}
        >
          <Text style={[styles.modeText, { color: p.accent }]}>
            {selfieCapability?.mode === 'unavailable'
              ? 'Chưa khả dụng'
              : 'Demo pending'}
          </Text>
        </View>
      </View>

      <View style={styles.stepRow}>
        {[
          [1, '1. Hướng dẫn'],
          [2, '2. Chụp ảnh'],
          [3, '3. Trạng thái'],
        ].map(([stepNum, label]) => {
          const active = activeStep === stepNum;
          return (
            <View
              key={String(stepNum)}
              style={[
                styles.stepPill,
                {
                  backgroundColor: active ? semantic.accentSoft : p.soft,
                  borderColor: active ? p.accent : p.border,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.stepText,
                  { color: active ? p.accent : p.muted },
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      <Label muted>
        Chỉ gửi ảnh khi API báo chế độ demo khả dụng. Nhận ảnh không đồng nghĩa
        với xác minh danh tính.
      </Label>
      {selfieCapability && (
        <Label muted>
          {selfieCapability.mode === 'unavailable'
            ? selfieCapability.reason ?? 'Provider selfie chưa khả dụng.'
            : selfieCapability.mode === 'demo'
              ? 'DEMO · Không xác minh khuôn mặt thật.'
              : 'Provider selfie được cấu hình.'}
        </Label>
      )}
      {verification && (
        <Label>
          {verification.status === 'pending'
            ? 'Ảnh đã được nhận · DEMO'
            : 'Chưa gửi ảnh selfie.'}
        </Label>
      )}
      <Button
        compact
        pill
        label="Kiểm tra trạng thái xác minh"
        disabled={busy}
        onPress={onCheck}
      />
      {selfieCapability?.mode === 'demo' &&
        verification?.status === 'not_submitted' && (
          <Button
            pill
            primary
            label="Chụp và gửi selfie demo"
            disabled={busy}
            onPress={onSendSelfie}
          />
        )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  sectionCard: { padding: 16, gap: 12, borderRadius: 20 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  modeText: { fontFamily: fonts.strong, fontSize: 10 },
  stepRow: { flexDirection: 'row', gap: 6 },
  stepPill: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
  },
  stepText: { fontFamily: fonts.strong, fontSize: 10.5 },
});
