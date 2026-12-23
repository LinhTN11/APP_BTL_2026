import React from 'react';
import { Alert, Text } from 'react-native';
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
const button = (label: string) => tree.root.findAllByType(Button).find(node => node.props.label === label)!;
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
  await act(async () => { await button('Tải lại tin nhắn').props.onPress(); });
  const threadCalls = request.mock.calls.filter(
    ([path]) => path !== '/v1/me/safety-keywords',
  );
  expect(threadCalls).toHaveLength(6);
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

test('GPS finishing after leaving chat cannot open a sharing confirmation', async () => {
  const gps = deferred<{ latitude: number; longitude: number }>();
  jest.mocked(currentLocation).mockReturnValue(gps.promise);
  const alert = jest.spyOn(Alert, 'alert');
  await mount(jest.fn().mockResolvedValue({ data: [] }));
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  let completion!: Promise<void>;
  act(() => { completion = button('Chia sẻ vị trí của tôi · GPS / xem trước').props.onPress(); });
  act(() => tree.unmount());
  await act(async () => { gps.resolve({ latitude: 10, longitude: 106 }); await completion; });
  expect(alert).not.toHaveBeenCalled();
});

test('old location confirmation cannot send after leaving chat', async () => {
  jest.mocked(currentLocation).mockResolvedValue({ latitude: 10, longitude: 106 });
  const alert = jest.spyOn(Alert, 'alert');
  const request = jest.fn().mockResolvedValue({ data: [] });
  await mount(request);
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  await act(async () => { await button('Chia sẻ vị trí của tôi · GPS / xem trước').props.onPress(); });
  const confirm = alert.mock.calls[0][2]![1].onPress!;
  act(() => tree.unmount());
  await act(async () => { confirm(); });
  expect(request.mock.calls.filter(call => call[1] === 'POST')).toHaveLength(0);
});

test('location confirmation cannot overwrite an unresolved text retry', async () => {
  jest.mocked(currentLocation).mockResolvedValue({ latitude: 10, longitude: 106 });
  const alert = jest.spyOn(Alert, 'alert');
  const request = jest.fn((_path: string, method?: string, _body?: PendingMessage) => method === 'POST'
    ? Promise.reject(new Error('lost response')) : Promise.resolve({ data: [] }));
  await mount(request);
  act(() => button('Menu an toàn / chia sẻ').props.onPress());
  await act(async () => { await button('Chia sẻ vị trí của tôi · GPS / xem trước').props.onPress(); });
  const confirm = alert.mock.calls[0][2]![1].onPress!;
  await act(async () => { await button('Gửi tin nhắn').props.onPress(); });
  await act(async () => { confirm(); });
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
