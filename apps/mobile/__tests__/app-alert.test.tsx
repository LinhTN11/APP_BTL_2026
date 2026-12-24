import React from 'react';
import { Alert, Text } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { AppAlertHost, confirmAction, Palette, light } from '../src/shared/ui';

let tree: ReactTestRenderer;

afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
});

test('AppAlertHost renders confirmAction in-app without calling native Alert.alert', () => {
  const nativeAlert = jest.spyOn(Alert, 'alert');
  const onConfirm = jest.fn();

  act(() => {
    tree = renderer.create(
      <Palette.Provider value={light}>
        <AppAlertHost />
      </Palette.Provider>,
    );
  });

  act(() => {
    confirmAction('Xóa mục này?', 'Không thể hoàn tác thao tác này.', onConfirm);
  });

  expect(nativeAlert).not.toHaveBeenCalled();

  const texts = tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    )
    .join(' ');
  expect(texts).toContain('Xóa mục này?');
  expect(texts).toContain('Không thể hoàn tác thao tác này.');
  expect(texts).toContain('Hủy');
  expect(texts).toContain('Xác nhận');

  const confirmBtn = tree.root.find(
    node =>
      node.props?.accessibilityLabel === 'Xác nhận' &&
      typeof node.props?.onPress === 'function',
  );
  expect(confirmBtn).toBeDefined();

  act(() => {
    confirmBtn.props.onPress();
  });
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test('AppAlertHost cancel button dismisses without invoking confirm callback', () => {
  const nativeAlert = jest.spyOn(Alert, 'alert');
  const onConfirm = jest.fn();

  act(() => {
    tree = renderer.create(
      <Palette.Provider value={light}>
        <AppAlertHost />
      </Palette.Provider>,
    );
  });

  act(() => {
    confirmAction('Bỏ thay đổi?', 'Nội dung chưa lưu sẽ mất.', onConfirm);
  });

  expect(nativeAlert).not.toHaveBeenCalled();

  const cancelBtn = tree.root.find(
    node =>
      node.props?.accessibilityLabel === 'Hủy' &&
      typeof node.props?.onPress === 'function',
  );
  expect(cancelBtn).toBeDefined();

  act(() => {
    cancelBtn.props.onPress();
  });
  expect(onConfirm).not.toHaveBeenCalled();
});
