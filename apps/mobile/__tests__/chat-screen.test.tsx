import React from 'react';
import { Alert, Image, Text, TextInput } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { Api, ApiError, type Match, type Message } from '../src/shared/api';
import Chat from '../src/features/chat/Chat';
import { buildGoogleCalendarUrl } from '../src/features/dates/datesApi';
import { Button } from '../src/shared/ui';
import { currentLocation } from '../src/shared/services/location';
import type { PendingMessage } from '../src/features/chat/state/chatReducer';

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
jest.mock('../src/shared/services/location', () => ({ currentLocation: jest.fn() }));
const match: Match = { id: 'pair', otherUser: { id: 'B', displayName: 'B' }, status: 'active', createdAt: '2026-11-03T00:00:00Z' };
const message = (id: string): Message => ({ id, matchId: match.id, senderId: 'A', clientMessageId: id, kind: 'text', text: id, createdAt: '2026-11-03T00:00:00Z' });
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
let tree: ReactTestRenderer;
afterEach(() => { act(() => tree?.unmount()); jest.restoreAllMocks(); jest.clearAllMocks(); });
const button = (label: string) => {
  const fromButton = tree.root
    .findAllByType(Button)
    .find(node => node.props.label === label);
  if (fromButton) {
    return fromButton;
  }
  return tree.root.findAll(
    node =>
      node.props?.accessibilityLabel === label &&
      typeof node.props?.onPress === 'function',
  )[0]!;
};
async function mount(request: jest.Mock, onMessages = jest.fn(), onEnded = jest.fn(), setFailed = jest.fn()) {
  await act(async () => {
    tree = renderer.create(<Chat api={{ request } as unknown as Api} match={match} userId="A" messages={[]} draft="hello" setDraft={jest.fn()} onMessages={onMessages} onEnded={onEnded} onBack={jest.fn()} failed={null} setFailed={setFailed} />);
  });
}

test('opening and refreshing chat follow history cursors and mark the latest message read', async () => {
  const request = jest.fn(async (path: string, method?: string) => {
    if (path === '/v1/me/safety-keywords') {
      return { data: [] };
    }
    if (path.includes('/read') && method === 'POST') {
      return { data: { read: true } };
    }
    return path.includes('cursor=')
      ? { data: [message('latest')], meta: { nextCursor: null } }
      : { data: [message('oldest')], meta: { nextCursor: 'page-2' } };
  });
  const onMessages = jest.fn();
  await mount(request, onMessages);
  expect(request).toHaveBeenCalledWith('/v1/matches/pair/messages?limit=50&cursor=page-2');
  expect(request).toHaveBeenCalledWith('/v1/matches/pair/read', 'POST', { messageId: 'latest' });
  expect(onMessages).toHaveBeenLastCalledWith([message('oldest'), message('latest')]);
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  const infoText = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(infoText).not.toContain('Tải lại tin nhắn');
  expect(infoText).not.toContain('Tải lại');
  const threadCalls = request.mock.calls.filter(
    ([path]) => path !== '/v1/me/safety-keywords',
  );
  expect(threadCalls).toHaveLength(3);
});

test('unavailable GIF provider is shown without sending a pretend message', async () => {
  const request = jest.fn(async (path: string, method?: string) => {
    if (path === '/v1/matches/pair/messages?limit=50' && method !== 'POST') {
      return { data: [], meta: { nextCursor: null } };
    }
    if (path === '/v1/chat/catalog' && method !== 'POST') {
      throw new ApiError(503, 'PROVIDER_UNAVAILABLE', 'GIF/sticker provider unavailable');
    }
    throw new Error(path);
  });
  await mount(request);
  await act(async () => {
    await button('GIF / sticker').props.onPress();
  });
  const text = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(text).toContain('GIF/sticker provider unavailable');
  expect(request).toHaveBeenCalledWith('/v1/chat/catalog');
  expect(
    request.mock.calls.some(([, method]) => method === 'POST'),
  ).toBe(false);
});

