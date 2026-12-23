import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Api, Match, Message } from '../../../shared/api';
import { ChevronIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Palette, Panel, useSemanticColors } from '../../../shared/ui';

function formatMatchDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function formatMessageTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ConversationList({
  api,
  matches,
  messagesByMatch,
  onOpen,
}: {
  api?: Api;
  matches: Match[];
  messagesByMatch?: Record<string, Message[]>;
  onOpen: (match: Match) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <Panel style={styles.listPanel}>
      <Text style={[styles.eyebrow, { color: p.muted }]}>TIN NHẮN</Text>
      {matches.map((match, idx) => {
        const thread = messagesByMatch?.[match.id] ?? [];
        const latestLocal = thread.length ? thread[thread.length - 1] : undefined;
        const last = latestLocal ?? match.lastMessage ?? undefined;
        const preview = last
          ? last.kind === 'text'
            ? last.text
            : last.kind === 'location'
              ? 'Đã chia sẻ một vị trí'
              : last.kind === 'image'
                ? 'Đã gửi một ảnh'
                : last.kind === 'sticker'
                  ? 'Đã gửi một sticker'
                  : 'Đã gửi một GIF'
          : 'Gửi một lời chào dễ thương để bắt đầu';
        const timeLabel = last
          ? formatMessageTime(last.createdAt)
          : formatMatchDate(match.createdAt);
        const isLast = idx === matches.length - 1;
        const avatarUrl = match.otherUser.avatarUrl;
        const unread = !!match.hasUnread;

        return (
          <Pressable
            key={match.id}
            accessibilityRole="button"
            accessibilityLabel={`Trò chuyện với ${match.otherUser.displayName}`}
            onPress={() => onOpen(match)}
            style={({ pressed }) => [
              styles.row,
              !isLast && [styles.rowDivider, { borderBottomColor: p.border }],
              pressed && styles.pressedItem,
            ]}
          >
            <View style={styles.avatarWrap}>
              {api && avatarUrl ? (
                <Image
                  source={api.mediaSource(avatarUrl)}
                  style={[styles.avatarImg, { borderColor: p.border }]}
                />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    {
                      backgroundColor: semantic.accentSoft,
                      borderColor: p.border,
                    },
                  ]}
                >
                  <Text style={[styles.initial, { color: p.accent }]}>
                    {match.otherUser.displayName
                      .trim()
                      .slice(0, 1)
                      .toUpperCase() || '?'}
                  </Text>
                </View>
              )}
              {unread && (
                <View
                  style={[
                    styles.unreadDot,
                    {
                      backgroundColor: p.accent,
                      borderColor: p.surface,
                    },
                  ]}
                />
              )}
            </View>
            <View style={styles.info}>
              <View style={styles.nameTimeRow}>
                <Text numberOfLines={1} style={[styles.name, { color: p.ink }]}>
                  {match.otherUser.displayName}
                </Text>
                {!!timeLabel && (
                  <Text style={[styles.timeText, { color: p.muted }]}>
                    {timeLabel}
                  </Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.previewText,
                  { color: unread ? p.ink : p.muted },
                  unread && styles.previewUnread,
                ]}
              >
                {preview}
              </Text>
            </View>
            <ChevronIcon size={15} color={p.muted} />
          </Pressable>
        );
      })}
    </Panel>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fonts.strong, fontSize: 11, letterSpacing: 1 },
  listPanel: { paddingVertical: 14, paddingHorizontal: 16, gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 13,
  },
  rowDivider: { borderBottomWidth: 1 },
  pressedItem: { opacity: 0.72 },
  avatarWrap: { position: 'relative' },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
  },
  initial: { fontFamily: fonts.display, fontSize: 20 },
  unreadDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  info: { flex: 1, gap: 3 },
  nameTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: { fontFamily: fonts.strong, fontSize: 15.5, flex: 1 },
  timeText: { fontFamily: fonts.body, fontSize: 11.5 },
  previewText: { fontFamily: fonts.body, fontSize: 13 },
  previewUnread: { fontFamily: fonts.strong },
});
