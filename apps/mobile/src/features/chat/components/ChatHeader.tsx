import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Match } from '../../../shared/api';
import { ShieldIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  GlassSurface,
  Palette,
  useSemanticColors,
} from '../../../shared/ui';

export function ChatHeader({
  match,
  busy,
  menuOpen,
  onBack,
  onReload,
  onToggleMenu,
}: {
  match: Match;
  busy: boolean;
  menuOpen: boolean;
  onBack: () => void;
  onReload: () => void;
  onToggleMenu: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <GlassSurface style={styles.chatHeader}>
      <View style={styles.headerTopRow}>
        <Button compact pill label="Quay lại kết nối" onPress={onBack} />
        <View style={styles.headerPartner}>
          <View
            style={[
              styles.miniAvatar,
              { backgroundColor: semantic.accentSoft, borderColor: p.accent },
            ]}
          >
            <Text style={[styles.miniInitial, { color: p.accent }]}>
              {match.otherUser.displayName.slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerNameWrap}>
            <Text
              style={[styles.headerName, { color: p.ink }]}
              numberOfLines={1}
            >
              {match.otherUser.displayName}
            </Text>
            <Text style={[styles.headerStatus, { color: semantic.success }]}>
              Đang kết nối
            </Text>
          </View>
        </View>
        <Button
          compact
          pill
          label="Tải lại tin nhắn"
          disabled={busy}
          onPress={onReload}
        />
      </View>
      <View style={styles.headerToolsRow}>
        <Button
          compact
          pill
          secondary={menuOpen}
          icon={<ShieldIcon size={14} color={menuOpen ? p.accent : p.ink} />}
          label={menuOpen ? 'Đóng menu an toàn' : 'Menu an toàn / chia sẻ'}
          onPress={onToggleMenu}
        />
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  chatHeader: {
    marginHorizontal: 14,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerToolsRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  headerPartner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    justifyContent: 'center',
  },
  miniAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniInitial: { fontFamily: fonts.display, fontSize: 15 },
  headerNameWrap: { flexShrink: 1 },
  headerName: { fontFamily: fonts.strong, fontSize: 15 },
  headerStatus: { fontFamily: fonts.body, fontSize: 11 },
});
