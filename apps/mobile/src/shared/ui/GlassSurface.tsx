import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { FrostedMaterial } from '../motion/material';
import { dark, Palette } from '../theme/palette';
import { s } from './styles';

const GlassPreferences = React.createContext(false);

/** Native frosting respects the platform transparency and contrast settings. */
export function GlassProvider({ children }: { children: React.ReactNode }) {
  const [opaque, setOpaque] = useState(true);
  useEffect(() => {
    let alive = true;
    const settings =
      Platform.OS === 'ios'
        ? [
            {
              query: () => AccessibilityInfo.isReduceTransparencyEnabled(),
              event: 'reduceTransparencyChanged' as const,
            },
            {
              query: () => AccessibilityInfo.isDarkerSystemColorsEnabled(),
              event: 'darkerSystemColorsChanged' as const,
            },
          ]
        : [
            {
              query: () => AccessibilityInfo.isHighTextContrastEnabled(),
              event: 'highTextContrastChanged' as const,
            },
          ];
    const enabled = settings.map(() => true);
    const listeners = settings.map((setting, index) => {
      const update = (value: boolean) => {
        if (alive) {
          enabled[index] = value;
          setOpaque(enabled.some(Boolean));
        }
      };
      void setting
        .query()
        .then(update)
        .catch(() => update(true));
      return AccessibilityInfo.addEventListener(setting.event, update);
    });
    return () => {
      alive = false;
      listeners.forEach(listener => listener.remove());
    };
  }, []);
  return (
    <GlassPreferences.Provider value={opaque}>
      {children}
    </GlassPreferences.Provider>
  );
}

export function GlassSurface({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const p = React.useContext(Palette);
  const opaque = React.useContext(GlassPreferences);
  const cornerRadius = StyleSheet.flatten(style)?.borderRadius;
  return (
    <FrostedMaterial
      tint={p === dark ? 'dark' : 'light'}
      opaque={opaque}
      cornerRadius={typeof cornerRadius === 'number' ? cornerRadius : 28}
      style={[s.glass, style]}
    >
      {children}
    </FrostedMaterial>
  );
}
