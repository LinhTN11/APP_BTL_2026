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
  iconOnly = false,
  circleSize = 54,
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
  iconOnly?: boolean;
  circleSize?: number;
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
        iconOnly && {
          width: circleSize,
          height: circleSize,
          minHeight: circleSize,
          borderRadius: circleSize / 2,
          paddingHorizontal: 0,
        },
        {
          backgroundColor,
          borderColor,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          s.button,
          compact && s.compactButton,
          primary && s.primaryButton,
          iconOnly && {
            width: circleSize,
            height: circleSize,
            minHeight: circleSize,
            paddingHorizontal: 0,
            paddingVertical: 0,
            alignItems: 'center',
            justifyContent: 'center',
          },
          { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        ]}
      >
        <View style={s.buttonInner}>
          {icon}
          {!iconOnly && (
            <Text
              style={[
                s.buttonText,
                compact && s.compactButtonText,
                { color: textColor },
              ]}
            >
              {label}
            </Text>
          )}
        </View>
      </Pressable>
    </View>
  );
}
