import React from 'react';
import { Text } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import {
  DatesScreen,
  FeatureDetail,
  FeatureDirectory,
} from '../src/features/catalog/FeatureScreens';
import { screenCatalog } from '../src/features/catalog/screenCatalog';
import { findPrototypeSpec } from '../src/features/prototype';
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
        screenId="S46"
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
  expect(copy).toContain('không được giả làm thật');
  expect(
    tree.root.findAllByType(Button).map(node => node.props.label),
  ).toEqual(['Quay lại danh sách']);
});

test('dates hub exposes plan screens as explicitly unavailable previews', () => {
  const open = jest.fn();
  act(() => {
    tree = renderer.create(<DatesScreen onOpenScreen={open} />);
  });

  act(() =>
    tree.root.findByProps({ testID: 'date-screen-S44' }).props.onPress(),
  );
  expect(open).toHaveBeenCalledWith('S44');
  const copy = tree.root
    .findAllByType(Text)
    .map(node => String(node.props.children))
    .join(' ');
  expect(copy).toContain('chưa khả dụng');
  expect(copy).toContain('không tạo lịch');
});

test('every planned screen has a prototype spec and renders locked preview UI', () => {
  const planned = screenCatalog.filter(screen => screen.status === 'planned');
  expect(planned.length).toBe(34);
  for (const screen of planned) {
    expect(findPrototypeSpec(screen.id)).toBeDefined();
  }

  const onOpenScreen = jest.fn();
  act(() => {
    tree = renderer.create(
      <FeatureDetail
        screenId="S44"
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
  expect(copy).toContain('Kế hoạch hẹn');
  expect(copy).toContain('Thông tin');
  expect(copy).toContain('Nội dung chính');
  expect(copy).toContain('Xem preview chia sẻ · Chưa khả dụng');

  act(() => {
    tree.root
      .findByProps({ accessibilityLabel: 'Xem bước kế tiếp S45' })
      .props.onPress();
  });
  expect(onOpenScreen).toHaveBeenCalledWith('S45');
});
