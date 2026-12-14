import React from 'react';
import { StyleSheet } from 'react-native';
import type { Capability } from '../../../shared/api';
import { Button, Label, Panel, Title } from '../../../shared/ui';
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
  return (
    <Panel style={styles.sectionCard}>
      <Title>Xác minh selfie</Title>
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
        label="Kiểm tra trạng thái xác minh"
        disabled={busy}
        onPress={onCheck}
      />
      {selfieCapability?.mode === 'demo' &&
        verification?.status === 'not_submitted' && (
          <Button
            label="Chụp và gửi selfie demo"
            disabled={busy}
            onPress={onSendSelfie}
          />
        )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  sectionCard: { padding: 18, gap: 14, borderRadius: 20 },
});
