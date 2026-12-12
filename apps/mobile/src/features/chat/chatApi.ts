import { Api, loadAllMessages, type Message } from '../../shared/api';
import type { PendingMessage } from './state/chatReducer';

export interface ChatCatalog {
  gifs: string[];
  stickers: string[];
}

export function getChatCatalog(api: Api) {
  return api.request<ChatCatalog>('/v1/chat/catalog');
}

export function getMatchMessages(api: Api, matchId: string) {
  return loadAllMessages(api, matchId);
}

export function sendMatchMessage(
  api: Api,
  matchId: string,
  body: PendingMessage,
) {
  return api.request<Message>(
    `/v1/matches/${encodeURIComponent(matchId)}/messages`,
    'POST',
    body,
  );
}

export function markMatchRead(
  api: Api,
  matchId: string,
  messageId?: string,
) {
  return api.request<{ read: boolean }>(
    `/v1/matches/${encodeURIComponent(matchId)}/read`,
    'POST',
    messageId ? { messageId } : {},
  );
}
