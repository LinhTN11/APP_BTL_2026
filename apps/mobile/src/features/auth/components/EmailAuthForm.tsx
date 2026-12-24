import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  Field,
  Label,
  Palette,
  useSemanticColors,
} from '../../../shared/ui';

export function EmailAuthForm({
  intent,
  email,
  password,
  confirmation,
  busy,
  onFocusField,
  onChangeEmail,
  onChangePassword,
  onChangeConfirmation,
}: {
  intent: 'login' | 'register';
  email: string;
  password: string;
  confirmation: string;
  busy: boolean;
  onFocusField: (field: string | null) => void;
  onChangeEmail: (value: string) => void;
  onChangePassword: (value: string) => void;
  onChangeConfirmation: (value: string) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const [showPassword, setShowPassword] = useState(false);
  const passwordValid = password.length >= 12;

  const passwordToggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      onPress={() => setShowPassword(value => !value)}
      style={styles.eyeToggle}
    >
      <Text style={[styles.eyeToggleText, { color: p.accent }]}>
        {showPassword ? 'Ẩn' : 'Hiện'}
      </Text>
    </Pressable>
  );

  return (
    <View style={styles.formGroup}>
      <Field
        onFocus={() => onFocusField('email')}
        onBlur={() => onFocusField(null)}
        label="Email"
        value={email}
        onChangeText={onChangeEmail}
        editable={!busy}
        keyboardType="email-address"
        maxLength={254}
        placeholder="ban@example.com"
        borderless
        backgroundColor={p.soft}
      />
      <Field
        onFocus={() => onFocusField('password')}
        onBlur={() => onFocusField(null)}
        label="Mật khẩu"
        value={password}
        onChangeText={onChangePassword}
        editable={!busy}
        secureTextEntry={!showPassword}
        rightAction={passwordToggle}
        maxLength={128}
        borderless
        backgroundColor={p.soft}
      />
      {intent === 'register' && (
        <>
          <View style={styles.passwordHintRow}>
            <View
              style={[
                styles.lengthPill,
                {
                  backgroundColor: passwordValid
                    ? semantic.successSoft
                    : p.soft,
                },
              ]}
            >
              <Text
                style={[
                  styles.lengthPillText,
                  { color: passwordValid ? semantic.success : p.muted },
                ]}
              >
                {`${password.length}/12+ ký tự`}
              </Text>
            </View>
            <Label muted>Dùng mật khẩu từ 12 đến 128 ký tự.</Label>
          </View>
          <Field
            onFocus={() => onFocusField('password')}
            onBlur={() => onFocusField(null)}
            label="Nhập lại mật khẩu"
            value={confirmation}
            onChangeText={onChangeConfirmation}
            editable={!busy}
            secureTextEntry={!showPassword}
            rightAction={passwordToggle}
            maxLength={128}
            borderless
            backgroundColor={p.soft}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  formGroup: {
    gap: 12,
  },
  passwordHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  lengthPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  lengthPillText: { fontFamily: fonts.strong, fontSize: 12 },
  eyeToggle: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 32,
    justifyContent: 'center',
  },
  eyeToggleText: { fontFamily: fonts.strong, fontSize: 13 },
});