test.each([[403, 'MATCH_INACTIVE'], [404, 'NOT_FOUND']] as const)('REST history access loss (%s %s) closes and purges the conversation', async (status, code) => {
  const onEnded = jest.fn();
  const onMessages = jest.fn();
  await mount(jest.fn().mockRejectedValue(new ApiError(status, code, 'access revoked')), onMessages, onEnded);
  expect(onEnded).toHaveBeenCalledTimes(1);
  expect(onMessages).not.toHaveBeenCalled();
});

test('REST send access loss closes the conversation without retaining a retry', async () => {
  const request = jest.fn((_path: string, method?: string) => method === 'POST'
    ? Promise.reject(new ApiError(403, 'MATCH_INACTIVE', 'access revoked')) : Promise.resolve({ data: [] }));
  const onEnded = jest.fn();
  const setFailed = jest.fn();
  await mount(request, jest.fn(), onEnded, setFailed);
  await act(async () => { await button('Gửi tin nhắn').props.onPress(); });
  expect(onEnded).toHaveBeenCalledTimes(1);
  expect(setFailed).toHaveBeenLastCalledWith(null);
});

test('GPS finishing after leaving chat cannot send a location message', async () => {
  const gps = deferred<{ latitude: number; longitude: number }>();
  jest.mocked(currentLocation).mockReturnValue(gps.promise);
  const alert = jest.spyOn(Alert, 'alert');
  const request = jest.fn().mockResolvedValue({ data: [] });
  await mount(request);
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  let completion!: Promise<void>;
  act(() => { completion = button('Chia sẻ vị trí của tôi · GPS / xem trước').props.onPress(); });
  act(() => tree.unmount());
  await act(async () => { gps.resolve({ latitude: 10, longitude: 106 }); await completion; });
  expect(alert).not.toHaveBeenCalled();
  expect(request.mock.calls.filter(call => call[1] === 'POST')).toHaveLength(0);
});

test('sharing location sends immediately without confirmation alert', async () => {
  jest.mocked(currentLocation).mockResolvedValue({ latitude: 10, longitude: 106 });
  const alert = jest.spyOn(Alert, 'alert');
  const request = jest.fn(async (path: string, method?: string, body?: PendingMessage) => {
    if (method === 'POST' && body) {
      return {
        data: {
          id: 'loc-sent',
          matchId: match.id,
          senderId: 'A',
          clientMessageId: body.clientMessageId,
          kind: body.kind,
          payload: body.payload,
          createdAt: '2026-11-03T10:00:00Z',
        },
      };
    }
    return { data: [] };
  });
  await mount(request);
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  await act(async () => { await button('Chia sẻ vị trí của tôi · GPS / xem trước').props.onPress(); });
  expect(alert).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledWith(
    '/v1/matches/pair/messages',
    'POST',
    expect.objectContaining({
      kind: 'location',
      payload: { latitude: 10, longitude: 106 },
    }),
  );
});

test('location share cannot overwrite an unresolved text retry', async () => {
  jest.mocked(currentLocation).mockResolvedValue({ latitude: 10, longitude: 106 });
  const alert = jest.spyOn(Alert, 'alert');
  const request = jest.fn((_path: string, method?: string, _body?: PendingMessage) => method === 'POST'
    ? Promise.reject(new Error('lost response')) : Promise.resolve({ data: [] }));
  await mount(request);
  await act(async () => { await button('Gửi tin nhắn').props.onPress(); });
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  await act(async () => { await button('Chia sẻ vị trí của tôi · GPS / xem trước').props.onPress(); });
  expect(alert).not.toHaveBeenCalled();
  expect(request.mock.calls.filter(call => call[1] === 'POST')).toHaveLength(1);
});

