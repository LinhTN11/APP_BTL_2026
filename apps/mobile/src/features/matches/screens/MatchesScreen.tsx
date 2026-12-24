import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  MagnifyingGlass,
  Sparkle,
  XCircle,
} from 'phosphor-react-native';
import type { Api, Match, Message } from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import { ConversationList } from '../components/ConversationList';
import { NewMatchesRail } from '../components/NewMatchesRail';

export default function Matches({
  api,
  userId,
  matches,
  messagesByMatch,
  busy,
  loaded = false,
  error,
  reload,
  open,
  onOpenAiPractice,
}: {
  api?: Api;
  userId?: string;
  matches: Match[];
  messagesByMatch?: Record<string, Message[]>;
  busy: boolean;
  loaded?: boolean;
  error?: string;
  reload: () => void;
  open: (match: Match) => void;
  onOpenAiPractice?: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const [query, setQuery] = useState('');

  const active = useMemo(
    () => matches.filter(match => match.status === 'active'),
    [matches],
  );
  const onlineCount = useMemo(
    () => active.filter(match => match.otherUser.online === true).length,
    [active],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredActive = useMemo(() => {
    if (!normalizedQuery) {
      return active;
    }
    return active.filter(match => {
      const nameHit = match.otherUser.displayName
        .toLowerCase()
        .includes(normalizedQuery);
      const localThread = messagesByMatch?.[match.id] ?? [];
      const latestText =
        localThread[localThread.length - 1]?.text ??
        match.lastMessage?.text ??
        '';
      return nameHit || latestText.toLowerCase().includes(normalizedQuery);
    });
  }, [active, messagesByMatch, normalizedQuery]);

  const hasMessages = (match: Match) =>
    (messagesByMatch?.[match.id]?.length ?? 0) > 0 || !!match.lastMessage;
  const newMatches = filteredActive.filter(match => !hasMessages(match));
  const conversations = filteredActive.filter(hasMessages);

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const mutedFg = isDark ? '#8E94A3' : p.muted;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={busy}
          onRefresh={reload}
          tintColor={p.primary}
          colors={[p.primary]}
        />
      }
    >
      <View style={styles.topRow}>
        <View style={[styles.searchPill, { backgroundColor: cardBg }]}>
          <MagnifyingGlass size={18} weight="fill" color={mutedFg} />
          <TextInput
            accessibilityLabel="Tìm kiếm kết nối"
            value={query}
            onChangeText={setQuery}
            placeholder="Tìm kiếm tương hợp"
            placeholderTextColor={mutedFg}
            style={[styles.searchInput, { color: p.ink }]}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xoá tìm kiếm"
              hitSlop={8}
              onPress={() => setQuery('')}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <XCircle size={18} weight="fill" color={mutedFg} />
            </Pressable>
          )}
        </View>
        {onOpenAiPractice && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Phòng luyện tập AI"
            onPress={onOpenAiPractice}
            style={({ pressed }) => [
              styles.aiBtn,
              { backgroundColor: cardBg },
              pressed && styles.pressed,
            ]}
          >
            <Sparkle size={20} weight="fill" color={p.primary} />
          </Pressable>
        )}
      </View>

      {!active.length && loaded && !busy && !error && (
        <View style={styles.emptyWrap}>
          <EmptyState
            title="Lời chào đầu tiên đang chờ"
            detail="Khi cả hai cùng thích nhau, kết nối sẽ xuất hiện ở đây. Ghé Khám phá để tìm người cùng nhịp nhé."
          />
        </View>
      )}

      {active.length > 0 && filteredActive.length === 0 && (
        <View style={[styles.noMatchCard, { backgroundColor: cardBg }]}>
          <Text style={[styles.noMatchText, { color: mutedFg }]}>
            Không tìm thấy kết nối phù hợp.
          </Text>
        </View>
      )}

      {filteredActive.length > 0 && (
        <>
          {newMatches.length > 0 && (
            <NewMatchesRail api={api} matches={newMatches} onOpen={open} />
          )}
          <ConversationList
            api={api}
            userId={userId}
            matches={conversations.length > 0 ? conversations : filteredActive}
            onlineCount={onlineCount}
            messagesByMatch={messagesByMatch}
            onOpen={open}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 108,
    gap: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchPill: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  aiBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: { paddingVertical: 20 },
  noMatchCard: {
    borderRadius: 18,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  noMatchText: {
    fontFamily: fonts.body,
    fontSize: 14,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.96 }] },
});
