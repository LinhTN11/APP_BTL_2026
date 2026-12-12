import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Palette } from '../theme/palette';
import { s } from './styles';

export function PaperSurface({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const p = React.useContext(Palette);
  return (
    <View
      style={[
        s.paper,
        { backgroundColor: p.surface, borderColor: p.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Panel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <PaperSurface style={[s.panel, style]}>{children}</PaperSurface>;
}