test('long chat history paginates older messages on demand and builds Google Calendar links', async () => {
  const many = Array.from({ length: 35 }, (_, idx) => message(`msg-${idx + 1}`));
  const request = jest.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } });
  await act(async () => {
    tree = renderer.create(
      <Chat
        api={{ request } as unknown as Api}
        match={match}
        userId="A"
        messages={many}
        draft=""
        setDraft={jest.fn()}
        onMessages={jest.fn()}
        onEnded={jest.fn()}
        onBack={jest.fn()}
        failed={null}
        setFailed={jest.fn()}
      />,
    );
  });
  const loadOlderBtn = button('Tải thêm 5 tin nhắn cũ (còn 5)');
  expect(loadOlderBtn).toBeDefined();
  act(() => {
    loadOlderBtn.props.onPress();
  });
  expect(
    tree.root
      .findAllByType(Button)
      .find(node => String(node.props.label).includes('tin nhắn cũ')),
  ).toBeUndefined();

  const url = buildGoogleCalendarUrl({
    id: 'p1',
    matchId: 'pair',
    proposerId: 'A',
    title: 'Cà phê tối',
    scheduledAt: '2026-12-25T12:00:00.000Z',
    durationMinutes: 90,
    timezone: 'Asia/Ho_Chi_Minh',
    locationName: 'Quận 1',
    notes: 'Gặp lúc 7h tối',
    status: 'accepted',
    createdAt: '2026-12-23T00:00:00.000Z',
    updatedAt: '2026-12-23T00:00:00.000Z',
  });
  expect(url).toContain('https://calendar.google.com/calendar/render?action=TEMPLATE');
  expect(url).toContain('dates=20261225T120000Z/20261225T133000Z');
  expect(url).toContain('location=Qu%E1%BA%ADn%201');
});

test('3-dots menu opens dedicated Tribby ChatInfoScreen and sub-screens for media and search', async () => {
  const messages: Message[] = [
    {
      id: 'm-1',
      matchId: match.id,
      senderId: 'B',
      clientMessageId: 'c-1',
      kind: 'text',
      text: 'Hẹn cà phê nhé',
      createdAt: '2026-11-03T10:00:00Z',
    },
    {
      id: 'm-2',
      matchId: match.id,
      senderId: 'B',
      clientMessageId: 'c-2',
      kind: 'image',
      payload: { url: '/v1/media/photo-1/content', sensitive: false },
      createdAt: '2026-11-03T10:05:00Z',
    },
    {
      id: 'm-3',
      matchId: match.id,
      senderId: 'A',
      clientMessageId: 'c-3',
      kind: 'text',
      text: 'Xem thêm tại https://example.com/place',
      createdAt: '2026-11-03T10:06:00Z',
    },
  ];
  const request = jest.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } });
  const mediaSource = (url: string) => ({ uri: `http://127.0.0.1:3000${url}` });
  await act(async () => {
    tree = renderer.create(
      <Chat
        api={{ request, mediaSource } as unknown as Api}
        match={match}
        userId="A"
        messages={messages}
        draft=""
        setDraft={jest.fn()}
        onMessages={jest.fn()}
        onEnded={jest.fn()}
        onBack={jest.fn()}
        failed={null}
        setFailed={jest.fn()}
      />,
    );
  });

  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  let allText = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(allText).toContain('Thông tin về đoạn chat');
  expect(allText).toContain('Quyền riêng tư & An toàn');
  expect(
    tree.root
      .findAllByType(Button)
      .find(node => node.props.label === 'Gửi tin nhắn'),
  ).toBeUndefined();

  // Navigate to media & links gallery
  act(() => button('Xem tất cả ảnh và liên kết').props.onPress());
  allText = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(allText).toContain('Ảnh và liên kết');
  expect(allText).toContain('Ảnh (1)');
  expect(allText).toContain('Liên kết (1)');

  // Back to ChatInfoScreen, then open Search
  act(() => button('Quay lại').props.onPress());
  act(() => button('Tìm kiếm trong đoạn chat').props.onPress());
  const searchInput = tree.root.findByType(TextInput);
  act(() => searchInput.props.onChangeText('ca phe'));
  const flattenText = (value: unknown): string => {
    if (typeof value === 'string' || typeof value === 'number') {
      return String(value);
    }
    if (Array.isArray(value)) {
      return value.map(flattenText).join('');
    }
    if (value && typeof value === 'object' && 'props' in value) {
      return flattenText((value as { props?: { children?: unknown } }).props?.children);
    }
    return '';
  };
  allText = tree.root
    .findAllByType(Text)
    .map(node => flattenText(node.props.children))
    .join(' ');
  expect(allText).toContain('Tìm thấy 1 kết quả');
  expect(allText).toContain('Hẹn cà phê nhé');

  // Back to ChatInfoScreen, then back to chat
  act(() => button('Quay lại').props.onPress());
  act(() => button('Quay lại').props.onPress());
  expect(
    tree.root
      .findAllByType(Button)
      .find(node => node.props.label === 'Gửi tin nhắn'),
  ).toBeDefined();
});

