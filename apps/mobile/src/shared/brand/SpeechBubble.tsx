import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Palette } from '../theme/palette';
import { styles } from './brandStyles';

export function SpeechBubble({
  children,
  tail = 'left',
  style,
}: {
  children: React.ReactNode;
  tail?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
}) {
  const p = React.useContext(Palette);
  return (
    <View
      style={[
        styles.bubble,
        { backgroundColor: p.surface, borderColor: p.border },
        style,
      ]}
    >
      {typeof children === 'string' ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.bubbleText, { color: p.ink }]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
      <View
        style={[
          styles.tail,
          tail === 'left' ? styles.tailLeft : styles.tailRight,
          { backgroundColor: p.surface, borderColor: p.border },
        ]}
      />
    </View>
  );
}
