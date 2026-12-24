import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckIcon } from '../icons';
import { Palette, useSemanticColors } from '../theme/palette';
import { s } from './styles';

const styles = StyleSheet.create({
  borderlessContainer: {
    borderWidth: 0,
    backgroundColor: 'transparent',
    paddingHorizontal: 4,
  },
});

export function Checkbox({
  label,
  checked,
  onChange,
  disabled = false,
  borderless = false,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  borderless?: boolean;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  return (
    <View
      style={[
        s.control,
        s.checkboxContainer,
        borderless
          ? styles.borderlessContainer
          : {
              backgroundColor: checked ? semantic.accentSoft : p.surface,
              borderColor: checked ? p.accent : p.border,
            },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked, disabled }}
        disabled={disabled}
        onPress={onChange}
        style={s.checkboxRow}
      >
        <View
          style={[
            s.checkboxMark,
            checked
              ? { borderColor: p.primary, backgroundColor: p.primary }
              : [s.transparentBg, { borderColor: p.muted }],
          ]}
        >
          {checked && <CheckIcon size={13} color={p.onPrimary} />}
        </View>
        <Text style={[s.checkboxText, { color: p.ink }]}>{label}</Text>
      </Pressable>
    </View>
  );
}