test('normal chat images render unblurred and open fullscreen viewer; sensitive images blur until tapped', async () => {
  const messages: Message[] = [
    {
      id: 'img-1',
      matchId: match.id,
      senderId: 'B',
      clientMessageId: 'c-img-1',
      kind: 'image',
      payload: { url: '/v1/media/normal/content', sensitive: false },
      createdAt: '2026-11-03T10:00:00Z',
    },
    {
      id: 'img-2',
      matchId: match.id,
      senderId: 'B',
      clientMessageId: 'c-img-2',
      kind: 'image',
      payload: { url: '/v1/media/flagged/content', sensitive: true },
      createdAt: '2026-11-03T10:01:00Z',
    },
  ];
  const request = jest.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } });
  const mediaSource = (url: string) => ({ uri: `http://127.0.0.1:3000${url}` });
  await act(async () => {
    tree = renderer.create(
      <Chat
        api={{ request, mediaSource } as unknown as Api}
        match={match}
        userId="A"
        messages={messages}
        draft=""
        setDraft={jest.fn()}
        onMessages={jest.fn()}
        onEnded={jest.fn()}
        onBack={jest.fn()}
        failed={null}
        setFailed={jest.fn()}
      />,
    );
  });

  const images = tree.root
    .findAllByType(Image)
    .filter(img => img.props.accessibilityLabel === 'Ảnh trong cuộc trò chuyện');
  expect(images).toHaveLength(2);
  expect(images[0].props.blurRadius).toBe(0);
  expect(images[1].props.blurRadius).toBe(18);

  // Tap normal image -> opens Tribby fullscreen viewer with counter
  act(() => button('Phóng to ảnh trong cuộc trò chuyện').props.onPress());
  const viewerText = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(viewerText).toContain('1/2');
  expect(button('Đóng xem ảnh')).toBeDefined();

  // Close viewer
  act(() => button('Đóng xem ảnh').props.onPress());
  expect(
    tree.root.findAll(
      node =>
        node.props?.accessibilityLabel === 'Đóng xem ảnh' &&
        typeof node.props?.onPress === 'function',
    ),
  ).toHaveLength(0);

  // Tap sensitive image once -> reveals it (unblurs)
  act(() => button('Nhấn để hiển thị ảnh đang được làm mờ').props.onPress());
  const afterReveal = tree.root
    .findAllByType(Image)
    .filter(img => img.props.accessibilityLabel === 'Ảnh trong cuộc trò chuyện');
  expect(afterReveal[1].props.blurRadius).toBe(0);
});

