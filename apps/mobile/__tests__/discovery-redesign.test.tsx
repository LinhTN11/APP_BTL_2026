import React from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { Api, type Profile } from '../src/shared/api';
import { Button } from '../src/shared/ui';
import Discover from '../src/features/discovery/Discover';
import {
  DiscoveryActionDock,
  PASTEL_OCEAN_BLUE,
} from '../src/features/discovery/components/DiscoveryActionDock';

jest.mock('../src/shared/services/location', () => ({
  currentLocation: jest.fn(),
  openLocationSettings: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

const sampleProfile: Profile = {
  userId: 'u-thuong',
  displayName: 'Thương',
  age: 23,
  gender: 'female',
  bio: 'Thích đi dạo phố và uống trà sữa',
  datingGoal: 'relationship',
  interests: ['Cà phê'],
  lifestyle: {},
  distanceKm: 1,
  media: [
    { id: 'img-1', kind: 'image', url: '/v1/media/img-1/content', position: 0 },
    { id: 'img-2', kind: 'image', url: '/v1/media/img-2/content', position: 1 },
  ],
};

function makeApi(overrides?: {
  preferences?: {
    genders: string[];
    minAge: number;
    maxAge: number;
    radiusKm: number;
  };
  hasLocation?: boolean;
}) {
  let prefs = overrides?.preferences ?? {
    genders: ['female'],
    minAge: 18,
    maxAge: 32,
    radiusKm: 80,
  };
  const hasLocation = overrides?.hasLocation ?? true;
  const request = jest.fn(async (path: string, method = 'GET', body?: any) => {
    if (path === '/v1/me/preferences' && method === 'GET') {
      return { data: prefs };
    }
    if (path === '/v1/me/preferences' && method === 'PATCH') {
      prefs = { ...prefs, ...body };
      return { data: prefs };
    }
    if (path === '/v1/me/location' && method === 'GET') {
      return {
        data: {
          hasLocation,
          updatedAt: hasLocation ? '2026-12-24T10:00:00.000Z' : null,
        },
      };
    }
    if (path === '/v1/me/entitlements' && method === 'GET') {
      return {
        data: {
          plan: 'free',
          mode: 'demo',
          expiresAt: null,
          features: {
            advancedFilters: false,
            curatedPicks: false,
            sentLikes: false,
            superLikeDailyQuota: 1,
          },
          superLikesUsedToday: 0,
          superLikesRemaining: 1,
        },
      };
    }
    if (path === '/v1/explore/topics' && method === 'GET') {
      return {
        data: {
          topics: [{ id: 'coffee', label: 'Cà phê & Sách', keywords: ['cà phê'] }],
          vibes: [{ id: 'warm', label: 'Ấm áp & Chân thành', datingGoals: ['relationship'] }],
          notice: '',
        },
      };
    }
    if (path.startsWith('/v1/discovery') && method === 'GET') {
      return { data: [sampleProfile], meta: { nextCursor: null, ownProfileComplete: true } };
    }
    throw new Error(`Unexpected ${method} ${path}`);
  });
  return {
    request,
    api: {
      request,
      mediaSource: (url: string) => ({ uri: `http://localhost${url}` }),
    } as unknown as Api,
  };
}

let tree: ReactTestRenderer;
afterEach(() => {
  act(() => tree?.unmount());
  jest.clearAllTimers();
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
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    )
    .join(' ');

test('top header renders filter icon, category pills, boost button, and immersive card info', async () => {
  const onOpenPremium = jest.fn();
  const { api } = makeApi();
  await act(async () => {
    tree = renderer.create(
      <Discover api={api} onMatch={jest.fn()} onOpenPremium={onOpenPremium} />,
    );
  });

  expect(pressable('Bộ lọc cơ bản')).toBeDefined();
  expect(pressable('Dành Cho Bạn')).toBeDefined();
  expect(pressable('Theo Vibe')).toBeDefined();
  expect(pressable('MBTI')).toBeDefined();
  expect(pressable('Âm Nhạc')).toBeDefined();
  expect(pressable('Boost & Gặp Plus')).toBeDefined();

  expect(allText()).toContain('Gần xung quanh');
  expect(allText()).toContain('Thương');
  expect(allText()).toContain('Cách xa 1 km');

  act(() => pressable('Boost & Gặp Plus').props.onPress());
  expect(onOpenPremium).toHaveBeenCalledTimes(1);
});

test('all 5 bottom action buttons are borderless and center Super Like turns pastel ocean blue on press', async () => {
  jest.useFakeTimers();
  const onSuperLike = jest.fn();
  await act(async () => {
    tree = renderer.create(
      <DiscoveryActionDock
        disabled={false}
        swipeDisabled={false}
        likeDisabled={false}
        canRewind={false}
        superLikesRemaining={1}
        superLikeQuota={1}
        onRewind={jest.fn()}
        onPass={jest.fn()}
        onSuperLike={onSuperLike}
        onLike={jest.fn()}
        onBoost={jest.fn()}
      />,
    );
  });

  const labels = [
    'Hoàn tác',
    'Bỏ qua',
    'Super Like (1/1)',
    'Thích',
    'Boost',
  ];
  for (const label of labels) {
    const btn = pressable(label);
    const flat = StyleSheet.flatten(btn.props.style);
    expect(flat.borderWidth).toBe(0);
  }

  const superBtn = pressable('Super Like (1/1)');
  act(() => {
    superBtn.props.onPressIn();
  });
  const pressedStyle = StyleSheet.flatten(
    pressable('Super Like (1/1)').props.style,
  );
  expect(pressedStyle.backgroundColor).toBe(PASTEL_OCEAN_BLUE);
  expect(pressedStyle.borderWidth).toBe(0);

  act(() => {
    pressable('Super Like (1/1)').props.onPress();
    pressable('Super Like (1/1)').props.onPressOut();
  });
  expect(onSuperLike).toHaveBeenCalledTimes(1);
  const flashStyle = StyleSheet.flatten(
    pressable('Super Like (1/1)').props.style,
  );
  expect(flashStyle.backgroundColor).toBe(PASTEL_OCEAN_BLUE);

  act(() => {
    jest.advanceTimersByTime(300);
  });
});

test('filter screen shows natural language criteria, Gặp Gold card, gender sheet, and auto-saves PATCH without save button', async () => {
  const { api, request } = makeApi();
  const onDetailVisibilityChange = jest.fn();
  await act(async () => {
    tree = renderer.create(
      <Discover
        api={api}
        onMatch={jest.fn()}
        onDetailVisibilityChange={onDetailVisibilityChange}
      />,
    );
  });

  await act(async () => {
    pressable('Bộ lọc cơ bản').props.onPress();
  });

  expect(onDetailVisibilityChange).toHaveBeenCalledWith(true);
  const body = allText();
  expect(body).toContain('Tiêu chí của tôi');
  expect(body).toContain('Đang tìm');
  expect(body).toContain('độ tuổi');
  expect(body).toContain('cách xa không quá');
  expect(body).toContain('GẶP');
  expect(body).toContain('GOLD');
  expect(body).toContain('Mở khóa');
  expect(body).toContain('Thông tin cơ bản');
  expect(body).toContain('Phong cách sống');
  expect(
    tree.root
      .findAllByType(Button)
      .some(node => node.props.label === 'Lưu bộ lọc'),
  ).toBe(false);

  act(() => pressable('Quan Tâm Tới').props.onPress());
  expect(allText()).toContain('Chọn tất cả lựa chọn đúng với bạn');
  await act(async () => {
    await pressable('Mọi người').props.onPress();
  });

  expect(request).toHaveBeenCalledWith(
    '/v1/me/preferences',
    'PATCH',
    expect.objectContaining({
      genders: ['male', 'female', 'other'],
    }),
  );
});

test('age and radius sheets render synced stepper controls matching Tôi style', async () => {
  const { api } = makeApi();
  await act(async () => {
    tree = renderer.create(<Discover api={api} onMatch={jest.fn()} />);
  });
  await act(async () => {
    pressable('Bộ lọc cơ bản').props.onPress();
  });

  act(() => pressable('Khoảng cách tối đa').props.onPress());
  expect(pressable('Giảm 5 km')).toBeDefined();
  expect(pressable('Tăng 5 km')).toBeDefined();
  act(() => pressable('Đóng').props.onPress());

  act(() => pressable('Độ tuổi').props.onPress());
  expect(pressable('Giảm tuổi tối thiểu')).toBeDefined();
  expect(pressable('Tăng tuổi tối đa')).toBeDefined();
});

test('location pill opens Địa điểm sheet with current location, update, and settings actions', async () => {
  const { api } = makeApi({ hasLocation: true });
  await act(async () => {
    tree = renderer.create(<Discover api={api} onMatch={jest.fn()} />);
  });

  await act(async () => {
    pressable('Bộ lọc cơ bản').props.onPress();
  });
  act(() => pressable('Địa điểm').props.onPress());

  const body = allText();
  expect(body).toContain('Địa điểm hiện tại');
  expect(pressable('Cập nhật vị trí')).toBeDefined();
  expect(
    tree.root
      .findAllByType(Button)
      .some(node => node.props.label === 'Mở cài đặt vị trí'),
  ).toBe(true);
});
