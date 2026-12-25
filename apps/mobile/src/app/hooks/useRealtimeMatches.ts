import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { getMatchMessages } from '../../features/chat/chatApi';
import { chatReducer, freshChatState } from '../../features/chat/state/chatReducer';
import { getActiveMatches } from '../../features/matches/matchesApi';
import { Api, readableError, type Match, type Message } from '../../shared/api';
import type { SavedSession } from '../../shared/services/session';
import type { Task } from '../../shared/ui';

export function useRealtimeMatches({
  api,
  saved,
  task,
  active,
  onClearActive,
}: {
  api: Api;
  saved: SavedSession;
  task: Task;
  active: Match | null;
  onClearActive: () => void;
}) {
  const userId = saved.session.user.id;
  const [matches, setMatches] = useState<Match[]>([]);
  const [matchesLoaded, setMatchesLoaded] = useState(false);
  const [matchesError, setMatchesError] = useState('');
  const [celebratedMatch, setCelebratedMatch] = useState<Match | null>(null);
  const [socketState, setSocketState] = useState('Đang kết nối…');
  const [typingByMatch, setTypingByMatch] = useState<Record<string, boolean>>(
    {},
  );
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const [chat, dispatch] = useReducer(chatReducer, userId, freshChatState);

  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const alive = useRef(true);
  const lifecycleEpoch = useRef(0);
  const endedMatchIds = useRef(new Set<string>());
  const endedAtEpoch = useRef(new Map<string, number>());
  const subscribedMatchIds = useRef(new Set<string>());

  const subscribeMatch = useCallback(
    (
      socket: ReturnType<typeof io>,
      matchId: string,
      failureMessage: (
        timeout: Error | null,
        ack?: { ok?: boolean; error?: { message?: string } },
      ) => string,
    ) => {
      if (subscribedMatchIds.current.has(matchId)) {
        return;
      }
      subscribedMatchIds.current.add(matchId);
      socket
        .timeout(8000)
        .emit(
          'match:subscribe',
          { matchId },
          (
            timeout: Error | null,
            ack: { ok?: boolean; error?: { message?: string } },
          ) => {
            if (timeout || !ack?.ok) {
              subscribedMatchIds.current.delete(matchId);
              if (alive.current) {
                setSocketState(failureMessage(timeout, ack));
              }
            }
          },
        );
    },
    [],
  );

  const loadMatches = useCallback(async () => {
    const startEpoch = lifecycleEpoch.current;
    try {
      const result = await getActiveMatches(api);
      // An older REST snapshot must not undo a lifecycle event already received,
      // while a fresh fetch after unblocking may restore an ended match.
      const available = result.filter(match => {
        const endEpoch = endedAtEpoch.current.get(match.id);
        if (endEpoch === undefined) {
          return true;
        }
        if (startEpoch < endEpoch) {
          return false;
        }
        endedAtEpoch.current.delete(match.id);
        endedMatchIds.current.delete(match.id);
        return true;
      });
      if (alive.current) {
        setMatches(available);
        setMatchesLoaded(true);
        setMatchesError('');
      }
      return available;
    } catch (error) {
      if (alive.current) {
        setMatchesError(readableError(error));
      }
      throw error;
    }
  }, [api]);

  const onMessages = useCallback(
    (matchId: string, messages: Message[]) => {
      if (alive.current) {
        dispatch({ type: 'messages', sessionKey: userId, matchId, messages });
        const latest = messages.at(-1);
        if (latest) {
          setMatches(previous =>
            previous.map(match =>
              match.id === matchId
                ? {
                    ...match,
                    lastMessage: {
                      id: latest.id,
                      kind: latest.kind,
                      ...(typeof latest.text === 'string'
                        ? { text: latest.text }
                        : {}),
                      senderId: latest.senderId,
                      createdAt: latest.createdAt,
                    },
                    hasUnread:
                      activeRef.current?.id === matchId
                        ? false
                        : latest.senderId !== userId
                          ? true
                          : match.hasUnread,
                  }
                : match,
            ),
          );
        }
      }
    },
    [userId],
  );

  const ended = useCallback(
    (matchId: string) => {
      if (!alive.current) {
        return;
      }
      lifecycleEpoch.current += 1;
      endedMatchIds.current.add(matchId);
      endedAtEpoch.current.set(matchId, lifecycleEpoch.current);
      subscribedMatchIds.current.delete(matchId);
      dispatch({ type: 'ended', sessionKey: userId, matchId });
      setMatches(previous => previous.filter(match => match.id !== matchId));
      setCelebratedMatch(previous =>
        previous?.id === matchId ? null : previous,
      );
      if (activeRef.current?.id === matchId) {
        // The socket callback and Firestore listener can report the same end before React renders.
        activeRef.current = null;
        onClearActive();
      }
    },
    [onClearActive, userId],
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    void task.run(async () => {
      await loadMatches();
    }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadMatches]);

  useEffect(() => {
    const socket = io(saved.baseUrl, {
      auth: { token: saved.session.token },
      transports: ['websocket'],
      reconnection: true,
    });
    socketRef.current = socket;
    const subscribed = subscribedMatchIds.current;
    const typingTimers = typingTimersRef.current;
    let syncRunning = false;
    let syncAgain = false;
    let disposed = false;
    let matchRefresh: ReturnType<typeof setTimeout> | undefined;

    const sync = async () => {
      if (disposed) {
        return;
      }
      if (syncRunning) {
        syncAgain = true;
        return;
      }
      syncRunning = true;
      setSocketState(
        socket.connected ? 'Đã kết nối realtime' : 'Đang kết nối lại…',
      );
      try {
        const result = await loadMatches();
        if (!alive.current || disposed) {
          return;
        }
        if (
          activeRef.current &&
          !result.some(
            match =>
              match.id === activeRef.current?.id && match.status === 'active',
          )
        ) {
          ended(activeRef.current.id);
        }
        for (const match of result.filter(item => item.status === 'active')) {
          subscribeMatch(socket, match.id, (timeout, ack) =>
            timeout
              ? 'Room chưa xác nhận; dùng Tải lại.'
              : `Room bị từ chối: ${
                  ack?.error?.message ?? 'không còn quyền'
                }`,
          );
        }
        if (activeRef.current) {
          const id = activeRef.current.id;
          onMessages(id, await getMatchMessages(api, id));
        }
      } catch (e) {
        if (alive.current && !disposed) {
          setSocketState(`Chưa đồng bộ: ${readableError(e)}`);
        }
      } finally {
        syncRunning = false;
        if (syncAgain && !disposed) {
          syncAgain = false;
          void sync();
        }
      }
    };

    socket.on('connect', sync);
    socket.on('disconnect', () => {
      subscribedMatchIds.current.clear();
      setSocketState('Realtime ngắt; đang thử lại. Có thể Tải lại REST.');
    });
    socket.on('connect_error', () =>
      setSocketState('Chưa có realtime; có thể Tải lại REST.'),
    );
    socket.on('message:created', (message: Message) => {
      const existingTimer = typingTimersRef.current.get(message.matchId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        typingTimersRef.current.delete(message.matchId);
      }
      setTypingByMatch(prev =>
        prev[message.matchId] ? { ...prev, [message.matchId]: false } : prev,
      );
      onMessages(message.matchId, [message]);
    });
    socket.on('message:updated', (message: Message) => {
      onMessages(message.matchId, [message]);
    });
    socket.on(
      'match:typing',
      (event: { matchId: string; userId: string; typing: boolean }) => {
        if (!alive.current || !event?.matchId || event.userId === userId) {
          return;
        }
        const prevTimer = typingTimersRef.current.get(event.matchId);
        if (prevTimer) {
          clearTimeout(prevTimer);
          typingTimersRef.current.delete(event.matchId);
        }
        setTypingByMatch(prev =>
          Boolean(prev[event.matchId]) === Boolean(event.typing)
            ? prev
            : { ...prev, [event.matchId]: Boolean(event.typing) },
        );
        if (event.typing) {
          const timer = setTimeout(() => {
            typingTimersRef.current.delete(event.matchId);
            if (alive.current) {
              setTypingByMatch(prev => ({ ...prev, [event.matchId]: false }));
            }
          }, 4000);
          typingTimersRef.current.set(event.matchId, timer);
        }
      },
    );
    socket.on('match:ended', (event: { matchId: string }) =>
      ended(event.matchId),
    );
    socket.on('match:created', () => {
      clearTimeout(matchRefresh);
      matchRefresh = setTimeout(() => {
        void sync();
      }, 120);
    });
    socket.on(
      'presence:update',
      (event: {
        userId: string;
        online: boolean;
        lastSeenAt?: string | null;
      }) => {
        if (!alive.current || !event?.userId) {
          return;
        }
        setMatches(previous =>
          previous.map(match =>
            match.otherUser.id === event.userId
              ? {
                  ...match,
                  otherUser: {
                    ...match.otherUser,
                    online: event.online,
                    ...(event.lastSeenAt !== undefined
                      ? { lastSeenAt: event.lastSeenAt }
                      : {}),
                  },
                }
              : match,
          ),
        );
      },
    );
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void sync();
      }
    });
    return () => {
      disposed = true;
      subscribed.clear();
      clearTimeout(matchRefresh);
      for (const timer of typingTimers.values()) {
        clearTimeout(timer);
      }
      typingTimers.clear();
      appState.remove();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [api, ended, onMessages, saved, loadMatches, subscribeMatch, userId]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      return;
    }
    for (const match of matches.filter(item => item.status === 'active')) {
      subscribeMatch(
        socket,
        match.id,
        () => 'Chưa vào được room. Thử tải lại kết nối.',
      );
    }
  }, [matches, subscribeMatch]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!active) {
      return;
    }
    setMatches(previous =>
      previous.map(match =>
        match.id === active.id && match.hasUnread
          ? { ...match, hasUnread: false }
          : match,
      ),
    );
    if (!socket?.connected) {
      return;
    }
    subscribeMatch(
      socket,
      active.id,
      () => 'Chưa vào được room. Thử tải lại kết nối.',
    );
  }, [active, subscribeMatch]);

  const sendTyping = useCallback((matchId: string, typing: boolean) => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      return;
    }
    socket.emit('match:typing', { matchId, typing });
  }, []);

  const isEnded = (matchId: string) => endedMatchIds.current.has(matchId);

  return {
    matches,
    matchesLoaded,
    matchesError,
    celebratedMatch,
    setCelebratedMatch,
    socketState,
    typingByMatch,
    sendTyping,
    chat,
    dispatch,
    loadMatches,
    onMessages,
    ended,
    isEnded,
  };
}
