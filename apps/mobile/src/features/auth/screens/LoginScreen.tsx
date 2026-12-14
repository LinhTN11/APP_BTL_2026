import React, { useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import SceneTransition from '../../../shared/brand/SceneTransition';
import type { SavedSession } from '../../../shared/services/session';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Feedback,
  Label,
  Page,
  Palette,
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
        {!!rootError && (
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
              {rootError}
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
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1 },
});
