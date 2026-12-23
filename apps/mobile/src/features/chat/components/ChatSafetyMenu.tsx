import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Api, Match } from '../../../shared/api';
import { PinIcon, ShieldIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Button, Label, Palette, Panel } from '../../../shared/ui';
import { SafetyActions } from '../../safety/Safety';

export function ChatSafetyMenu({
  api,
  match,
  disabled,
  onShareLocation,
  onReload,
  onEnded,
}: {
  api: Api;
  match: Match;
  disabled: boolean;
  onShareLocation: () => void;
  onReload?: () => void;
  onEnded: () => void;
}) {
  const p = React.useContext(Palette);

  return (
    <Panel style={styles.safetyPanel}>
      <View style={styles.safetyTitleRow}>
        <ShieldIcon size={18} color={p.accent} />
        <Text style={[styles.safetyHeading, { color: p.ink }]}>
          An toàn & Chia sẻ
        </Text>
      </View>
      <Label muted>
        Chỉ chia sẻ vị trí khi bạn muốn. Bạn có thể chặn hoặc báo cáo nếu cuộc
        trò chuyện khiến bạn không thoải mái.
      </Label>
      <Button
        pill
        secondary
        icon={<PinIcon size={16} color={p.accent} />}
        label="Chia sẻ vị trí của tôi · GPS / xem trước"
        disabled={disabled}
        onPress={onShareLocation}
      />
      {onReload && (
        <Button
          pill
          label="Tải lại tin nhắn"
          disabled={disabled}
          onPress={onReload}
        />
      )}
      <SafetyActions
        api={api}
        targetId={match.otherUser.id}
        targetName={match.otherUser.displayName}
        matchId={match.id}
        onEnded={onEnded}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  safetyPanel: { padding: 16, gap: 12, borderRadius: 22 },
  safetyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  safetyHeading: { fontFamily: fonts.display, fontSize: 19 },
});
