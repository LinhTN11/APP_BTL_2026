/* global jest */
// Jest verifies interaction and accessibility; Android smoke verifies the native effect.
jest.mock('@sbaiahmed1/react-native-blur', () => ({
  LiquidGlassView: function NativeGlassMock({ children, ...props }) {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(
      View,
      { ...props, testID: 'native-frost' },
      children,
    );
  },
}));

jest.mock('../src/shared/native/GlassNativeComponent', () => ({
  __esModule: true,
  default: function GapGlassMock({ children, ...props }) {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, { ...props, testID: 'gap-whole-pane-glass' }, children);
  },
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const make = name =>
    function SvgMock({ children, ...props }) {
      return React.createElement(View, { ...props, testID: `svg-${name}` }, children);
    };
  return {
    __esModule: true,
    default: make('Svg'),
    Svg: make('Svg'),
    Path: make('Path'),
    Circle: make('Circle'),
    Rect: make('Rect'),
    G: make('G'),
    Line: make('Line'),
    Polygon: make('Polygon'),
    Polyline: make('Polyline'),
    Ellipse: make('Ellipse'),
    Defs: make('Defs'),
    LinearGradient: make('LinearGradient'),
    Stop: make('Stop'),
    Text: make('Text'),
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === '__esModule') {
          return true;
        }
        return function LucideIconMock(props) {
          return React.createElement(View, {
            ...props,
            testID: `lucide-${String(prop)}`,
          });
        };
      },
    },
  );
});

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    WebView: function WebViewMock(props) {
      return React.createElement(View, { ...props, testID: 'mock-webview' });
    },
  };
});
