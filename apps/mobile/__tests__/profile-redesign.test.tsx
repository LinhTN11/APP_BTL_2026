import React from 'react';
import { Modal, Text, TextInput } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import type { Api, Profile } from '../src/shared/api';
import { Field } from '../src/shared/ui';
import MyProfile from '../src/features/profile/MyProfile';

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
jest.mock('../src/shared/services/location', () => ({
  currentLocation: jest.fn(),
  openLocationSettings: jest.fn(),
}));

const sampleProfile = (overrides: Partial<Profile> = {}): Profile => ({
  userId: 'u1',
  displayName: 'Ltr',
  dateOfBirth: '2004-06-15',
  age: 22,
  gender: 'male',
  bio: 'Thích cà phê và dạo phố cuối tuần',
  datingGoal: 'relationship',
  interests: ['Cà phê'],
  lifestyle: {},
  media: [
    { id: 'm1', kind: 'image', url: '/media/1', position: 0 },
    { id: 'm2', kind: 'image', url: '/media/2', position: 1 },
  ],
  ...overrides,
});

let tree: ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const pressable = (label: string) =>
  tree.root.findAll(
    node =>
      node.props?.accessibilityLabel === label &&
      typeof node.props?.onPress === 'function',
  )[0];

const allText = () =>
  tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');

test('renders tag rail pills and opens slide-up edit sheet to save height', async () => {
  const saved = sampleProfile({ advanced: { heightCm: 175 } });
  const request = jest.fn(async (path: string, method = 'GET') => {
    if (path === '/v1/me/profile' && method === 'GET') {
      return { data: sampleProfile() };
    }
    if (path === '/v1/me/profile' && method === 'PATCH') {
      return { data: saved };
    }
    throw new Error(`${method} ${path}`);
  });
  const api = {
    request,
    mediaSource: jest.fn((url: string) => ({ uri: `http://localhost${url}` })),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(
      <MyProfile
        api={api}
        onSaved={jest.fn()}
        onDirty={jest.fn()}
        onOpenPersonalization={jest.fn()}
        onOpenPremium={jest.fn()}
        onOpenSafety={jest.fn()}
      />,
    );
  });

  expect(allText()).toContain('Chiều cao');
  expect(allText()).toContain('Đang sống tại');
  expect(allText()).toContain('Ảnh của tôi');
  expect(allText()).toContain('Câu gợi ý của tôi');

  await act(async () => {
    pressable('Chiều cao').props.onPress();
  });

  const heightField = tree.root
    .findAllByType(Field)
    .find(node => node.props.label === 'Chiều cao (cm, tuỳ chọn)')!;
  act(() => heightField.props.onChangeText('175'));

  await act(async () => {
    pressable('Lưu hồ sơ').props.onPress();
  });

  const patchCall = request.mock.calls.find(
    call => call[0] === '/v1/me/profile' && call[1] === 'PATCH',
  )!;
  expect((patchCall as unknown as [string, string, Record<string, unknown>])[2]).toMatchObject({
    advanced: expect.objectContaining({ heightCm: 175 }),
  });
  expect(allText()).toContain('175 cm');
});

test('opens fullscreen preview modal and toggles collapsed/expanded detail views', async () => {
  const request = jest.fn(async (path: string) => {
    if (path === '/v1/me/profile') {
      return { data: sampleProfile() };
    }
    throw new Error(path);
  });
  const api = {
    request,
    mediaSource: jest.fn((url: string) => ({ uri: `http://localhost${url}` })),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(
      <MyProfile api={api} onSaved={jest.fn()} onDirty={jest.fn()} />,
    );
  });

  const hasPreviewModal = () =>
    tree.root
      .findAllByType(Modal)
      .some(node => node.props.visible === true);

  await act(async () => {
    pressable('Xem trước').props.onPress();
  });
  expect(hasPreviewModal()).toBe(true);
  expect(allText()).toContain('Xem trước hồ sơ');
  expect(allText()).toContain('Ltr');
  expect(allText()).toContain('22');

  await act(async () => {
    pressable('Mở rộng chi tiết hồ sơ').props.onPress();
  });
  expect(allText()).toContain('Đang tìm kiếm');
  expect(allText()).toContain('Mối quan hệ lâu dài');
  expect(allText()).toContain('Thông tin chính');

  await act(async () => {
    pressable('Thu gọn chi tiết hồ sơ').props.onPress();
  });
  expect(allText()).toContain('Xem trước hồ sơ');

  const closeBtn = pressable('Đóng xem trước hồ sơ');
  expect(closeBtn).toBeDefined();
  await act(async () => {
    closeBtn.props.onPress();
  });
});

test('music sheet searches iTunes tracks and saves selection', async () => {
  const sampleTrack = {
    id: 'it-1',
    trackName: 'Lạ Lùng',
    artistName: 'Vũ.',
    genre: 'Indie Pop',
    artworkUrl: 'https://example.com/art.jpg',
    previewUrl: 'https://example.com/preview.m4a',
  };
  const request = jest.fn(async (path: string, method = 'GET') => {
    if (path === '/v1/me/profile' && method === 'GET') {
      return { data: sampleProfile() };
    }
    if (path.startsWith('/v1/music/itunes/search')) {
      return { data: { mode: 'real', items: [sampleTrack] } };
    }
    if (path === '/v1/me/music' && method === 'PUT') {
      return {
        data: {
          artists: ['Vũ.'],
          genres: ['Indie Pop'],
          tracks: [sampleTrack],
          provider: 'itunes',
          updatedAt: new Date().toISOString(),
        },
      };
    }
    throw new Error(`${method} ${path}`);
  });
  const api = {
    request,
    mediaSource: jest.fn((url: string) => ({ uri: `http://localhost${url}` })),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(
      <MyProfile api={api} onSaved={jest.fn()} onDirty={jest.fn()} />,
    );
  });

  await act(async () => {
    pressable('Gu âm nhạc').props.onPress();
  });
  const searchInput = tree.root
    .findAllByType(TextInput)
    .find(node => node.props.accessibilityLabel === 'Tìm bài hát, nghệ sĩ')!;
  act(() => searchInput.props.onChangeText('Vu'));

  await act(async () => {
    pressable('Tìm').props.onPress();
  });
  expect(allText()).toContain('Lạ Lùng');

  await act(async () => {
    pressable('Lạ Lùng - Vũ.').props.onPress();
  });
  await act(async () => {
    pressable('Lưu gu âm nhạc').props.onPress();
  });
  const putCall = request.mock.calls.find(
    call => call[0] === '/v1/me/music' && call[1] === 'PUT',
  )!;
  expect((putCall as unknown as [string, string, Record<string, unknown>])[2]).toMatchObject({
    provider: 'itunes',
    artists: ['Vũ.'],
    genres: ['Indie Pop'],
  });
});
