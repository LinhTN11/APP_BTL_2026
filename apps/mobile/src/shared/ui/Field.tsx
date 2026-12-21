import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Palette } from '../theme/palette';
import { s } from './styles';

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
          focused && s.fieldMaterialFocused,
          !editable && s.disabledField,
          pill && { borderRadius: 24, paddingRight: 2 },
          {
            backgroundColor: p.surface,
            borderColor: focused ? p.accent : p.border,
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
            pill && { borderRadius: 24, textAlignVertical: 'center', maxHeight: 110 },
          ]}
        />
        {rightAction && <View style={s.fieldRightAction}>{rightAction}</View>}
      </View>
      {!!hint && <Text style={[s.fieldHint, { color: p.muted }]}>{hint}</Text>}
    </View>
  );
}
