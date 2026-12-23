import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Api, Match, Message } from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { Button, Page, SectionHeader } from '../../../shared/ui';
import { ConversationList } from '../components/ConversationList';
import { NewMatchesRail } from '../components/NewMatchesRail';

export default function Matches({
  api,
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
  matches: Match[];
  messagesByMatch?: Record<string, Message[]>;
  busy: boolean;
  loaded?: boolean;
  error?: string;
  reload: () => void;
  open: (match: Match) => void;
  onOpenAiPractice?: () => void;
}) {
  const active = matches.filter(match => match.status === 'active');
  const hasMessages = (match: Match) =>
    (messagesByMatch?.[match.id]?.length ?? 0) > 0 || !!match.lastMessage;
  const newMatches = active.filter(match => !hasMessages(match));
  const conversations = active.filter(hasMessages);

  return (
    <Page>
      <View style={styles.headerRow}>
        <SectionHeader
          title="Kết nối"
          subtitle={
            active.length > 0
              ? `${active.length} kết nối đang hoạt động`
              : 'Những lời chào đang chờ bạn.'
          }
          action={
            <View style={styles.headerActions}>
              {onOpenAiPractice && (
                <Button
                  compact
                  pill
                  secondary
                  label="Luyện tập AI"
                  onPress={onOpenAiPractice}
                />
              )}
              <Button
                compact
                pill
                label="Làm mới kết nối"
                disabled={busy}
                onPress={reload}
              />
            </View>
          }
        />
      </View>

      {!active.length && loaded && !busy && !error && (
        <View style={styles.emptyWrap}>
          <EmptyState
            title="Lời chào đầu tiên đang chờ"
            detail="Khi cả hai cùng thích nhau, kết nối sẽ xuất hiện ở đây. Ghé Khám phá để tìm người cùng nhịp nhé."
          />
        </View>
      )}

      {active.length > 0 && (
        <>
          {newMatches.length > 0 && (
            <NewMatchesRail api={api} matches={newMatches} onOpen={open} />
          )}
          <ConversationList
            api={api}
            matches={conversations.length > 0 ? conversations : active}
            messagesByMatch={messagesByMatch}
            onOpen={open}
          />
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  headerRow: { marginBottom: 2 },
  headerActions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  emptyWrap: { paddingVertical: 16 },
});
