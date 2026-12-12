import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Match, Message } from '../../../shared/api';
import { EmptyState, Mascot, SpeechBubble } from '../../../shared/brand';
import { Button, Page, SectionHeader } from '../../../shared/ui';
import { ConversationList } from '../components/ConversationList';
import { NewMatchesRail } from '../components/NewMatchesRail';

export default function Matches({
  matches,
  messagesByMatch,
  busy,
  loaded = false,
  error,
  reload,
  open,
}: {
  matches: Match[];
  messagesByMatch?: Record<string, Message[]>;
  busy: boolean;
  loaded?: boolean;
  error?: string;
  reload: () => void;
  open: (match: Match) => void;
}) {
  const active = matches.filter(match => match.status === 'active');

  return (
    <Page>
      <View style={styles.headerRow}>
        <SectionHeader
          title="Kết nối"
          subtitle={
            active.length > 0
              ? `${active.length} cuộc trò chuyện đang hoạt động`
              : 'Những lời chào đang chờ bạn.'
          }
          action={
            <Button
              compact
              pill
              label="Làm mới kết nối"
              disabled={busy}
              onPress={reload}
            />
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
          <NewMatchesRail matches={active} onOpen={open} />
          <ConversationList
            matches={active}
            messagesByMatch={messagesByMatch}
            onOpen={open}
          />
          <View style={styles.hintRow}>
            <Mascot size={62} pose="point" />
            <View style={styles.hintBubble}>
              <SpeechBubble>
                Hỏi về một sở thích chung trên hồ sơ — đôi khi chỉ thế là đủ để
                câu chuyện bắt đầu!
              </SpeechBubble>
            </View>
          </View>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  headerRow: { marginBottom: 2 },
  emptyWrap: { paddingVertical: 16 },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  hintBubble: { flex: 1 },
});