test('inline sticker button opens Messenger docked tray with emoji insert/backspace and expand toggle', async () => {
  const request = jest.fn(async (path: string) => {
    if (path === '/v1/chat/catalog') {
      return {
        data: {
          provider: 'google-noto-emoji',
          mode: 'real',
          gifs: ['hello'],
          stickers: ['heart'],
          items: [
            {
              id: 'heart',
              codepoint: '2764',
              label: 'Trái tim đỏ',
              category: 'Yêu thương',
              kind: 'sticker',
              url: 'https://example.com/heart.webp',
              previewUrl: 'https://example.com/heart.webp',
              lottieUrl: '',
              tags: ['tim'],
            },
          ],
        },
      };
    }
    return { data: [], meta: { nextCursor: null } };
  });
  let currentDraft = 'Hi ';
  const setDraft = jest.fn((value: string) => {
    currentDraft = value;
  });

  await act(async () => {
    tree = renderer.create(
      <Chat
        api={{ request } as unknown as Api}
        match={match}
        userId="A"
        messages={[]}
        draft={currentDraft}
        setDraft={setDraft}
        onMessages={jest.fn()}
        onEnded={jest.fn()}
        onBack={jest.fn()}
        failed={null}
        setFailed={jest.fn()}
      />,
    );
  });

  // Open docked sticker tray from inline button inside input pill
  await act(async () => {
    await button('GIF / sticker').props.onPress();
  });
  expect(button('Mở rộng bảng sticker')).toBeDefined();

  // Switch to emoji tab, insert emoji, then backspace
  act(() => button('Biểu tượng cảm xúc').props.onPress());
  act(() => button('Chèn 😀').props.onPress());
  expect(setDraft).toHaveBeenLastCalledWith('Hi 😀');

  act(() => button('Xóa ký tự').props.onPress());
  expect(setDraft).toHaveBeenLastCalledWith('Hi');

  // Expand then collapse via drag handle tap
  act(() => button('Mở rộng bảng sticker').props.onPress());
  expect(button('Thu gọn bảng sticker')).toBeDefined();
  act(() => button('Thu gọn bảng sticker').props.onPress());
  expect(button('Mở rộng bảng sticker')).toBeDefined();

  // Close tray
  act(() => button('Đóng bảng sticker').props.onPress());
  expect(
    tree.root.findAll(
      node =>
        node.props?.accessibilityLabel === 'Đóng bảng sticker' &&
        typeof node.props?.onPress === 'function',
    ),
  ).toHaveLength(0);
});

test('sticker and GIF bubbles hide text captions, and location messages open Tribby LocationMapScreen', async () => {
  const messages: Message[] = [
    {
      id: 'st-1',
      matchId: match.id,
      senderId: 'A',
      clientMessageId: 'c-st-1',
      kind: 'sticker',
      payload: {
        catalogId: 'smirk',
        label: 'smirk',
        previewUrl: 'https://example.com/smirk.webp',
      },
      createdAt: '2026-11-03T10:00:00Z',
    },
    {
      id: 'loc-1',
      matchId: match.id,
      senderId: 'B',
      clientMessageId: 'c-loc-1',
      kind: 'location',
      payload: { latitude: 21.0285, longitude: 105.8542 },
      createdAt: '2026-11-03T10:05:00Z',
    },
  ];
  const request = jest.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } });
  await act(async () => {
    tree = renderer.create(
      <Chat
        api={{ request } as unknown as Api}
        match={match}
        userId="A"
        messages={messages}
        draft=""
        setDraft={jest.fn()}
        onMessages={jest.fn()}
        onEnded={jest.fn()}
        onBack={jest.fn()}
        failed={null}
        setFailed={jest.fn()}
      />,
    );
  });

  const allText = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(allText).not.toContain('smirk');
  expect(allText).toContain('VỊ TRÍ ĐÃ GHIM');

  // Open fullscreen interactive map from location card
  act(() => button('Mở bản đồ vị trí đã ghim').props.onPress());
  const mapText = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(mapText).toContain('XEM ĐƯỜNG ĐI');

  // Close map and check '+' menu has Vị trí directly
  act(() => button('Quay lại đoạn chat').props.onPress());
  act(() => button('Thêm tiện ích').props.onPress());
  expect(button('Vị trí')).toBeDefined();
});
