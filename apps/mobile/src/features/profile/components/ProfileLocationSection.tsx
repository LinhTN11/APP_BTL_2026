import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Label, Panel, Title } from '../../../shared/ui';

export function ProfileLocationSection({
  busy,
  onSaveGps,
  onOpenSettings,
  onRevokeLocation,
}: {
  busy: boolean;
  onSaveGps: () => void;
  onOpenSettings: () => void;
  onRevokeLocation: () => void;
}) {
  return (
    <Panel style={styles.sectionCard}>
      <Title>Vị trí riêng</Title>
      <Label muted>
        Chỉ lấy GPS sau thao tác của bạn. Không tự gửi vị trí cho người khác.
      </Label>
      <View style={styles.locationGroup}>
        <Button label="Lấy GPS / xem trước" disabled={busy} onPress={onSaveGps} />
        <Button
          label="Mở cài đặt vị trí"
          disabled={busy}
          onPress={onOpenSettings}
        />
        <Button
          label="Thu hồi / xoá vị trí riêng"
          disabled={busy}
          onPress={onRevokeLocation}
        />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  sectionCard: { padding: 18, gap: 14, borderRadius: 20 },
  locationGroup: { gap: 10 },
});
