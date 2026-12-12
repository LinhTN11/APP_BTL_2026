import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { s } from './styles';

export function Chip({
  label,
  selected = false,
  onPress,
  disabled = false,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const content = (
    <View
      style={[
        s.chip,
        {
          backgroundColor: selected ? semantic.accentSoft : p.soft,
          borderColor: selected ? p.accent : p.border,
        },
      ]}
    >
      {icon}
      <Text
        style={[
          s.chipLabel,
          selected && s.chipLabelSelected,
          { color: selected ? p.accent : p.ink },
        ]}
      >
        {label}
      </Text>
    </View>
  );
  if (!onPress) {
    return content;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [pressed && s.pressedChip, disabled && s.disabledButtonFrame]}
    >
      {content}
    </Pressable>
  );
}
