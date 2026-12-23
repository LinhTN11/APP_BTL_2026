import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Api, type Match, type Message } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Button, Feedback, Label, Palette, s, useTask } from '../../../shared/ui';
import { AiChatAssistantPanel } from '../../ai/components/AiChatAssistantPanel';
import { ChatDatePlanPanel } from '../../dates/components/ChatDatePlanPanel';
import { IcebreakerPanel } from '../../personalization/components/IcebreakerPanel';
import { flagMatchMediaMessage } from '../chatApi';
import { CatalogPicker } from '../components/CatalogPicker';
import { ChatComposer } from '../components/ChatComposer';
import { ChatHeader } from '../components/ChatHeader';
import { ChatSafetyMenu } from '../components/ChatSafetyMenu';
import { FailedMessageBanner } from '../components/FailedMessageBanner';
import { MessageBubble } from '../components/MessageBubble';
import { useChatThread } from '../hooks/useChatThread';
import { newClientMessageId, type PendingMessage } from '../state/chatReducer';

const sheetTitles = {
  catalog: 'Sticker & GIF động',
  menu: 'An toàn & Chia sẻ',
  date: 'Lịch hẹn trong chat',
  game: 'Trò chơi phá băng',
  ai: 'Trợ lý AI',
} as const;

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
  onOpenProfile,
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
  onOpenProfile?: (userId: string) => void;
  failed: PendingMessage | null;
  setFailed: (value: PendingMessage | null) => void;
}) {
  const p = React.useContext(Palette);
  const [activeTool, setActiveTool] = useState<
    'none' | 'menu' | 'ai' | 'date' | 'game' | 'catalog'
  >('none');
  const [lightbox, setLightbox] = useState<{
    url: string;
    messageId: string;
    isMe: boolean;
    sensitive: boolean;
  } | null>(null);
  const [visibleCount, setVisibleCount] = useState(30);
  const lastMsgIdRef = useRef<string | null>(null);

  useEffect(() => {
    setVisibleCount(30);
    lastMsgIdRef.current = null;
  }, [match.id]);

  const hiddenCount = Math.max(0, messages.length - visibleCount);
  const visibleMessages =
    hiddenCount > 0 ? messages.slice(messages.length - visibleCount) : messages;
  const newestId = messages.length ? messages[messages.length - 1].id : null;

  useEffect(() => {
    if (newestId && newestId !== lastMsgIdRef.current) {
      lastMsgIdRef.current = newestId;
      scrollRef.current?.scrollToEnd({ animated: false });
    }
  }, [newestId]);
  const toggleTool = (tool: 'menu' | 'ai' | 'date' | 'game' | 'catalog') =>
    setActiveTool(current => (current === tool ? 'none' : tool));
  const menu = activeTool === 'menu';
  const aiOpen = activeTool === 'ai';
  const dateOpen = activeTool === 'date';
  const gameOpen = activeTool === 'game';
  const catalogOpen = activeTool === 'catalog';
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
        api={api}
        match={match}
        busy={task.busy}
        menuOpen={menu}
        aiOpen={aiOpen}
        dateOpen={dateOpen}
        gameOpen={gameOpen}
        onBack={onBack}
        onReload={() => task.run(thread.load)}
        onOpenProfile={
          onOpenProfile ? () => onOpenProfile(match.otherUser.id) : undefined
        }
        onToggleMenu={() => toggleTool('menu')}
        onToggleAi={() => toggleTool('ai')}
        onToggleDate={() => toggleTool('date')}
        onToggleGame={() => toggleTool('game')}
      />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.threadContent}
      >
        <Feedback task={task} />

        {!messages.length && thread.loaded && !task.busy && !task.error && (
          <View style={styles.emptyNotice}>
            <Text style={[styles.emptyTitle, { color: p.muted }]}>
              {`Bạn đã tương hợp với ${match.otherUser.displayName}`}
            </Text>
            <Label muted>Hãy gửi lời chào đầu tiên.</Label>
          </View>
        )}

        {messages.length > 0 && (
          <View style={styles.datePill}>
            <Text style={[styles.datePillText, { color: p.muted }]}>
              {`Bạn đã tương hợp với ${match.otherUser.displayName}`}
            </Text>
          </View>
        )}

        {hiddenCount > 0 && (
          <View style={styles.loadOlderWrap}>
            <Button
              compact
              pill
              secondary
              label={`Tải thêm ${Math.min(30, hiddenCount)} tin nhắn cũ (còn ${hiddenCount})`}
              onPress={() => setVisibleCount(count => count + 30)}
            />
          </View>
        )}

        {visibleMessages.map(message => {
          const isSeen =
            message.senderId === userId &&
            !!thread.otherReadAt &&
            Date.parse(thread.otherReadAt) >= Date.parse(message.createdAt);
          return (
            <MessageBubble
              key={message.id}
              api={api}
              message={message}
              isMe={message.senderId === userId}
              otherName={match.otherUser.displayName}
              seen={isSeen}
              blockedKeywords={thread.blockedKeywords}
              onPressImage={info => setLightbox(info)}
            />
          );
        })}

        {failed && !thread.sending && (
          <FailedMessageBanner
            failed={failed}
            busy={task.busy}
            onRetry={() => task.run(() => thread.send(failed))}
            onDismiss={thread.dismissFailed}
          />
        )}
      </ScrollView>

      {activeTool !== 'none' && (
        <View style={styles.sheetOverlay} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng bảng công cụ"
            style={styles.sheetBackdrop}
            onPress={() => setActiveTool('none')}
          />
          <View
            style={[
              styles.sheetContainer,
              { backgroundColor: p.bg, borderTopColor: p.border },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: p.border }]} />
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: p.ink }]}>
                {sheetTitles[activeTool]}
              </Text>
              <Button
                compact
                pill
                label="Đóng"
                onPress={() => setActiveTool('none')}
              />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetBody}
            >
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
                      setActiveTool('none');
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
                    setActiveTool('none');
                  }}
                />
              )}
            </ScrollView>
          </View>
        </View>
      )}

      {lightbox && (
        <View style={styles.lightboxOverlay}>
          <View style={styles.lightboxActions}>
            {!lightbox.isMe && !lightbox.sensitive && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đánh dấu ảnh nhạy cảm"
                style={styles.lightboxFlag}
                onPress={() => {
                  const targetMsgId = lightbox.messageId;
                  setLightbox(null);
                  void task.run(async () => {
                    await flagMatchMediaMessage(api, match.id, targetMsgId);
                    await thread.load();
                    task.setNotice('Đã đánh dấu ảnh là nội dung nhạy cảm và làm mờ.');
                  });
                }}
              >
                <Text style={styles.lightboxCloseText}>Báo nhạy cảm</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng ảnh phóng to"
              style={styles.lightboxClose}
              onPress={() => setLightbox(null)}
            >
              <Text style={styles.lightboxCloseText}>Đóng ×</Text>
            </Pressable>
          </View>
          <Image
            source={api.mediaSource(lightbox.url)}
            style={styles.lightboxImage}
            resizeMode="contain"
          />
        </View>
      )}

      <ChatComposer
        draft={draft}
        catalogOpen={catalogOpen}
        catalogBusy={catalogTask.busy}
        taskBusy={task.busy}
        hasFailed={!!failed}
        onChangeDraft={thread.updateDraft}
        onToggleCatalog={() => {
          if (catalogOpen) {
            setActiveTool('none');
            return;
          }
          setActiveTool('catalog');
          if (!thread.catalog) {
            void catalogTask.run(thread.loadCatalog);
          }
        }}
        onPickImage={thread.sendImage}
        onSend={thread.sendTextDraft}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  threadContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 80,
    gap: 10,
  },
  datePill: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 4,
  },
  datePillText: { fontFamily: fonts.body, fontSize: 12, textAlign: 'center' },
  loadOlderWrap: { alignItems: 'center', marginBottom: 4 },
  emptyNotice: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 4,
  },
  emptyTitle: { fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  sheetOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    zIndex: 20,
    paddingBottom: 68,
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 16, 22, 0.38)',
  },
  sheetContainer: {
    maxHeight: '74%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingTop: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  sheetTitle: { fontFamily: fonts.strong, fontSize: 16 },
  sheetBody: {
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  lightboxOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 11, 16, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 40,
    padding: 16,
  },
  lightboxActions: {
    position: 'absolute',
    top: 20,
    right: 16,
    flexDirection: 'row',
    gap: 8,
    zIndex: 41,
  },
  lightboxFlag: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(220, 38, 38, 0.88)',
  },
  lightboxClose: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  lightboxCloseText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 13.5,
  },
  lightboxImage: {
    width: '100%',
    height: '80%',
  },
});
