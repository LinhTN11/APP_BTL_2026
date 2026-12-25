import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { ArrowLeft, Sparkle, Trash } from 'phosphor-react-native';
import {
  Api,
  type AiPracticeMessage,
  type AiPracticePersona,
  type AiPracticeSession,
  type Match,
  type Message,
} from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Feedback,
  Palette,
  confirmAction,
  s,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { ChatComposer } from '../../chat/components/ChatComposer';
import { ChatHeader } from '../../chat/components/ChatHeader';
import { MessageBubble } from '../../chat/components/MessageBubble';
import { TypingIndicatorBubble } from '../../chat/components/TypingIndicatorBubble';
import { formatChatMilestone } from '../../chat/utils/chatMedia';
import {
  createPracticeSession,
  deletePracticeSession,
  getPracticePersonas,
  getPracticeSessions,
  sendPracticeMessage,
} from '../aiApi';

const GROUP_GAP_MS = 5 * 60_000;
const MILESTONE_GAP_MS = 30 * 60_000;

function personaAccent(personaId: string): string {
  switch (personaId) {
    case 'minh-an':
      return '#FF5A7E';
    case 'gia-huy':
      return '#4A90E2';
    case 'thao-vy':
      return '#A770EF';
    default:
      return '#FF5A7E';
  }
}

