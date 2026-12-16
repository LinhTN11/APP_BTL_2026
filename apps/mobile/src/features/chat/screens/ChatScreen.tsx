import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Api, type Match, type Message } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Feedback, Label, Palette, s, useTask } from '../../../shared/ui';
import { AiChatAssistantPanel } from '../../ai/components/AiChatAssistantPanel';
import { ChatDatePlanPanel } from '../../dates/components/ChatDatePlanPanel';
import { IcebreakerPanel } from '../../personalization/components/IcebreakerPanel';
import { CatalogPicker } from '../components/CatalogPicker';
import { ChatComposer } from '../components/ChatComposer';
import { ChatHeader } from '../components/ChatHeader';
import { ChatSafetyMenu } from '../components/ChatSafetyMenu';
import { FailedMessageBanner } from '../components/FailedMessageBanner';
import { MessageBubble } from '../components/MessageBubble';
import { useChatThread } from '../hooks/useChatThread';
import { newClientMessageId, type PendingMessage } from '../state/chatReducer';

export default function Chat({
  api,
  match,
  userId,
  messages,
  draft,
  setDraft,
  onMessages,
  onEnded,
  onBack,
  failed,
  setFailed,
}: {
  api: Api;
  match: Match;
  userId: string;
  messages: Message[];
  draft: string;
  setDraft: (value: string) => void;
  onMessages: (value: Message[]) => void;
  onEnded: () => void;
  onBack: () => void;
  failed: PendingMessage | null;
  setFailed: (value: PendingMessage | null) => void;
}) {
  const p = React.useContext(Palette);
  const [menu, setMenu] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const task = useTask();
  const catalogTask = useTask();

  const thread = useChatThread({
    api,
    match,
    draft,
    setDraft,
    onMessages,
    onEnded,
    failed,
    setFailed,
    task,
  });

  return (
    <View style={s.root}>
      <ChatHeader
        match={match}
        busy={task.busy}
        menuOpen={menu}
        aiOpen={aiOpen}
        dateOpen={dateOpen}
        gameOpen={gameOpen}
        onBack={onBack}
        onReload={() => task.run(thread.load)}
        onToggleMenu={() => setMenu(value => !value)}
        onToggleAi={() => setAiOpen(value => !value)}
        onToggleDate={() => setDateOpen(value => !value)}
        onToggleGame={() => setGameOpen(value => !value)}
      />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: false })
        }
        contentContainerStyle={styles.threadContent}
      >
        <Feedback task={task} />
        {catalogOpen && (
          <CatalogPicker
            catalog={thread.catalog}
            catalogTask={catalogTask}
            disabled={task.busy || !!failed}
            onRetry={() => catalogTask.run(thread.loadCatalog)}
            onSelect={(kind, catalogId) =>
              task.run(async () => {
                await thread.send({
                  clientMessageId: newClientMessageId(),
                  kind,
                  payload: { catalogId },
                });
                setCatalogOpen(false);
              })
            }
          />
        )}

        {menu && (
          <ChatSafetyMenu
            api={api}
            match={match}
            disabled={task.busy || !!failed}
            onShareLocation={thread.shareLocation}
            onEnded={onEnded}
          />
        )}

        {dateOpen && (
          <ChatDatePlanPanel
            api={api}
            match={match}
            userId={userId}
            disabled={task.busy || !!failed}
          />
        )}

        {gameOpen && (
          <IcebreakerPanel
            api={api}
            match={match}
            disabled={task.busy || !!failed}
          />
        )}

        {aiOpen && (
          <AiChatAssistantPanel
            api={api}
            match={match}
            hasMessages={messages.length > 0}
            onSelectSuggestion={text => {
              thread.updateDraft(text);
              setAiOpen(false);
            }}
          />
        )}

        {!messages.length && thread.loaded && !task.busy && !task.error && (
          <View
            style={[
              styles.emptyNotice,
              { backgroundColor: p.surface, borderColor: p.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: p.ink }]}>
              {`Bắt đầu trò chuyện với ${match.otherUser.displayName}`}
            </Text>
            <Label muted>Chưa có tin nhắn trong trang này.</Label>
          </View>
        )}

        {messages.length > 0 && (
          <View style={[styles.datePill, { backgroundColor: p.soft }]}>
            <Text style={[styles.datePillText, { color: p.muted }]}>
              Cuộc trò chuyện riêng tư
            </Text>
          </View>
        )}

        {messages.map(message => (
          <MessageBubble
            key={message.id}
            message={message}
            isMe={message.senderId === userId}
            otherName={match.otherUser.displayName}
          />
        ))}

        {failed && !thread.sending && (
          <FailedMessageBanner
            failed={failed}
            busy={task.busy}
            onRetry={() => task.run(() => thread.send(failed))}
            onDismiss={thread.dismissFailed}
          />
        )}
      </ScrollView>

      <ChatComposer
        draft={draft}
        catalogOpen={catalogOpen}
        catalogBusy={catalogTask.busy}
        taskBusy={task.busy}
        hasFailed={!!failed}
        onChangeDraft={thread.updateDraft}
        onToggleCatalog={() => {
          if (catalogOpen) {
            setCatalogOpen(false);
            return;
          }
          setCatalogOpen(true);
          if (!thread.catalog) {
            void catalogTask.run(thread.loadCatalog);
          }
        }}
        onSend={thread.sendTextDraft}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  threadContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 98,
    gap: 10,
  },
  datePill: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginVertical: 4,
  },
  datePillText: { fontFamily: fonts.strong, fontSize: 11.5 },
  emptyNotice: {
    alignItems: 'center',
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
    marginTop: 12,
  },
  emptyTitle: { fontFamily: fonts.display, fontSize: 18 },
});
