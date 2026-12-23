import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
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
  const [chat, dispatch] = useReducer(chatReducer, userId, freshChatState);

  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const alive = useRef(true);
  const endedMatchIds = useRef(new Set<string>());

  const loadMatches = useCallback(async () => {
    try {
      const result = await getActiveMatches(api);
      // An older REST snapshot must not undo a lifecycle event already received.
      const available = result.filter(
        match => !endedMatchIds.current.has(match.id),
      );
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
      endedMatchIds.current.add(matchId);
      dispatch({ type: 'ended', sessionKey: userId, matchId });
      setMatches(previous => previous.filter(match => match.id !== matchId));
      setCelebratedMatch(previous =>
        previous?.id === matchId ? null : previous,
      );
      if (activeRef.current?.id === matchId) {
        // The socket callback and Firestore listener can report the same end before React renders.
        activeRef.current = null;
        onClearActive();
        Alert.alert(
          'Kết nối đã kết thúc',
          'Quyền đọc/gửi chat đã bị thu hồi.',
        );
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
          socket
            .timeout(8000)
            .emit(
              'match:subscribe',
              { matchId: match.id },
              (
                timeout: Error | null,
                ack: { ok?: boolean; error?: { message?: string } },
              ) => {
                if (alive.current && (timeout || !ack?.ok)) {
                  setSocketState(
                    timeout
                      ? 'Room chưa xác nhận; dùng Tải lại.'
                      : `Room bị từ chối: ${
                          ack?.error?.message ?? 'không còn quyền'
                        }`,
                  );
                }
              },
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
    socket.on('disconnect', () =>
      setSocketState('Realtime ngắt; đang thử lại. Có thể Tải lại REST.'),
    );
    socket.on('connect_error', () =>
      setSocketState('Chưa có realtime; có thể Tải lại REST.'),
    );
    socket.on('message:created', (message: Message) =>
      onMessages(message.matchId, [message]),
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
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void sync();
      }
    });
    return () => {
      disposed = true;
      clearTimeout(matchRefresh);
      appState.remove();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [api, ended, onMessages, saved, loadMatches]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      return;
    }
    for (const match of matches.filter(item => item.status === 'active')) {
      socket
        .timeout(8000)
        .emit(
          'match:subscribe',
          { matchId: match.id },
          (error: Error | null, ack: { ok?: boolean }) => {
            if (alive.current && (error || !ack?.ok)) {
              setSocketState('Chưa vào được room. Thử tải lại kết nối.');
            }
          },
        );
    }
  }, [matches]);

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
    socket
      .timeout(8000)
      .emit(
        'match:subscribe',
        { matchId: active.id },
        (error: Error | null, ack: { ok?: boolean }) => {
          if (alive.current && (error || !ack?.ok)) {
            setSocketState('Chưa vào được room. Thử tải lại kết nối.');
          }
        },
      );
  }, [active]);

  const isEnded = (matchId: string) => endedMatchIds.current.has(matchId);

  return {
    matches,
    matchesLoaded,
    matchesError,
    celebratedMatch,
    setCelebratedMatch,
    socketState,
    chat,
    dispatch,
    loadMatches,
    onMessages,
    ended,
    isEnded,
  };
}
