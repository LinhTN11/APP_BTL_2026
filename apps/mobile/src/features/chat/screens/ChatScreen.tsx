import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Api, type Match, type Message } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Button,
  Feedback,
  Palette,
  s,
  useTask,
} from '../../../shared/ui';
import { AiChatAssistantPanel } from '../../ai/components/AiChatAssistantPanel';
import { ChatDatePlanPanel } from '../../dates/components/ChatDatePlanPanel';
import { IcebreakerPanel } from '../../personalization/components/IcebreakerPanel';
import { flagMatchMediaMessage } from '../chatApi';
import { CatalogPicker } from '../components/CatalogPicker';
import { ChatComposer } from '../components/ChatComposer';
import { ChatHeader } from '../components/ChatHeader';
import {
  CalendarIcon,
  GamepadIcon,
  SparkIcon,
} from '../components/ChatIcons';
import {
  ChatImageViewerModal,
  type ChatImageViewerItem,
} from '../components/ChatImageViewerModal';
import { ComposerPlusMenu } from '../components/ComposerPlusMenu';
import { FailedMessageBanner } from '../components/FailedMessageBanner';
import { LocationMapScreen } from '../components/LocationMap';
import { MessageBubble } from '../components/MessageBubble';
import { TypingIndicatorBubble } from '../components/TypingIndicatorBubble';
import { useChatThread } from '../hooks/useChatThread';
import { newClientMessageId, type PendingMessage } from '../state/chatReducer';
import { formatChatMilestone, resolveMessageImageUrl } from '../utils/chatMedia';
import {
  ChatInfoView,
  ChatMediaView,
  ChatSearchView,
} from './ChatInfoScreen';

const sheetTitles = {
  date: 'Lịch hẹn trong chat',
  game: 'Trò chơi phá băng',
  ai: 'Trợ lý AI',
} as const;

