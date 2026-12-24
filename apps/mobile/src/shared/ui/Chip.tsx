import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { fonts } from '../theme/typography';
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
  const { isDark } = useSemanticColors();
  const content = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: selected
            ? p.primary
            : isDark
              ? '#242733'
              : '#F1F3F8',
        },
      ]}
    >
      {icon}
      <Text
        style={[
          styles.chipLabel,
          selected && styles.chipLabelSelected,
          { color: selected ? p.onPrimary : p.ink },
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
      style={({ pressed }) => [
        pressed && s.pressedChip,
        disabled && s.disabledButtonFrame,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
  },
  chipLabelSelected: {
    fontFamily: fonts.strong,
  },
});
