import { useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { Api, ApiError, type Match, type Message } from '../../../shared/api';
import { currentLocation } from '../../../shared/services/location';
import type { Task } from '../../../shared/ui';
import { pickImage } from '../../profile/services/imagePicker';
import { getSafetyKeywords } from '../../safety/safetyApi';
import {
  getChatCatalog,
  getMatchMessagesWithMeta,
  markMatchRead,
  sendMatchMessage,
  uploadMatchImage,
  type ChatCatalog,
} from '../chatApi';
import { newClientMessageId, type PendingMessage } from '../state/chatReducer';

export function useChatThread({
  api,
  match,
  draft,
  setDraft,
  onMessages,
  onEnded,
  failed,
  setFailed,
  task,
}: {
  api: Api;
  match: Match;
  draft: string;
  setDraft: (value: string) => void;
  onMessages: (value: Message[]) => void;
  onEnded: () => void;
  failed: PendingMessage | null;
  setFailed: (value: PendingMessage | null) => void;
  task: Task;
}) {
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const pendingRef = useRef(failed);
  useEffect(() => {
    pendingRef.current = failed;
  }, [failed]);

  const alive = useRef(true);
  const epoch = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [catalog, setCatalog] = useState<ChatCatalog | null>(null);
  const [otherReadAt, setOtherReadAt] = useState<string | null>(null);
  const [blockedKeywords, setBlockedKeywords] = useState<string[]>([]);

  const closeRevoked = (error: unknown, requestEpoch: number) => {
    if (
      error instanceof ApiError &&
      ((error.status === 403 && error.code === 'MATCH_INACTIVE') ||
        (error.status === 404 && error.code === 'NOT_FOUND')) &&
      alive.current &&
      requestEpoch === epoch.current
    ) {
      epoch.current += 1;
      alive.current = false;
      pendingRef.current = null;
      setFailed(null);
      onEnded();
      return true;
    }
    return false;
  };

  const load = async () => {
    const requestEpoch = epoch.current;
    try {
      const { messages: history, otherReadAt: nextOtherReadAt } =
        await getMatchMessagesWithMeta(api, match.id);
      if (alive.current && requestEpoch === epoch.current) {
        setLoaded(true);
        setOtherReadAt(nextOtherReadAt);
        onMessages(history);
        const latest = history.at(-1);
        if (latest) {
          await markMatchRead(api, match.id, latest.id);
        }
      }
    } catch (error) {
      if (!closeRevoked(error, requestEpoch)) {
        throw error;
      }
    }
  };

  const loadCatalog = async (query?: string) => {
    const requestEpoch = epoch.current;
    const result = await getChatCatalog(api, query);
    if (alive.current && requestEpoch === epoch.current) {
      setCatalog(result.data);
    }
  };

  useEffect(() => {
    alive.current = true;
    setLoaded(false);
    void task.run(() => load());
    void getSafetyKeywords(api)
      .then(items => {
        if (alive.current && Array.isArray(items)) {
          setBlockedKeywords(items.map(i => i.keyword).filter(Boolean));
        }
      })
      .catch(() => {});
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void task.run(() => load());
      }
    });
    return () => {
      epoch.current += 1;
      subscription.remove();
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, match.id]);

  const send = async (body: PendingMessage) => {
    if (!alive.current) {
      return;
    }
    if (
      pendingRef.current &&
      pendingRef.current.clientMessageId !== body.clientMessageId
    ) {
      throw new Error(
        'Hãy xử lý tin nhắn chưa được xác nhận trước khi gửi tin khác.',
      );
    }
    const requestEpoch = epoch.current;
    pendingRef.current = body;
    setFailed(body);
    setSending(true);
    try {
      const result = await sendMatchMessage(api, match.id, body);
      if (alive.current && requestEpoch === epoch.current) {
        onMessages([result.data]);
        pendingRef.current = null;
        setFailed(null);
        if (body.kind === 'text' && draftRef.current.trim() === body.text) {
          setDraft('');
        }
      }
    } catch (e) {
      if (closeRevoked(e, requestEpoch)) {
        return;
      }
      if (alive.current && requestEpoch === epoch.current) {
        setFailed(body);
      }
      throw e;
    } finally {
      if (alive.current && requestEpoch === epoch.current) {
        setSending(false);
      }
    }
  };

  const shareLocation = () =>
    task.run(async () => {
      const requestEpoch = epoch.current;
      const location = await currentLocation();
      if (!alive.current || requestEpoch !== epoch.current) {
        return;
      }
      Alert.alert(
        `Gửi vị trí cho ${match.otherUser.displayName}?`,
        `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(
          5,
        )}. Người nhận có thể lưu lại tin vị trí.`,
        [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'Đồng ý gửi một lần',
            onPress: () => {
              if (!alive.current || requestEpoch !== epoch.current) {
                return;
              }
              void task.run(() =>
                send({
                  clientMessageId: newClientMessageId(),
                  kind: 'location',
                  payload: location,
                }),
              );
            },
          },
        ],
      );
    });

  const updateDraft = (value: string) => {
    draftRef.current = value;
    setDraft(value);
  };

  const sendTextDraft = () =>
    task.run(async () => {
      const text = draftRef.current.trim();
      if (!text || text.length > 2000) {
        throw new Error('Tin nhắn cần từ 1 đến 2000 ký tự.');
      }
      await send({
        clientMessageId: newClientMessageId(),
        kind: 'text',
        text,
      });
    });

  const sendImage = () =>
    task.run(async () => {
      const requestEpoch = epoch.current;
      const form = await pickImage();
      if (!form || !alive.current || requestEpoch !== epoch.current) {
        return;
      }
      const uploaded = await uploadMatchImage(api, match.id, form);
      if (!alive.current || requestEpoch !== epoch.current) {
        return;
      }
      await send({
        clientMessageId: newClientMessageId(),
        kind: 'image',
        payload: { mediaId: uploaded.data.id },
      });
    });

  const dismissFailed = () => {
    pendingRef.current = null;
    setFailed(null);
  };

  return {
    loaded,
    sending,
    catalog,
    otherReadAt,
    blockedKeywords,
    load,
    loadCatalog,
    send,
    sendImage,
    shareLocation,
    updateDraft,
    sendTextDraft,
    dismissFailed,
  };
}
