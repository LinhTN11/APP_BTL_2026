import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Palette } from '../theme/palette';
import { s } from './styles';

const fieldStyles = StyleSheet.create({
  borderlessFrame: {
    borderWidth: 0,
  },
  pillCompactFrame: {
    borderRadius: 18,
    paddingRight: 2,
  },
  pillCompactInput: {
    borderRadius: 18,
    minHeight: 36,
    paddingVertical: 6,
    paddingLeft: 14,
    paddingRight: 14,
    fontSize: 14.5,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: 'center',
    maxHeight: 108,
  },
  pillCompactInputWithAction: {
    paddingRight: 4,
  },
  pillRightAction: {
    paddingRight: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export function Field({
  label,
  value,
  onChangeText,
  multiline = false,
  numeric = false,
  editable = true,
  keyboardType,
  maxLength,
  showLabel = true,
  compact = false,
  placeholder,
  secureTextEntry = false,
  onFocus,
  onBlur,
  rightAction,
  hint,
  pill = false,
  backgroundColor,
  borderless = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  numeric?: boolean;
  editable?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'number-pad' | 'email-address';
  maxLength?: number;
  showLabel?: boolean;
  compact?: boolean;
  placeholder?: string;
  secureTextEntry?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  rightAction?: React.ReactNode;
  hint?: string;
  pill?: boolean;
  backgroundColor?: string;
  borderless?: boolean;
}) {
  const p = React.useContext(Palette);
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      {showLabel && (
        <Text style={[s.fieldLabel, { color: focused ? p.accent : p.ink }]}>
          {label}
        </Text>
      )}
      <View
        style={[
          s.fieldMaterial,
          focused && !borderless && s.fieldMaterialFocused,
          borderless && fieldStyles.borderlessFrame,
          !editable && s.disabledField,
          pill && fieldStyles.pillCompactFrame,
          {
            backgroundColor: backgroundColor ?? p.surface,
            borderColor: borderless
              ? 'transparent'
              : focused
                ? p.accent
                : p.border,
          },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          value={value}
          editable={editable}
          accessibilityState={{ disabled: !editable }}
          onChangeText={onChangeText}
          multiline={multiline}
          keyboardType={keyboardType ?? (numeric ? 'numeric' : 'default')}
          maxLength={maxLength}
          placeholder={placeholder ?? (showLabel ? undefined : label)}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={secureTextEntry}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          placeholderTextColor={p.muted}
          style={[
            s.input,
            { color: p.ink },
            multiline && s.multiline,
            compact && s.compactInput,
            pill && fieldStyles.pillCompactInput,
            pill && !!rightAction && fieldStyles.pillCompactInputWithAction,
          ]}
        />
        {rightAction && (
          <View
            style={[s.fieldRightAction, pill && fieldStyles.pillRightAction]}
          >
            {rightAction}
          </View>
        )}
      </View>
      {!!hint && <Text style={[s.fieldHint, { color: p.muted }]}>{hint}</Text>}
    </View>
  );
}
