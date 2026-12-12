import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Label, Panel } from '../../../shared/ui';

export function BlockedUserRow({
  displayName,
  targetUserId,
  busy,
  onUnblock,
}: {
  displayName?: string;
  targetUserId: string;
  busy: boolean;
  onUnblock: () => void;
}) {
  return (
    <Panel style={styles.blockedCard}>
      <View style={styles.blockedInfo}>
        <Label>{displayName ?? targetUserId}</Label>
      </View>
      <Button compact label="Bỏ chặn" disabled={busy} onPress={onUnblock} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  blockedCard: {
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  blockedInfo: { flex: 1 },
});
