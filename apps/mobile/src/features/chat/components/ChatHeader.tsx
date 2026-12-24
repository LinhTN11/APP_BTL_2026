import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Api, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Button, Palette, useSemanticColors } from '../../../shared/ui';
import { ArrowLeftIcon, ChevronRightIcon, EllipsisIcon } from './ChatIcons';

export function ChatHeader({
  api,
  match,
  menuOpen,
  subtitle,
  rightIcon,
  rightLabel,
  onBack,
  onOpenProfile,
  onToggleMenu,
}: {
  api?: Api;
  match: Match;
  busy?: boolean;
  menuOpen: boolean;
  subtitle?: string;
  rightIcon?: React.ReactNode;
  rightLabel?: string;
  aiOpen?: boolean;
  dateOpen?: boolean;
  gameOpen?: boolean;
  onBack: () => void;
  onReload?: () => void;
  onOpenProfile?: () => void;
  onToggleMenu: () => void;
  onToggleAi?: () => void;
  onToggleDate?: () => void;
  onToggleGame?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const topInset = React.useContext(SafeAreaInsetsContext)?.top ?? 0;
  const name = match.otherUser.displayName;
  const avatarUrl = match.otherUser.avatarUrl;
  const glassBg = semantic.isDark
    ? 'rgba(30, 32, 38, 0.88)'
    : 'rgba(255, 255, 255, 0.92)';
  const avatarFallbackBg = semantic.isDark ? '#2B2F3A' : semantic.accentSoft;

  return (
    <View
      style={[styles.header, { paddingTop: topInset + 10 }]}
      pointerEvents="box-none"
    >
      <View
        pointerEvents="none"
        style={[
          styles.topScrim,
          { top: 0, height: topInset + 144 },
        ]}
      >
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="chatHeaderScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={p.bg} stopOpacity="0.94" />
              <Stop offset="28%" stopColor={p.bg} stopOpacity="0.86" />
              <Stop offset="56%" stopColor={p.bg} stopOpacity="0.56" />
              <Stop offset="80%" stopColor={p.bg} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={p.bg} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="url(#chatHeaderScrim)"
          />
        </Svg>
      </View>

      <View
        style={[
          styles.backPill,
          { top: topInset + 10, backgroundColor: glassBg },
        ]}
      >
        <Button
          iconOnly
          ghost
          circleSize={44}
          label="Quay lại kết nối"
          icon={<ArrowLeftIcon size={22} color={p.ink} />}
          onPress={onBack}
        />
      </View>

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
            style={styles.avatarImg}
          />
        ) : (
          <View style={[styles.avatar, { backgroundColor: avatarFallbackBg }]}>
            <Text style={[styles.avatarInitial, { color: p.accent }]}>
              {name.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={[styles.nameCard, { backgroundColor: glassBg }]}>
          <View style={styles.nameRow}>
            <Text
              accessibilityRole="header"
              style={[styles.name, { color: p.ink }]}
              numberOfLines={1}
            >
              {name}
            </Text>
            {onOpenProfile && <ChevronRightIcon size={14} color={p.muted} />}
          </View>
          <Text
            style={[styles.subtitle, { color: p.muted }]}
            numberOfLines={1}
          >
            {subtitle ?? (onOpenProfile ? 'Nhấn để xem hồ sơ' : 'Đã tương hợp')}
          </Text>
        </View>
      </Pressable>

      <View
        style={[
          styles.menuPill,
          { top: topInset + 10, backgroundColor: glassBg },
        ]}
      >
        <Button
          iconOnly
          ghost={!menuOpen}
          secondary={menuOpen}
          circleSize={44}
          label={
            rightLabel ??
            (menuOpen ? 'Đóng menu an toàn' : 'Menu an toàn / chia sẻ')
          }
          icon={
            rightIcon ?? (
              <EllipsisIcon size={20} color={menuOpen ? p.accent : p.ink} />
            )
          }
          onPress={onToggleMenu}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingTop: 10,
    paddingBottom: 4,
    alignItems: 'center',
  },
  topScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  backPill: {
    position: 'absolute',
    left: 14,
    top: 10,
    zIndex: 3,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  identity: {
    alignSelf: 'center',
    alignItems: 'center',
    marginHorizontal: 68,
  },
  identityPressed: { opacity: 0.72 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  avatarImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    zIndex: 2,
  },
  avatarInitial: { fontFamily: fonts.strong, fontSize: 21 },
  nameCard: {
    marginTop: -12,
    zIndex: 1,
    borderRadius: 26,
    paddingTop: 14,
    paddingBottom: 10,
    paddingHorizontal: 20,
    minWidth: 156,
    maxWidth: '100%',
    alignItems: 'center',
    gap: 1,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  name: {
    fontFamily: fonts.strong,
    fontSize: 16.5,
    lineHeight: 21,
    flexShrink: 1,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
  },
  menuPill: {
    position: 'absolute',
    right: 14,
    top: 10,
    zIndex: 3,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
});
