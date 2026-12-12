import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { s } from './styles';

export function Button({
  label,
  onPress,
  disabled = false,
  primary = false,
  compact = false,
  secondary = false,
  danger = false,
  pill = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  compact?: boolean;
  secondary?: boolean;
  danger?: boolean;
  pill?: boolean;
  icon?: React.ReactNode;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const backgroundColor = primary
    ? p.primary
    : danger
    ? semantic.errorSoft
    : secondary
    ? semantic.accentSoft
    : p.surface;
  const borderColor = primary
    ? p.primary
    : danger
    ? p.error
    : secondary
    ? p.accent
    : p.border;
  const textColor = primary
    ? p.onPrimary
    : danger
    ? p.error
    : secondary
    ? p.accent
    : p.ink;
  return (
    <View
      style={[
        s.control,
        s.buttonFrame,
        pill && s.pillRadius,
        primary && s.primaryShadow,
        disabled && s.disabledButtonFrame,
        {
          backgroundColor,
          borderColor,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          s.button,
          compact && s.compactButton,
          primary && s.primaryButton,
          { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        ]}
      >
        <View style={s.buttonInner}>
          {icon}
          <Text
            style={[
              s.buttonText,
              compact && s.compactButtonText,
              { color: textColor },
            ]}
          >
            {label}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}
