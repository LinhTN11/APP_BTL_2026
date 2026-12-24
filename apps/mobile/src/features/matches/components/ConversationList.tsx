import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SealCheck, Sparkle } from 'phosphor-react-native';
import type { AiPracticeSession, Api, Match, Message } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';

function formatRelativeTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) {
    return 'Hôm qua';
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

export function ConversationList({
  api,
  userId,
  matches,
  onlineCount = 0,
  messagesByMatch,
  onOpen,
  practiceSessions = [],
  onOpenPracticeSession,
}: {
  api?: Api;
  userId?: string;
  matches: Match[];
  onlineCount?: number;
  messagesByMatch?: Record<string, Message[]>;
  onOpen: (match: Match) => void;
  practiceSessions?: AiPracticeSession[];
  onOpenPracticeSession?: (session: AiPracticeSession) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const avatarFallbackBg = isDark ? '#242733' : '#EAECEF';
  const mutedFg = isDark ? '#8E94A3' : p.muted;
  const activeGreen = '#22C55E';

  const entries: Array<
    | { type: 'match'; key: string; sortTime: string; match: Match }
    | { type: 'ai'; key: string; sortTime: string; session: AiPracticeSession }
  > = [
    ...matches.map(match => {
      const thread = messagesByMatch?.[match.id] ?? [];
      const latestLocal = thread.length ? thread[thread.length - 1] : undefined;
      const last = latestLocal ?? match.lastMessage ?? undefined;
      return {
        type: 'match' as const,
        key: match.id,
        sortTime: last?.createdAt ?? match.createdAt,
        match,
      };
    }),
    ...practiceSessions.map(session => {
      const last = session.messages.at(-1);
      return {
        type: 'ai' as const,
        key: `ai:${session.id}`,
        sortTime: last?.createdAt ?? session.updatedAt ?? session.createdAt,
        session,
      };
    }),
  ].sort((a, b) => {
    const ta = Date.parse(a.sortTime) || 0;
    const tb = Date.parse(b.sortTime) || 0;
    return tb - ta;
  });

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: p.ink }]}>Tin nhắn</Text>
        <View style={[styles.onlinePill, { backgroundColor: cardBg }]}>
          <View
            style={[
              styles.onlinePillDot,
              { backgroundColor: onlineCount > 0 ? activeGreen : mutedFg },
            ]}
          />
          <Text
            style={[
              styles.onlinePillText,
              { color: onlineCount > 0 ? activeGreen : mutedFg },
            ]}
          >
            {`${onlineCount} đang hoạt động`}
          </Text>
        </View>
      </View>

      <View style={styles.listStack}>
        {entries.map(entry => {
          if (entry.type === 'ai') {
            const { session } = entry;
            const last = session.messages.at(-1);
            const rawPreview = last
              ? last.kind === 'sticker'
                ? 'Đã gửi một sticker'
                : last.kind === 'gif'
                  ? 'Đã gửi một GIF'
                  : last.text
              : 'Gửi lời chào để bắt đầu trò chuyện';
            const preview =
              last && last.role === 'user' ? `Bạn: ${rawPreview}` : rawPreview;
            const timeLabel = formatRelativeTime(entry.sortTime);
            const accent =
              session.personaId === 'gia-huy'
                ? '#4A90E2'
                : session.personaId === 'thao-vy'
                  ? '#A770EF'
                  : '#FF5A7E';
            const initial =
              session.personaName.trim().slice(0, 1).toUpperCase() || 'A';

            return (
              <Pressable
                key={entry.key}
                accessibilityRole="button"
                accessibilityLabel={`Trò chuyện AI với ${session.personaName}`}
                onPress={() => onOpenPracticeSession?.(session)}
                style={({ pressed }) => [
                  styles.rowCard,
                  { backgroundColor: cardBg },
                  pressed && styles.pressedItem,
                ]}
              >
                <View style={styles.avatarWrap}>
                  <View
                    style={[styles.avatarFallback, { backgroundColor: accent }]}
                  >
                    <Text style={[styles.initial, { color: '#FFFFFF' }]}>
                      {initial}
                    </Text>
                  </View>
                  <View style={[styles.onlineDot, { borderColor: cardBg }]} />
                </View>

                <View style={styles.info}>
                  <View style={styles.nameTimeRow}>
                    <View style={styles.nameRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.name, { color: p.ink }]}
                      >
                        {session.personaName}
                      </Text>
                      <View
                        style={[
                          styles.aiChip,
                          { backgroundColor: avatarFallbackBg },
                        ]}
                      >
                        <Sparkle size={10} weight="fill" color={p.primary} />
                        <Text style={[styles.aiChipText, { color: p.primary }]}>
                          AI
                        </Text>
                      </View>
                    </View>
                    {!!timeLabel && (
                      <Text style={[styles.timeText, { color: mutedFg }]}>
                        {timeLabel}
                      </Text>
                    )}
                  </View>

                  <View style={styles.previewRow}>
                    <Text
                      numberOfLines={1}
                      style={[styles.previewText, { color: mutedFg }]}
                    >
                      {preview}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          }

          const { match } = entry;
          const thread = messagesByMatch?.[match.id] ?? [];
          const latestLocal = thread.length
            ? thread[thread.length - 1]
            : undefined;
          const last = latestLocal ?? match.lastMessage ?? undefined;
          const isMine = Boolean(userId && last && last.senderId === userId);
          const rawPreview = last
            ? last.kind === 'text'
              ? last.text ?? ''
              : last.kind === 'location'
                ? 'Đã chia sẻ vị trí'
                : last.kind === 'image'
                  ? 'Đã gửi một ảnh'
                  : last.kind === 'sticker'
                    ? 'Đã gửi một sticker'
                    : 'Đã gửi một GIF'
            : 'Gửi lời chào để bắt đầu trò chuyện';
          const preview = last && isMine ? `Bạn: ${rawPreview}` : rawPreview;
          const timeLabel = formatRelativeTime(
            last?.createdAt ?? match.createdAt,
          );
          const avatarUrl = match.otherUser.avatarUrl;
          const unread = Boolean(match.hasUnread);
          const isOnline = match.otherUser.online === true;

          return (
            <Pressable
              key={match.id}
              accessibilityRole="button"
              accessibilityLabel={`Trò chuyện với ${match.otherUser.displayName}`}
              onPress={() => onOpen(match)}
              style={({ pressed }) => [
                styles.rowCard,
                { backgroundColor: cardBg },
                pressed && styles.pressedItem,
              ]}
            >
              <View style={styles.avatarWrap}>
                {api && avatarUrl ? (
                  <Image
                    source={api.mediaSource(avatarUrl)}
                    style={styles.avatarImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.avatarFallback,
                      { backgroundColor: avatarFallbackBg },
                    ]}
                  >
                    <Text style={[styles.initial, { color: p.primary }]}>
                      {match.otherUser.displayName
                        .trim()
                        .slice(0, 1)
                        .toUpperCase() || '?'}
                    </Text>
                  </View>
                )}
                {isOnline && (
                  <View style={[styles.onlineDot, { borderColor: cardBg }]} />
                )}
              </View>

              <View style={styles.info}>
                <View style={styles.nameTimeRow}>
                  <View style={styles.nameRow}>
                    <Text
                      numberOfLines={1}
                      style={[styles.name, { color: p.ink }]}
                    >
                      {match.otherUser.displayName}
                    </Text>
                    {match.otherUser.verified && (
                      <SealCheck size={15} weight="fill" color="#3B82F6" />
                    )}
                  </View>
                  {!!timeLabel && (
                    <Text
                      style={[
                        styles.timeText,
                        { color: unread ? p.primary : mutedFg },
                        unread && styles.timeUnread,
                      ]}
                    >
                      {timeLabel}
                    </Text>
                  )}
                </View>

                <View style={styles.previewRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.previewText,
                      { color: unread ? p.ink : mutedFg },
                      unread && styles.previewUnread,
                    ]}
                  >
                    {preview}
                  </Text>
                  {unread && (
                    <View
                      style={[
                        styles.unreadDot,
                        { backgroundColor: p.primary },
                      ]}
                    />
                  )}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 16.5,
    includeFontPadding: false,
  },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  onlinePillDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  onlinePillText: {
    fontFamily: fonts.strong,
    fontSize: 12,
    includeFontPadding: false,
  },
  listStack: {
    gap: 10,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    gap: 13,
  },
  avatarWrap: {
    position: 'relative',
    width: 58,
    height: 58,
  },
  avatarImg: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  avatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.display,
    fontSize: 22,
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 2.5,
    backgroundColor: '#22C55E',
  },
  info: {
    flex: 1,
    gap: 4,
  },
  nameTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
    includeFontPadding: false,
    flexShrink: 1,
  },
  timeText: {
    fontFamily: fonts.body,
    fontSize: 12,
    includeFontPadding: false,
  },
  timeUnread: {
    fontFamily: fonts.strong,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  previewText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  previewUnread: {
    fontFamily: fonts.strong,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pressedItem: {
    opacity: 0.76,
    transform: [{ scale: 0.985 }],
  },
  aiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  aiChipText: {
    fontFamily: fonts.strong,
    fontSize: 10,
    includeFontPadding: false,
  },
});
