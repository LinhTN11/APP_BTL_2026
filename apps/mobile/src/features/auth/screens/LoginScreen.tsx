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
  Label,
  Page,
  Palette,
  Panel,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { EmailAuthForm } from '../components/EmailAuthForm';
import { FirstSetupForm } from '../components/FirstSetupForm';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { ServerSettingsPanel } from '../components/ServerSettingsPanel';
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
  const [settings, setSettings] = useState(false);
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
                { backgroundColor: semantic.errorSoft, borderColor: p.error },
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
            <View
              style={[
                styles.modeTrack,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <View style={styles.modeSlot}>
                <Button
                  compact
                  pill
                  primary={auth.intent === 'register'}
                  label="Tạo tài khoản"
                  disabled={task.busy}
                  onPress={() => {
                    auth.setIntent('register');
                    auth.setAuthOpen(true);
                    auth.setPassword('');
                    auth.setConfirmation('');
                  }}
                />
              </View>
              <View style={styles.modeSlot}>
                <Button
                  compact
                  pill
                  primary={auth.intent === 'login'}
                  label="Đăng nhập"
                  disabled={task.busy}
                  onPress={() => {
                    auth.setIntent('login');
                    auth.setAuthOpen(true);
                    auth.setPassword('');
                    auth.setConfirmation('');
                  }}
                />
              </View>
            </View>
            {auth.authOpen && (
              <>
                {auth.otpAvailable && (
                  <View
                    style={[
                      styles.modeTrack,
                      { backgroundColor: p.soft, borderColor: p.border },
                    ]}
                  >
                    <View style={styles.modeSlot}>
                      <Button
                        compact
                        pill
                        secondary={auth.authMethod === 'email'}
                        label="Email"
                        disabled={task.busy}
                        onPress={() => auth.setAuthMethod('email')}
                      />
                    </View>
                    <View style={styles.modeSlot}>
                      <Button
                        compact
                        pill
                        secondary={auth.authMethod === 'phone'}
                        label="Số điện thoại"
                        disabled={task.busy}
                        onPress={() => auth.setAuthMethod('phone')}
                      />
                    </View>
                  </View>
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
                  <Panel style={styles.phonePanel}>
                    {!auth.otpChallenge ? (
                      <>
                        <Field
                          label="Số điện thoại (+84 hoặc 0…)"
                          value={auth.phone}
                          editable={!task.busy}
                          keyboardType="phone-pad"
                          onChangeText={auth.setPhone}
                          placeholder="+84912345678"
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
                        />
                      </>
                    )}
                  </Panel>
                )}
              </>
            )}
            <Checkbox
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
            <Label muted>
              {Platform.OS !== 'android'
                ? 'Google Sign-In hiện hỗ trợ Android.'
                : auth.provider?.mode === 'unavailable'
                  ? auth.provider.reason ||
                  'Đăng nhập Google chưa được cấu hình. Vui lòng thử lại sau.'
                  : auth.provider?.mode === 'real'
                    ? null
                    : 'Đang kiểm tra kết nối đăng nhập…'}
            </Label>
            {auth.provider?.mode !== 'real' && (
              <Button
                label="Thử lại kết nối"
                disabled={task.busy}
                onPress={() => auth.connect(auth.url)}
              />
            )}
            {auth.authOpen && (
              <Button
                compact
                label="Về màn chào mừng"
                disabled={task.busy}
                onPress={() => {
                  auth.setAuthOpen(false);
                  auth.setPassword('');
                  auth.setConfirmation('');
                }}
              />
            )}
            {__DEV__ && (
              <ServerSettingsPanel
                open={settings}
                url={auth.url}
                provider={auth.provider}
                busy={task.busy}
                onToggle={() => setSettings(value => !value)}
                onChangeUrl={value => {
                  auth.setUrl(value);
                  auth.setProvider(null);
                }}
                onConnect={() => auth.connect(auth.url)}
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
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rootAlertText: { fontFamily: fonts.strong, fontSize: 13.5, lineHeight: 19 },
  modeTrack: {
    flexDirection: 'row',
    padding: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  modeSlot: { flex: 1 },
  phonePanel: { padding: 14, gap: 10, borderRadius: 18 },
  otpActions: { flexDirection: 'row', gap: 8 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1 },
});
