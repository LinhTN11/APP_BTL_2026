import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Api, Match } from '../../../shared/api';
import { ChevronIcon, ShieldIcon, SparkleIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Button, Palette, useSemanticColors } from '../../../shared/ui';

function Glyph({ char, color, size = 17 }: { char: string; color: string; size?: number }) {
  return (
    <Text style={{ color, fontSize: size, lineHeight: size + 3, fontWeight: '700' }}>
      {char}
    </Text>
  );
}

function ToolButton({
  label,
  caption,
  active,
  icon,
  onPress,
}: {
  label: string;
  caption: string;
  active?: boolean;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  return (
    <View style={styles.tool}>
      <Button
        iconOnly
        circleSize={40}
        secondary={active}
        label={label}
        icon={icon}
        onPress={onPress}
      />
      <Text
        numberOfLines={1}
        style={[styles.toolCaption, { color: active ? p.accent : p.muted }]}
      >
        {caption}
      </Text>
    </View>
  );
}

export function ChatHeader({
  api,
  match,
  busy,
  menuOpen,
  aiOpen,
  dateOpen,
  gameOpen,
  onBack,
  onReload,
  onOpenProfile,
  onToggleMenu,
  onToggleAi,
  onToggleDate,
  onToggleGame,
}: {
  api?: Api;
  match: Match;
  busy: boolean;
  menuOpen: boolean;
  aiOpen?: boolean;
  dateOpen?: boolean;
  gameOpen?: boolean;
  onBack: () => void;
  onReload: () => void;
  onOpenProfile?: () => void;
  onToggleMenu: () => void;
  onToggleAi?: () => void;
  onToggleDate?: () => void;
  onToggleGame?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const name = match.otherUser.displayName;
  const avatarUrl = match.otherUser.avatarUrl;

  return (
    <View style={[styles.header, { backgroundColor: p.bg, borderBottomColor: p.border }]}>
      <View style={styles.topRow}>
        <Button
          iconOnly
          circleSize={42}
          label="Quay lại kết nối"
          icon={<ChevronIcon size={18} color={p.ink} direction="left" />}
          onPress={onBack}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xem hồ sơ ${name}`}
          disabled={!onOpenProfile}
          onPress={onOpenProfile}
          style={({ pressed }) => [
            styles.identity,
            pressed && onOpenProfile && styles.identityPressed,
          ]}
        >
          {api && avatarUrl ? (
            <Image
              source={api.mediaSource(avatarUrl)}
              style={[styles.avatarImg, { borderColor: p.accent }]}
            />
          ) : (
            <View
              style={[
                styles.avatar,
                { backgroundColor: semantic.accentSoft, borderColor: p.accent },
              ]}
            >
              <Text style={[styles.avatarInitial, { color: p.accent }]}>
                {name.slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={[styles.namePill, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>
              {name}
            </Text>
          </View>
        </Pressable>

        <Button
          iconOnly
          circleSize={42}
          label="Tải lại tin nhắn"
          disabled={busy}
          icon={<Glyph char="↻" color={p.ink} size={19} />}
          onPress={onReload}
        />
      </View>

      <View style={styles.toolsRow}>
        {onToggleDate && (
          <ToolButton
            label={dateOpen ? 'Đóng lịch hẹn' : 'Lịch hẹn'}
            caption="Lịch hẹn"
            active={dateOpen}
            icon={<Glyph char="◷" color={dateOpen ? p.accent : p.ink} />}
            onPress={onToggleDate}
          />
        )}
        {onToggleAi && (
          <ToolButton
            label={aiOpen ? 'Đóng trợ lý AI' : 'Trợ lý AI'}
            caption="Trợ lý AI"
            active={aiOpen}
            icon={<SparkleIcon size={16} color={aiOpen ? p.accent : p.ink} />}
            onPress={onToggleAi}
          />
        )}
        {onToggleGame && (
          <ToolButton
            label={gameOpen ? 'Đóng game' : 'Phá băng'}
            caption="Phá băng"
            active={gameOpen}
            icon={<Glyph char="✦" color={gameOpen ? p.accent : p.ink} />}
            onPress={onToggleGame}
          />
        )}
        <ToolButton
          label={menuOpen ? 'Đóng menu an toàn' : 'Menu an toàn / chia sẻ'}
          caption="An toàn"
          active={menuOpen}
          icon={<ShieldIcon size={16} color={menuOpen ? p.accent : p.ink} />}
          onPress={onToggleMenu}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  identity: { flex: 1, alignItems: 'center', marginHorizontal: 8 },
  identityPressed: { opacity: 0.72 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
  },
  avatarInitial: { fontFamily: fonts.display, fontSize: 20 },
  namePill: {
    marginTop: -8,
    paddingHorizontal: 14,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '90%',
  },
  name: { fontFamily: fonts.strong, fontSize: 14 },
  toolsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 22,
  },
  tool: { alignItems: 'center', gap: 3, width: 58 },
  toolCaption: { fontFamily: fonts.body, fontSize: 10.5 },
});
