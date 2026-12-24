import React, { useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import SceneTransition from '../../../shared/brand/SceneTransition';
import type { SavedSession } from '../../../shared/services/session';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Feedback,
  Field,
  JellyPillBar,
  Label,
  Page,
  Palette,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { EmailAuthForm } from '../components/EmailAuthForm';
import { FirstSetupForm } from '../components/FirstSetupForm';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { WelcomeHero } from '../components/WelcomeHero';
import { useAuthFlow } from '../hooks/useAuthFlow';

export default function Login({
  initialUrl,
  onLogin,
  rootError,
}: {
  initialUrl: string;
  onLogin: (value: SavedSession) => Promise<void>;
  rootError: string;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const [focused, setFocused] = useState<string | null>(null);
  const task = useTask();
  const auth = useAuthFlow({ initialUrl, onLogin, task });

  return (
    <Page bottomInset={18}>
      <SceneTransition
        sceneKey={
          auth.pending ? 'setup' : auth.authOpen ? 'auth-form' : 'welcome'
        }
        style={styles.scene}
      >
        <Feedback task={task} />
        {!!rootError &&
          !(
            task.error &&
            rootError.includes('Network request failed') &&
            task.error.includes('Network request failed')
          ) && (
            <View
              style={[
                styles.rootAlert,
                { backgroundColor: semantic.errorSoft },
              ]}
            >
              <Text
                accessibilityRole="alert"
                style={[styles.rootAlertText, { color: p.error }]}
              >
                {rootError.includes('Network request failed')
                  ? 'Chưa kết nối được máy chủ. Vui lòng kiểm tra mạng hoặc bật backend rồi thử lại.'
                  : rootError}
              </Text>
            </View>
          )}
        {auth.pending ? (
          <FirstSetupForm
            name={auth.name}
            birthday={auth.birthday}
            gender={auth.gender}
            focused={focused}
            busy={task.busy}
            onFocusField={setFocused}
            onChangeName={auth.setName}
            onChangeBirthday={auth.setBirthday}
            onChangeGender={auth.setGender}
            onSubmit={auth.submitSetup}
            onLogout={auth.leaveSetup}
          />
        ) : (
          <>
            <WelcomeHero
              authOpen={auth.authOpen}
              focused={focused}
              consent={auth.consent}
              intent={auth.intent}
            />
            <JellyPillBar
              allowReselect
              trackColor={p.soft}
              pillColor={p.primary}
              activeLabelColor={p.onPrimary}
              mutedLabelColor={p.muted}
              pillHeight={42}
              activeKey={auth.intent}
              onSelect={key => {
                if (task.busy) {
                  return;
                }
                auth.setIntent(key as 'login' | 'register');
                auth.setAuthOpen(true);
                auth.setPassword('');
                auth.setConfirmation('');
              }}
              tabs={[
                { key: 'register', label: 'Tạo tài khoản' },
                { key: 'login', label: 'Đăng nhập' },
              ]}
            />
            {auth.authOpen && (
              <>
                {auth.otpAvailable && (
                  <JellyPillBar
                    trackColor={p.soft}
                    pillColor={p.surface}
                    activeLabelColor={p.ink}
                    mutedLabelColor={p.muted}
                    pillHeight={38}
                    activeKey={auth.authMethod}
                    onSelect={key => {
                      if (task.busy) {
                        return;
                      }
                      auth.setAuthMethod(key as 'email' | 'phone');
                    }}
                    tabs={[
                      { key: 'email', label: 'Email' },
                      { key: 'phone', label: 'Số điện thoại' },
                    ]}
                  />
                )}

                {auth.authMethod === 'email' || !auth.otpAvailable ? (
                  <EmailAuthForm
                    intent={auth.intent}
                    email={auth.email}
                    password={auth.password}
                    confirmation={auth.confirmation}
                    busy={task.busy}
                    onFocusField={setFocused}
                    onChangeEmail={auth.setEmail}
                    onChangePassword={auth.setPassword}
                    onChangeConfirmation={auth.setConfirmation}
                  />
                ) : (
                  <View style={styles.phoneGroup}>
                    {!auth.otpChallenge ? (
                      <>
                        <Field
                          label="Số điện thoại (+84 hoặc 0…)"
                          value={auth.phone}
                          editable={!task.busy}
                          keyboardType="phone-pad"
                          onChangeText={auth.setPhone}
                          placeholder="+84912345678"
                          borderless
                          backgroundColor={p.soft}
                        />
                        <Label muted>
                          Chế độ thử nghiệm chưa kết nối SMS thật. Mã xác minh
                          sẽ hiển thị trên màn hình sau khi gửi yêu cầu.
                        </Label>
                      </>
                    ) : (
                      <>
                        <Label>
                          {`Nhập mã OTP gồm 6 chữ số đã gửi tới ${auth.phone}`}
                        </Label>
                        <Field
                          label="Mã xác minh OTP"
                          value={auth.otpCode}
                          editable={!task.busy}
                          keyboardType="number-pad"
                          maxLength={6}
                          onChangeText={auth.setOtpCode}
                          placeholder="000000"
                          borderless
                          backgroundColor={p.soft}
                        />
                      </>
                    )}
                  </View>
                )}
              </>
            )}
            <Checkbox
              borderless
              checked={auth.consent}
              disabled={task.busy}
              onChange={() => {
                Keyboard.dismiss();
                setFocused(null);
                auth.setConsent(value => !value);
              }}
              label="Tôi đủ 18 tuổi và đồng ý tạo phiên đăng nhập để tiếp tục."
            />
            {auth.authOpen && (
              <>
                {auth.authMethod === 'email' ? (
                  <Button
                    pill
                    label={
                      auth.intent === 'register'
                        ? 'Tạo tài khoản bằng email'
                        : 'Đăng nhập bằng email'
                    }
                    primary
                    disabled={
                      task.busy ||
                      !auth.consent ||
                      !auth.email.trim() ||
                      !auth.password ||
                      (auth.intent === 'register' &&
                        (auth.password.length < 12 ||
                          auth.password !== auth.confirmation))
                    }
                    onPress={auth.emailAuth}
                  />
                ) : !auth.otpChallenge ? (
                  <Button
                    pill
                    primary
                    label="Gửi mã OTP"
                    disabled={
                      task.busy ||
                      !auth.consent ||
                      auth.phone.trim().length < 9
                    }
                    onPress={auth.requestPhoneOtp}
                  />
                ) : (
                  <View style={styles.otpActions}>
                    <View style={styles.modeSlot}>
                      <Button
                        pill
                        primary
                        label="Xác minh OTP"
                        disabled={
                          task.busy ||
                          !auth.consent ||
                          !/^\d{6}$/.test(auth.otpCode.trim())
                        }
                        onPress={auth.verifyPhoneOtp}
                      />
                    </View>
                    <View style={styles.modeSlot}>
                      <Button
                        pill
                        label="Đổi số"
                        disabled={task.busy}
                        onPress={auth.resetPhoneOtp}
                      />
                    </View>
                  </View>
                )}
                <View style={styles.dividerRow}>
                  <View
                    style={[styles.dividerLine, { backgroundColor: p.border }]}
                  />
                  <Label muted>Hoặc tiếp tục với Google</Label>
                  <View
                    style={[styles.dividerLine, { backgroundColor: p.border }]}
                  />
                </View>
              </>
            )}
            <GoogleSignInButton
              label={
                auth.intent === 'register'
                  ? 'Tạo tài khoản với Google'
                  : 'Đăng nhập với Google'
              }
              disabled={
                task.busy ||
                !auth.consent ||
                auth.provider?.mode !== 'real' ||
                Platform.OS !== 'android'
              }
              onPress={auth.google}
            />
            {(Platform.OS !== 'android' ||
              auth.provider?.mode === 'unavailable') && (
              <Label muted>
                {Platform.OS !== 'android'
                  ? 'Google Sign-In hiện hỗ trợ Android.'
                  : auth.provider?.reason ||
                    'Đăng nhập Google chưa được cấu hình. Vui lòng thử lại sau.'}
              </Label>
            )}
            {auth.authOpen && (
              <Button
                compact
                ghost
                label="Về màn chào mừng"
                disabled={task.busy}
                onPress={() => {
                  auth.setAuthOpen(false);
                  auth.setPassword('');
                  auth.setConfirmation('');
                }}
              />
            )}
          </>
        )}
      </SceneTransition>
    </Page>
  );
}

const styles = StyleSheet.create({
  scene: { gap: 14 },
  rootAlert: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rootAlertText: { fontFamily: fonts.strong, fontSize: 13.5, lineHeight: 19 },
  modeSlot: { flex: 1 },
  phoneGroup: { gap: 10 },
  otpActions: { flexDirection: 'row', gap: 8 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1 },
});