export default function AiPracticeScreen({
  api,
  initialSession = null,
  onSessionChange,
  onBack,
}: {
  api: Api;
  initialSession?: AiPracticeSession | null;
  onSessionChange?: (sessions: AiPracticeSession[]) => void;
  onBack?: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const task = useTask();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const stickToBottomRef = useRef(true);

  const [personas, setPersonas] = useState<AiPracticePersona[]>([]);
  const [sessions, setSessions] = useState<AiPracticeSession[]>(
    initialSession ? [initialSession] : [],
  );
  const sessionsRef = useRef<AiPracticeSession[]>(sessions);
  sessionsRef.current = sessions;
  const [activeSession, setActiveSession] = useState<AiPracticeSession | null>(
    initialSession,
  );
  const [draft, setDraft] = useState('');
  const [aiTyping, setAiTyping] = useState(false);
  const [loadingList, setLoadingList] = useState(!initialSession);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [activeTimeId, setActiveTimeId] = useState<string | null>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', event => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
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
    setActiveTimeId(null);
    stickToBottomRef.current = true;
  }, [activeSession?.id]);

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#8E94A3' : p.muted;

  const syncSessions = useCallback(
    (
      updater:
        | AiPracticeSession[]
        | ((prev: AiPracticeSession[]) => AiPracticeSession[]),
    ) => {
      const next =
        typeof updater === 'function' ? updater(sessionsRef.current) : updater;
      sessionsRef.current = next;
      setSessions(next);
      onSessionChange?.(next);
    },
    [onSessionChange],
  );

  const loadAll = useCallback(async () => {
    setLoadingList(true);
    try {
      const [personaData, sessionList] = await Promise.all([
        getPracticePersonas(api),
        getPracticeSessions(api),
      ]);
      setPersonas(personaData.personas);
      syncSessions(sessionList);
      setActiveSession(prev =>
        prev ? sessionList.find(s => s.id === prev.id) ?? prev : null,
      );
    } finally {
      setLoadingList(false);
    }
  }, [api, syncSessions]);

  useEffect(() => {
    void task.run(loadAll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAll]);

  useEffect(() => {
    if (activeSession) {
      const timer = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 80);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeSession, activeSession?.messages.length, aiTyping]);

  const openOrStartPersona = (personaId: string) => {
    const existing = sessions.find(s => s.personaId === personaId);
    if (existing) {
      setActiveSession(existing);
      return;
    }
    void task.run(async () => {
      const created = await createPracticeSession(api, personaId);
      syncSessions(prev => [created, ...prev.filter(s => s.id !== created.id)]);
      setActiveSession(created);
    });
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!activeSession || !trimmed || aiTyping) {
      return;
    }
    const optimisticId = `optimistic-${Date.now()}`;
    const optimisticMsg: AiPracticeMessage = {
      id: optimisticId,
      role: 'user',
      kind: 'text',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const targetSessionId = activeSession.id;
    setDraft('');
    setAiTyping(true);
    setActiveSession(prev =>
      prev && prev.id === targetSessionId
        ? { ...prev, messages: [...prev.messages, optimisticMsg] }
        : prev,
    );
    void task
      .run(async () => {
        try {
          const turn = await sendPracticeMessage(api, targetSessionId, trimmed);
          const appended: AiPracticeMessage[] = [
            turn.userMessage,
            turn.assistantMessage,
            ...(turn.extraMessages ?? []),
          ];
          setActiveSession(prev => {
            if (!prev || prev.id !== turn.sessionId) {
              return prev;
            }
            const withoutOptimistic = prev.messages.filter(
              m => m.id !== optimisticId,
            );
            return {
              ...prev,
              messages: [...withoutOptimistic, ...appended],
              updatedAt: appended.at(-1)?.createdAt ?? prev.updatedAt,
            };
          });
          syncSessions(prev =>
            prev.map(s =>
              s.id === turn.sessionId
                ? {
                    ...s,
                    messages: [...s.messages, ...appended],
                    updatedAt: appended.at(-1)?.createdAt ?? s.updatedAt,
                  }
                : s,
            ),
          );
        } catch (error) {
          setActiveSession(prev =>
            prev && prev.id === targetSessionId
              ? {
                  ...prev,
                  messages: prev.messages.filter(m => m.id !== optimisticId),
                }
              : prev,
          );
          setDraft(trimmed);
          throw error;
        }
      })
      .finally(() => {
        setAiTyping(false);
      });
  };

  const handleDeleteSession = (sessionId: string) => {
    confirmAction(
      'Xóa đoạn chat này?',
      'Lịch sử trò chuyện luyện tập với AI sẽ bị xóa.',
      () => {
        void task.run(async () => {
          await deletePracticeSession(api, sessionId);
          syncSessions(prev => prev.filter(s => s.id !== sessionId));
          if (initialSession?.id === sessionId) {
            onBack?.();
          } else {
            setActiveSession(null);
          }
        });
      },
    );
  };

  if (activeSession) {
    const headerMatch: Match = {
      id: activeSession.id,
      status: 'active',
      createdAt: activeSession.createdAt,
      otherUser: {
        id: activeSession.personaId,
        displayName: activeSession.personaName,
      },
    };
    const mappedMessages: Message[] = activeSession.messages.map(msg => ({
      id: msg.id,
      matchId: activeSession.id,
      clientMessageId: msg.id,
      senderId: msg.role === 'user' ? 'me' : activeSession.personaId,
      kind: msg.kind === 'sticker' || msg.kind === 'gif' ? msg.kind : 'text',
      text: msg.text,
      payload: msg.payload as Record<string, unknown> | undefined,
      createdAt: msg.createdAt,
    }));

    let lastOwnMessageId: string | null = null;
    for (let i = mappedMessages.length - 1; i >= 0; i -= 1) {
      if (mappedMessages[i].senderId === 'me') {
        lastOwnMessageId = mappedMessages[i].id;
        break;
      }
    }

    return (
      <View
        style={[s.root, { backgroundColor: p.bg, marginTop: -insets.top }]}
      >
        <ChatHeader
          match={headerMatch}
          menuOpen={false}
          subtitle="Đang hoạt động"
          onBack={() => {
            if (initialSession) {
              onBack?.();
            } else {
              setActiveSession(null);
            }
          }}
          rightIcon={<Trash size={20} weight="bold" color={p.ink} />}
          rightLabel="Xóa đoạn chat"
          onToggleMenu={() => handleDeleteSession(activeSession.id)}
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
            if (stickToBottomRef.current) {
              scrollRef.current?.scrollToEnd({ animated: false });
            }
          }}
          contentContainerStyle={[
            styles.threadContent,
            { paddingTop: 122 + insets.top },
          ]}
        >
          <Feedback task={task} />

          <View style={styles.datePill}>
            <Text style={[styles.datePillText, { color: p.muted }]}>
              {`Bạn đang trò chuyện với ${activeSession.personaName}`}
            </Text>
          </View>

          {mappedMessages.map((message, index) => {
            const prev = index > 0 ? mappedMessages[index - 1] : null;
            const next =
              index < mappedMessages.length - 1
                ? mappedMessages[index + 1]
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
            const isMe = message.senderId === 'me';

            return (
              <View key={message.id}>
                {showMilestone && (
                  <Text style={[styles.dateMilestone, { color: p.muted }]}>
                    {formatChatMilestone(message.createdAt)}
                  </Text>
                )}
                <MessageBubble
                  message={message}
                  isMe={isMe}
                  otherName={activeSession.personaName}
                  showPeerAvatar={!isMe && !peerSameAsNext}
                  clusterPosition={clusterPosition}
                  tightBottom={sameAsNext}
                  showStatus={isMe && message.id === lastOwnMessageId}
                  showExactTime={activeTimeId === message.id}
                  seen={false}
                  onToggleTime={id =>
                    setActiveTimeId(cur => (cur === id ? null : id))
                  }
                />
              </View>
            );
          })}

          {aiTyping && (
            <View style={styles.typingRow}>
              <TypingIndicatorBubble
                accessibilityLabel={`${activeSession.personaName} đang nhập tin nhắn`}
              />
            </View>
          )}
        </ScrollView>

        <ChatComposer
          draft={draft}
          catalogOpen={false}
          catalogBusy={false}
          taskBusy={task.busy || aiTyping}
          hasFailed={false}
          onChangeDraft={setDraft}
          onSend={handleSend}
          bottomInset={keyboardHeight > 0 ? 0 : insets.bottom}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={styles.listHeader}>
        {onBack && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={onBack}
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: cardBg },
              pressed && styles.pressed,
            ]}
          >
            <ArrowLeft size={20} weight="bold" color={p.ink} />
          </Pressable>
        )}
        <View style={styles.listTitleCol}>
          <Text style={[styles.pageTitle, { color: p.ink }]}>
            Phòng luyện tập AI
          </Text>
          <Text style={[styles.pageSub, { color: mutedFg }]}>
            AI giả lập · Mở đoạn chat & lưu ngay trong Kết nối
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        <Feedback task={task} />

        {loadingList && personas.length === 0 ? (
          <ActivityIndicator
            color={p.primary}
            style={{ paddingVertical: 32 }}
          />
        ) : (
          <View style={styles.personaList}>
            {personas.map(persona => {
              const existing = sessions.find(s => s.personaId === persona.id);
              const accent = personaAccent(persona.id);
              const initial = persona.name.slice(0, 1).toUpperCase() || 'A';
              const lastMsg = existing?.messages.at(-1);
              const lastPreview = lastMsg
                ? lastMsg.kind === 'sticker'
                  ? 'Đã gửi một sticker'
                  : lastMsg.kind === 'gif'
                    ? 'Đã gửi một GIF'
                    : lastMsg.text
                : `"${persona.opener}"`;

              return (
                <View
                  key={persona.id}
                  style={[styles.personaCard, { backgroundColor: cardBg }]}
                >
                  <View style={styles.personaTop}>
                    <View style={[styles.avatarLg, { backgroundColor: accent }]}>
                      <Text style={styles.avatarInitialLg}>{initial}</Text>
                    </View>
                    <View style={styles.personaMeta}>
                      <View style={styles.nameRow}>
                        <Text
                          numberOfLines={1}
                          style={[styles.personaName, { color: p.ink }]}
                        >
                          {persona.name}
                        </Text>
                        <View
                          style={[styles.aiBadge, { backgroundColor: inputBg }]}
                        >
                          <Sparkle size={10} weight="fill" color={p.primary} />
                          <Text
                            style={[styles.aiBadgeText, { color: p.primary }]}
                          >
                            AI
                          </Text>
                        </View>
                      </View>
                      <Text
                        numberOfLines={2}
                        style={[styles.personaRole, { color: mutedFg }]}
                      >
                        {persona.role}
                      </Text>
                    </View>
                  </View>

                  <Text
                    numberOfLines={2}
                    style={[styles.personaPreview, { color: p.ink }]}
                  >
                    {lastPreview}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      existing
                        ? `Tiếp tục trò chuyện với ${persona.name}`
                        : `Luyện tập với ${persona.name}`
                    }
                    disabled={task.busy}
                    onPress={() => openOrStartPersona(persona.id)}
                    style={({ pressed }) => [
                      styles.ctaBtn,
                      { backgroundColor: p.primary },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.ctaText, { color: p.onPrimary }]}>
                      {existing
                        ? `Tiếp tục với ${persona.name}`
                        : `Luyện tập với ${persona.name}`}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  listTitleCol: {
    flex: 1,
    gap: 2,
  },
  pageTitle: {
    fontFamily: fonts.strong,
    fontSize: 20,
    lineHeight: 26,
  },
  pageSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 14,
  },
  personaList: {
    gap: 14,
  },
  personaCard: {
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  personaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarLg: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialLg: {
    fontFamily: fonts.strong,
    fontSize: 20,
    color: '#FFFFFF',
  },
  personaMeta: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  personaName: {
    fontFamily: fonts.strong,
    fontSize: 16,
    flexShrink: 1,
  },
  personaRole: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  personaPreview: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.9,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  aiBadgeText: {
    fontFamily: fonts.strong,
    fontSize: 10.5,
  },
  ctaBtn: {
    minHeight: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  ctaText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  timeline: {
    flex: 1,
  },
  threadContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 122,
    paddingBottom: 14,
  },
  datePill: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 4,
  },
  datePillText: {
    fontFamily: fonts.body,
    fontSize: 12,
    textAlign: 'center',
  },
  dateMilestone: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    paddingVertical: 10,
  },
  typingRow: {
    marginTop: 6,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});
