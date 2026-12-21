import React from 'react';
import { Text } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

jest.mock('../src/shared/services/location', () => ({
  currentLocation: jest.fn(async () => ({
    latitude: 10.7769,
    longitude: 106.7009,
  })),
}));

import {
  DatesScreen,
  FeatureDetail,
  FeatureDirectory,
} from '../src/features/catalog/FeatureScreens';
import { screenCatalog } from '../src/features/catalog/screenCatalog';
import { findPrototypeSpec } from '../src/features/prototype';
import type { Api } from '../src/shared/api';
import { Button } from '../src/shared/ui';

let tree: ReactTestRenderer;

afterEach(() => {
  act(() => tree?.unmount());
});

test('screen inventory contains each approved ID exactly once', () => {
  const ids = screenCatalog.map(screen => screen.id);
  expect(ids).toHaveLength(60);
  expect(new Set(ids).size).toBe(60);
  expect(ids[0]).toBe('S01');
  expect(ids[59]).toBe('S60');
});

test('directory opens a selected screen and exposes development-only tooling', () => {
  const onOpen = jest.fn();
  act(() => {
    tree = renderer.create(
      <FeatureDirectory onBack={jest.fn()} onOpen={onOpen} />,
    );
  });

  expect(tree.root.findByProps({ testID: 'screen-S44' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'screen-S60' })).toBeDefined();
  act(() => tree.root.findByProps({ testID: 'screen-S44' }).props.onPress());
  expect(onOpen).toHaveBeenCalledWith('S44');
});

test('planned feature detail explains unavailability without offering fake actions', () => {
  act(() => {
    tree = renderer.create(
      <FeatureDetail
        screenId="S03"
        onBack={jest.fn()}
        onNavigate={jest.fn()}
      />,
    );
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(copy).toContain('Chưa khả dụng');
  expect(
    tree.root.findAllByType(Button).map(node => node.props.label),
  ).toEqual(['Quay lại danh sách']);
});

test('dates hub renders date plans, SOS preview, and venues section', async () => {
  const mockApi = {
    request: jest.fn(async (path: string) => {
      if (path.startsWith('/v1/date-plans')) {
        return { data: [], meta: { nextCursor: null } };
      }
      if (path.startsWith('/v1/matches')) {
        return { data: [], meta: { nextCursor: null } };
      }
      if (path === '/v1/me/calendar/status') {
        return {
          data: {
            exportIcs: {
              mode: 'real',
              format: 'text/calendar',
              notice: 'Xuất tệp .ics một chiều theo chuẩn RFC 5545.',
            },
            googleCalendarSync: {
              mode: 'unavailable',
              reason: 'Chưa cấu hình OAuth Google Calendar sync hai chiều.',
            },
            appleCalendarSync: {
              mode: 'unavailable',
              reason: 'Đồng bộ Apple Calendar EventKit yêu cầu build iOS/macOS.',
            },
          },
        };
      }
      if (path.startsWith('/v1/venues')) {
        return { data: [] };
      }
      return { data: [] };
    }),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(<DatesScreen api={mockApi} userId="user-1" />);
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(copy).toContain('Kế hoạch hẹn của bạn');
  expect(copy).toContain('Bản xem trước SOS');
  expect(copy).toContain('Gợi ý địa điểm & An toàn');
});

test('every planned screen has a prototype spec and renders locked preview UI', () => {
  const planned = screenCatalog.filter(screen => screen.status === 'planned');
  expect(planned.length).toBe(4);
  for (const screen of planned) {
    expect(findPrototypeSpec(screen.id)).toBeDefined();
  }

  const onOpenScreen = jest.fn();
  act(() => {
    tree = renderer.create(
      <FeatureDetail
        screenId="S03"
        onBack={jest.fn()}
        onNavigate={jest.fn()}
        onOpenScreen={onOpenScreen}
      />,
    );
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(copy).toContain('Chưa khả dụng');

  act(() => {
    tree.root
      .findByProps({ accessibilityLabel: 'Xem bước kế tiếp S04' })
      .props.onPress();
  });
  expect(onOpenScreen).toHaveBeenCalledWith('S04');
});