const GROUP_GAP_MS = 5 * 60_000;
const MILESTONE_GAP_MS = 30 * 60_000;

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
  peerTyping = false,
  onTyping,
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
  peerTyping?: boolean;
  onTyping?: (typing: boolean) => void;
}) {
  const p = React.useContext(Palette);
  const lastTypingEmitRef = useRef(0);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      onTyping?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const [panel, setPanel] = useState<'chat' | 'info' | 'media' | 'search'>(
    'chat',
  );
  const [activeTool, setActiveTool] = useState<'none' | 'ai' | 'date' | 'game'>(
    'none',
  );
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogExpanded, setCatalogExpanded] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const lastKeyboardHeightRef = useRef(320);
  const [locationTarget, setLocationTarget] = useState<{
    latitude: number;
    longitude: number;
    createdAt: string;
  } | null>(null);
  const [plusOpen, setPlusOpen] = useState(false);
  const [activeTimeId, setActiveTimeId] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{
    id: string;
    nonce: number;
  } | null>(null);
  const [flashTarget, setFlashTarget] = useState<{
    id: string;
    nonce: number;
  } | null>(null);
  const [viewerImageId, setViewerImageId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(30);
  const lastMsgIdRef = useRef<string | null>(null);
  const jumpNonceRef = useRef(0);
  const stickToBottomRef = useRef(true);
  const messageYMapRef = useRef<Record<string, number>>({});
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', event => {
      const h = event.endCoordinates?.height ?? 0;
      if (h > 100) {
        lastKeyboardHeightRef.current = Math.max(260, Math.min(380, h));
      }
      setKeyboardHeight(h);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    setPanel('chat');
    setActiveTool('none');
    setCatalogOpen(false);
    setCatalogExpanded(false);
    setLocationTarget(null);
    setViewerImageId(null);
    setVisibleCount(30);
    setPlusOpen(false);
    setActiveTimeId(null);
    setJumpTarget(null);
    setFlashTarget(null);
    stickToBottomRef.current = true;
    messageYMapRef.current = {};
    lastMsgIdRef.current = null;
  }, [match.id]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (locationTarget !== null) {
          setLocationTarget(null);
          return true;
        }
        if (viewerImageId !== null) {
          setViewerImageId(null);
          return true;
        }
        if (catalogExpanded) {
          setCatalogExpanded(false);
          return true;
        }
        if (catalogOpen) {
          setCatalogOpen(false);
          return true;
        }
        if (panel === 'media' || panel === 'search') {
          setPanel('info');
          return true;
        }
        if (panel === 'info') {
          setPanel('chat');
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [catalogExpanded, catalogOpen, locationTarget, panel, viewerImageId]);

  const chatImageItems = useMemo<ChatImageViewerItem[]>(() => {
    const items: ChatImageViewerItem[] = [];
    for (const msg of messages) {
      if (msg.kind !== 'image') {
        continue;
      }
      const url = resolveMessageImageUrl(msg);
      if (!url) {
        continue;
      }
      const isMe = msg.senderId === userId;
      items.push({
        id: msg.id,
        messageId: msg.id,
        url,
        senderName: isMe ? 'Bạn' : match.otherUser.displayName,
        createdAt: msg.createdAt,
        isMe,
        sensitive: msg.payload?.sensitive === true,
        width:
          typeof msg.payload?.width === 'number' &&
          Number.isFinite(msg.payload.width) &&
          msg.payload.width > 0
            ? msg.payload.width
            : undefined,
        height:
          typeof msg.payload?.height === 'number' &&
          Number.isFinite(msg.payload.height) &&
          msg.payload.height > 0
            ? msg.payload.height
            : undefined,
      });
    }
    return items;
  }, [match.otherUser.displayName, messages, userId]);

  const hiddenCount = Math.max(0, messages.length - visibleCount);
  const visibleMessages =
    hiddenCount > 0 ? messages.slice(messages.length - visibleCount) : messages;
  const newestId = messages.length ? messages[messages.length - 1].id : null;

  let lastOwnMessageId: string | null = null;
  for (let i = visibleMessages.length - 1; i >= 0; i -= 1) {
    if (visibleMessages[i].senderId === userId) {
      lastOwnMessageId = visibleMessages[i].id;
      break;
    }
  }

  useEffect(() => {
    if (newestId && newestId !== lastMsgIdRef.current && !jumpTarget) {
      lastMsgIdRef.current = newestId;
      scrollRef.current?.scrollToEnd({ animated: false });
    }
  }, [jumpTarget, newestId]);

  useEffect(() => {
    if (panel !== 'chat' || !jumpTarget) {
      return;
    }
    const y = messageYMapRef.current[jumpTarget.id];
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 160), animated: true });
      setJumpTarget(null);
    }
  }, [jumpTarget, panel, visibleCount]);

  const closeCatalog = () => {
    setCatalogOpen(false);
    setCatalogExpanded(false);
  };

  const openChatInfo = () => {
    Keyboard.dismiss();
    setPlusOpen(false);
    setActiveTool('none');
    closeCatalog();
    setPanel('info');
  };

  const toggleTool = (tool: 'ai' | 'date' | 'game') => {
    setPlusOpen(false);
    closeCatalog();
    setActiveTool(current => (current === tool ? 'none' : tool));
  };
  const aiOpen = activeTool === 'ai';
  const dateOpen = activeTool === 'date';
  const gameOpen = activeTool === 'game';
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

  const handlePressImage = useCallback(
    (info: { messageId: string }) => setViewerImageId(info.messageId),
    [],
  );

  const handleToggleTime = useCallback(
    (messageId: string) =>
      setActiveTimeId(current => (current === messageId ? null : messageId)),
    [],
  );

  const handleFlagSensitive = (messageId: string) => {
    setViewerImageId(null);
    void task.run(async () => {
      await flagMatchMediaMessage(api, match.id, messageId);
      await thread.load();
      task.setNotice('Đã đánh dấu ảnh là nội dung nhạy cảm và làm mờ.');
    });
  };

  if (panel === 'media') {
    return (
      <ChatMediaView
        api={api}
        match={match}
        userId={userId}
        messages={messages}
        onBack={() => setPanel('info')}
        onFlagSensitive={handleFlagSensitive}
      />
    );
  }

  if (panel === 'search') {
    return (
      <ChatSearchView
        api={api}
        match={match}
        userId={userId}
        messages={messages}
        onBack={() => setPanel('info')}
        onSelectMessage={target => {
          Keyboard.dismiss();
          const idx = messages.findIndex(item => item.id === target.id);
          if (idx >= 0) {
            const needed = messages.length - idx;
            setVisibleCount(current => Math.max(current, needed));
          }
          const nonce = jumpNonceRef.current + 1;
          jumpNonceRef.current = nonce;
          stickToBottomRef.current = false;
          setJumpTarget({ id: target.id, nonce });
          setFlashTarget({ id: target.id, nonce });
          setActiveTimeId(target.id);
          setPanel('chat');
        }}
      />
    );
  }

  if (panel === 'info') {
    return (
      <ChatInfoView
        api={api}
        match={match}
        userId={userId}
        messages={messages}
        disabled={task.busy || !!failed}
        task={task}
        onBack={() => setPanel('chat')}
        onOpenProfile={
          onOpenProfile ? () => onOpenProfile(match.otherUser.id) : undefined
        }
        onOpenSearch={() => setPanel('search')}
        onOpenMedia={() => setPanel('media')}
        onOpenTool={tool => {
          setPanel('chat');
          setActiveTool(tool);
        }}
        onShareLocation={thread.shareLocation}
        onFlagSensitive={handleFlagSensitive}
        onEnded={onEnded}
      />
    );
  }

  return (
    <View style={[s.root, { backgroundColor: p.bg, marginTop: -insets.top }]}>
      <ChatHeader
        api={api}
        match={match}
        menuOpen={false}
        onBack={onBack}
        onOpenProfile={
          onOpenProfile ? () => onOpenProfile(match.otherUser.id) : undefined
        }
        onToggleMenu={openChatInfo}
      />

      <ScrollView
        ref={scrollRef}
        style={styles.timeline}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={event => {
          const { contentOffset, contentSize, layoutMeasurement } =
            event.nativeEvent;
          stickToBottomRef.current =
            contentSize.height - layoutMeasurement.height - contentOffset.y <
            120;
        }}
        onContentSizeChange={() => {
          if (stickToBottomRef.current && !jumpTarget) {
            scrollRef.current?.scrollToEnd({ animated: false });
          }
        }}
        contentContainerStyle={[
          styles.threadContent,
          { paddingTop: 122 + insets.top },
        ]}
      >
        <Feedback task={task} />

        {!messages.length && thread.loaded && !task.busy && !task.error && (
          <View style={styles.emptyNotice}>
            <Text style={[styles.emptyTitle, { color: p.muted }]}>
              {`Bạn đã tương hợp với ${match.otherUser.displayName}`}
            </Text>
            <Text style={[styles.emptySubtitle, { color: p.muted }]}>
              Hãy gửi lời chào đầu tiên.
            </Text>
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

        {visibleMessages.map((message, index) => {
          const prev = index > 0 ? visibleMessages[index - 1] : null;
          const next =
            index < visibleMessages.length - 1
              ? visibleMessages[index + 1]
              : null;
          const currMs = Date.parse(message.createdAt);
          const prevMs = prev ? Date.parse(prev.createdAt) : 0;
          const nextMs = next ? Date.parse(next.createdAt) : 0;
          const showMilestone =
            !prev ||
            (Number.isFinite(currMs) &&
              Number.isFinite(prevMs) &&
              currMs - prevMs > MILESTONE_GAP_MS);
          const isClusterable = (item: Message | null) =>
            !!item && item.kind !== 'gif' && item.kind !== 'sticker';
          const sameAsPrev =
            isClusterable(message) &&
            isClusterable(prev) &&
            !showMilestone &&
            prev!.senderId === message.senderId &&
            Number.isFinite(currMs) &&
            Number.isFinite(prevMs) &&
            currMs - prevMs <= GROUP_GAP_MS;
          const sameAsNext =
            isClusterable(message) &&
            isClusterable(next) &&
            next!.senderId === message.senderId &&
            Number.isFinite(currMs) &&
            Number.isFinite(nextMs) &&
            nextMs - currMs <= GROUP_GAP_MS;
          const peerSameAsNext =
            !!next &&
            next.senderId === message.senderId &&
            Number.isFinite(currMs) &&
            Number.isFinite(nextMs) &&
            nextMs - currMs <= GROUP_GAP_MS;
          const clusterPosition =
            !sameAsPrev && !sameAsNext
              ? 'single'
              : !sameAsPrev && sameAsNext
                ? 'first'
                : sameAsPrev && sameAsNext
                  ? 'middle'
                  : 'last';
          const isMe = message.senderId === userId;
          const isSeen =
            isMe &&
            !!thread.otherReadAt &&
            Date.parse(thread.otherReadAt) >= currMs;
          const isImageStack =
            message.kind === 'image' &&
            !!next &&
            next.kind === 'image' &&
            next.senderId === message.senderId &&
            Number.isFinite(currMs) &&
            Number.isFinite(nextMs) &&
            nextMs - currMs <= GROUP_GAP_MS;
          return (
            <View
              key={message.id}
              onLayout={event => {
                const y = event.nativeEvent.layout.y;
                messageYMapRef.current[message.id] = y;
                if (jumpTarget?.id === message.id) {
                  scrollRef.current?.scrollTo({
                    y: Math.max(0, y - 160),
                    animated: true,
                  });
                  setJumpTarget(null);
                }
              }}
            >
              {showMilestone && (
                <Text style={[styles.dateMilestone, { color: p.muted }]}>
                  {formatChatMilestone(message.createdAt)}
                </Text>
              )}
              <MessageBubble
                api={api}
                message={message}
                isMe={isMe}
                otherName={match.otherUser.displayName}
                peerAvatarUrl={match.otherUser.avatarUrl}
                showPeerAvatar={!isMe && !peerSameAsNext}
                clusterPosition={clusterPosition}
                tightBottom={sameAsNext || isImageStack}
                showStatus={isMe && message.id === lastOwnMessageId}
                showExactTime={activeTimeId === message.id}
                seen={isSeen}
                flashNonce={
                  flashTarget?.id === message.id ? flashTarget.nonce : undefined
                }
                blockedKeywords={thread.blockedKeywords}
                onPressImage={handlePressImage}
                onPressLocation={setLocationTarget}
                onToggleTime={handleToggleTime}
              />
            </View>
          );
        })}

        {peerTyping && (
          <View style={styles.typingRow}>
            <TypingIndicatorBubble
              accessibilityLabel={`${match.otherUser.displayName} đang nhập tin nhắn`}
            />
          </View>
        )}

        {failed && !thread.sending && (
          <FailedMessageBanner
            failed={failed}
            busy={task.busy}
            onRetry={() => task.run(() => thread.send(failed))}
            onDismiss={thread.dismissFailed}
          />
        )}
      </ScrollView>

      <ComposerPlusMenu
        visible={plusOpen}
        disabled={task.busy || !!failed}
        onSelect={tool => {
          if (tool === 'location') {
            setPlusOpen(false);
            thread.shareLocation();
            return;
          }
          toggleTool(tool);
        }}
        onClose={() => setPlusOpen(false)}
      />

      <BottomSheet
        visible={activeTool !== 'none'}
        onClose={() => setActiveTool('none')}
        title={activeTool !== 'none' ? sheetTitles[activeTool] : undefined}
        headerIcon={
          activeTool === 'date' ? (
            <CalendarIcon size={18} color={p.accent} />
          ) : activeTool === 'ai' ? (
            <SparkIcon size={18} color={p.accent} />
          ) : activeTool === 'game' ? (
            <GamepadIcon size={18} color={p.accent} />
          ) : undefined
        }
      >
        {dateOpen && (
          <ChatDatePlanPanel
            api={api}
            match={match}
            userId={userId}
            embedded
            disabled={task.busy || !!failed}
          />
        )}

        {gameOpen && (
          <IcebreakerPanel
            api={api}
            match={match}
            disabled={task.busy || !!failed}
            onSendToChat={async text => {
              await thread.send({
                clientMessageId: newClientMessageId(),
                kind: 'text',
                text,
              });
              setActiveTool('none');
            }}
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
      </BottomSheet>

      <ChatImageViewerModal
        api={api}
        visible={viewerImageId !== null}
        items={chatImageItems}
        initialId={viewerImageId}
        onClose={() => setViewerImageId(null)}
        onFlagSensitive={handleFlagSensitive}
      />

      <LocationMapScreen
        visible={locationTarget !== null}
        latitude={locationTarget?.latitude ?? 0}
        longitude={locationTarget?.longitude ?? 0}
        createdAt={locationTarget?.createdAt ?? ''}
        onClose={() => setLocationTarget(null)}
      />

      <ChatComposer
        draft={draft}
        catalogOpen={catalogOpen}
        catalogBusy={catalogTask.busy}
        taskBusy={task.busy}
        locationBusy={thread.locating}
        hasFailed={!!failed}
        plusOpen={plusOpen}
        onTogglePlus={() => {
          setActiveTool('none');
          closeCatalog();
          setPlusOpen(value => !value);
        }}
        onChangeDraft={value => {
          thread.updateDraft(value);
          if (!onTyping) {
            return;
          }
          if (!value.trim()) {
            if (typingStopTimerRef.current) {
              clearTimeout(typingStopTimerRef.current);
              typingStopTimerRef.current = null;
            }
            onTyping(false);
            return;
          }
          const now = Date.now();
          if (now - lastTypingEmitRef.current > 1500) {
            lastTypingEmitRef.current = now;
            onTyping(true);
          }
          if (typingStopTimerRef.current) {
            clearTimeout(typingStopTimerRef.current);
          }
          typingStopTimerRef.current = setTimeout(() => {
            typingStopTimerRef.current = null;
            onTyping(false);
          }, 2500);
        }}
        onCloseCatalog={closeCatalog}
        onToggleCatalog={() => {
          if (catalogOpen) {
            closeCatalog();
            return;
          }
          Keyboard.dismiss();
          setPlusOpen(false);
          setActiveTool('none');
          setCatalogOpen(true);
          setCatalogExpanded(false);
          if (!thread.catalog) {
            void catalogTask.run(thread.loadCatalog);
          }
        }}
        onPickImage={thread.sendImage}
        onSend={() => {
          if (typingStopTimerRef.current) {
            clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = null;
          }
          onTyping?.(false);
          thread.sendTextDraft();
        }}
        bottomInset={keyboardHeight > 0 || catalogOpen ? 0 : insets.bottom}
      />

      {catalogOpen && (
        <View
          style={{
            height: Math.max(0, lastKeyboardHeightRef.current - keyboardHeight),
          }}
        />
      )}

      {catalogOpen && (
        <CatalogPicker
          catalog={thread.catalog}
          catalogTask={catalogTask}
          disabled={task.busy || !!failed}
          expanded={catalogExpanded}
          dockedHeight={Math.max(0, lastKeyboardHeightRef.current - keyboardHeight)}
          keyboardHeight={keyboardHeight}
          onExpandChange={setCatalogExpanded}
          onClose={closeCatalog}
          onRetry={() => catalogTask.run(thread.loadCatalog)}
          onSearchQuery={q => {
            void catalogTask.run(() => thread.loadCatalog(q || undefined));
          }}
          onSelect={(kind, catalogId) =>
            task.run(async () => {
              await thread.send({
                clientMessageId: newClientMessageId(),
                kind,
                payload: { catalogId },
              });
              closeCatalog();
            })
          }
          onInsertEmoji={emoji => thread.updateDraft(`${draft}${emoji}`)}
          onBackspaceEmoji={() => {
            if (!draft) {
              return;
            }
            thread.updateDraft(Array.from(draft).slice(0, -1).join(''));
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  timeline: { flex: 1 },
  threadContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 122,
    paddingBottom: 14,
  },
  typingRow: {
    marginTop: 6,
  },
  datePill: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 4,
  },
  datePillText: { fontFamily: fonts.body, fontSize: 12, textAlign: 'center' },
  dateMilestone: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    paddingVertical: 10,
  },
  loadOlderWrap: { alignItems: 'center', marginBottom: 6 },
  emptyNotice: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 4,
  },
  emptyTitle: { fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  emptySubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
});
