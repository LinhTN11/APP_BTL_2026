import type { Message } from '../../../shared/api';

export interface ChatMediaItem {
  id: string;
  messageId: string;
  url: string;
  senderId: string;
  createdAt: string;
  sensitive: boolean;
  width?: number;
  height?: number;
}

export interface ChatLinkItem {
  id: string;
  messageId: string;
  url: string;
  domain: string;
  senderId: string;
  createdAt: string;
}

const URL_REGEX = /https?:\/\/[^\s<>"']+/gi;

export function resolveMessageImageUrl(message: Message): string {
  if (typeof message.payload?.url === 'string' && message.payload.url) {
    return message.payload.url;
  }
  if (typeof message.payload?.mediaId === 'string' && message.payload.mediaId) {
    return `/v1/media/${message.payload.mediaId}/content`;
  }
  return '';
}

export function getMessengerImageSize(
  dimensions: { width?: number; height?: number },
  windowWidth: number,
  maxMediaHeight?: number,
): { width: number; height: number } {
  const maxWidth = Math.min(240, Math.max(160, Math.round(windowWidth * 0.66)));
  const maxHeight = maxMediaHeight
    ? Math.max(96, Math.min(300, maxMediaHeight))
    : 300;
  const rawAspect =
    dimensions.width &&
    dimensions.height &&
    dimensions.width > 0 &&
    dimensions.height > 0 &&
    Number.isFinite(dimensions.width) &&
    Number.isFinite(dimensions.height)
      ? dimensions.width / dimensions.height
      : 4 / 3;
  const aspect = Math.min(1.9, Math.max(0.52, rawAspect));

  let width = maxWidth;
  let height = Math.round(width / aspect);
  if (height > maxHeight) {
    height = maxHeight;
    width = Math.round(height * aspect);
  }
  const minW = Math.min(136, maxWidth);
  const minH = Math.min(110, maxHeight);
  if (width < minW) {
    width = minW;
    height = Math.min(maxHeight, Math.round(width / aspect));
  }
  if (height < minH) {
    height = minH;
    width = Math.min(maxWidth, Math.round(height * aspect));
  }
  return { width, height };
}

export function formatChatMilestone(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const now = new Date();
  const time = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return `Hôm nay ${time}`;
  }
  return `${date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  })} ${time}`;
}

export function normalizeSearchText(value: string): string {
  return value
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function getDomain(rawUrl: string): string {
  const match = rawUrl.match(/^https?:\/\/(?:www\.)?([^/?#:]+)/i);
  return match ? match[1].toLowerCase() : rawUrl;
}

function readPositiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

/** Extracts shared images and links from chronological messages (returns newest-first). */
export function extractChatSharedItems(messages: Message[]): {
  media: ChatMediaItem[];
  links: ChatLinkItem[];
} {
  const media: ChatMediaItem[] = [];
  const links: ChatLinkItem[] = [];

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg.kind === 'image') {
      const url = resolveMessageImageUrl(msg);
      if (url) {
        media.push({
          id: msg.id,
          messageId: msg.id,
          url,
          senderId: msg.senderId,
          createdAt: msg.createdAt,
          sensitive: msg.payload?.sensitive === true,
          width: readPositiveNumber(msg.payload?.width),
          height: readPositiveNumber(msg.payload?.height),
        });
      }
      continue;
    }

    if (msg.kind === 'text' && typeof msg.text === 'string' && msg.text) {
      const matches = msg.text.match(URL_REGEX);
      if (matches) {
        matches.forEach((raw, idx) => {
          const url = raw.replace(/[.,!?;:)]+$/, '');
          if (!url) {
            return;
          }
          links.push({
            id: `${msg.id}:link:${idx}`,
            messageId: msg.id,
            url,
            domain: getDomain(url),
            senderId: msg.senderId,
            createdAt: msg.createdAt,
          });
        });
      }
    }
  }

  return { media, links };
}
