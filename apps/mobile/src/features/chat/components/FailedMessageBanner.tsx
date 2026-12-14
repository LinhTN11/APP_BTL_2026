import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import { Button, Label, Palette, Panel, useSemanticColors } from '../../../shared/ui';
import type { PendingMessage } from '../state/chatReducer';

export function FailedMessageBanner({
  failed,
  busy,
  onRetry,
  onDismiss,
}: {
  failed: PendingMessage;
  busy: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <Panel
      style={[
        styles.failedPanel,
        { backgroundColor: semantic.errorSoft, borderColor: p.error },
      ]}
    >
      <Label>
        Tin nhắn chưa được xác nhận. Tải lại lịch sử hoặc thử lại an toàn với
        cùng mã gửi.
      </Label>
      <Text style={[styles.failedDraft, { color: p.ink }]}>
        {failed.text ?? 'Vị trí đã chọn'}
      </Text>
      <View style={styles.failedActions}>
        <Button
          pill
          label="Thử gửi lại tin lỗi"
          primary
          disabled={busy}
          onPress={onRetry}
        />
        <Button
          pill
          label="Bỏ yêu cầu gửi lỗi"
          disabled={busy}
          onPress={onDismiss}
        />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  failedPanel: { padding: 16, gap: 10, borderRadius: 18 },
  failedDraft: { fontFamily: fonts.strong, fontSize: 14 },
  failedActions: { gap: 8 },
});
