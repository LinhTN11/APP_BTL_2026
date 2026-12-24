import {
  Api,
  loadAllMessages,
  loadAllMessagesWithMeta,
  type Message,
} from '../../shared/api';
import type { PendingMessage } from './state/chatReducer';

export interface CatalogItem {
  id: string;
  codepoint: string;
  label: string;
  category: string;
  kind: 'gif' | 'sticker';
  url: string;
  previewUrl: string;
  staticPreviewUrl?: string;
  lottieUrl: string;
  tags?: string[];
}

export interface ChatCatalog {
  gifs: string[];
  stickers: string[];
  items?: CatalogItem[];
  provider?: string;
  mode?: string;
}

export function getChatCatalog(api: Api, query?: string) {
  const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  return api.request<ChatCatalog>(`/v1/chat/catalog${qs}`);
}

export function getMatchMessages(api: Api, matchId: string) {
  return loadAllMessages(api, matchId);
}

export function getMatchMessagesWithMeta(api: Api, matchId: string) {
  return loadAllMessagesWithMeta(api, matchId);
}

export function getMatchMessagesPage(
  api: Api,
  matchId: string,
  cursor?: string | null,
  limit = 30,
) {
  const qs = cursor
    ? `limit=${limit}&cursor=${encodeURIComponent(cursor)}`
    : `limit=${limit}`;
  return api.request<Message[]>(
    `/v1/matches/${encodeURIComponent(matchId)}/messages?${qs}`,
  );
}

export function uploadMatchImage(
  api: Api,
  matchId: string,
  form: FormData,
) {
  return api.request<{ id: string; kind: 'image'; url: string }>(
    `/v1/matches/${encodeURIComponent(matchId)}/media`,
    'POST',
    form,
  );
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

export function flagMatchMediaMessage(
  api: Api,
  matchId: string,
  messageId: string,
) {
  return api.request<Message>(
    `/v1/matches/${encodeURIComponent(matchId)}/messages/${encodeURIComponent(messageId)}/flag-media`,
    'POST',
  );
}
