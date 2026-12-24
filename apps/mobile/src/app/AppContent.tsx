import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Login from '../features/auth/Login';
import BrandLogo from '../shared/brand/BrandLogo';
import SceneBackdrop from '../shared/brand/SceneBackdrop';
import SceneTransition from '../shared/brand/SceneTransition';
import {
  authenticateBiometricLock,
  isBiometricLockEnabled,
} from '../shared/services/biometrics';
import { fonts } from '../shared/theme/typography';
import {
  AppAlertHost,
  Button,
  GlassProvider,
  Label,
  Palette,
  Panel,
  dark,
  s,
} from '../shared/ui';
import { useSessionLifecycle } from './hooks/useSessionLifecycle';
import { Workspace } from './workspace/Workspace';

export function AppContent() {
  const p = React.useContext(Palette);
  const session = useSessionLifecycle();
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const lastState = useRef(AppState.currentState);
  const promptedForToken = useRef<string | null>(null);

  const unlock = useCallback(async () => {
    setUnlocking(true);
    setLockMessage(null);
    try {
      const res = await authenticateBiometricLock();
      if (res.ok) {
        setBiometricLocked(false);
      } else {
        setLockMessage(
          res.cancelled
            ? 'Bạn đã hủy xác thực. Chạm nút bên dưới để mở khóa.'
            : 'Chưa xác thực được. Hãy thử lại bằng vân tay/khuôn mặt hoặc mã khóa máy.',
        );
      }
    } finally {
      setUnlocking(false);
    }
  }, []);

  useEffect(() => {
    const token = session.saved?.session.token ?? null;
    if (!token || session.restoring) {
      setBiometricLocked(false);
      promptedForToken.current = null;
      return;
    }
    if (promptedForToken.current === token) {
      return;
    }
    promptedForToken.current = token;
    let active = true;
    void isBiometricLockEnabled().then(enabled => {
      if (active && enabled) {
        setBiometricLocked(true);
        void unlock();
      }
    });
    return () => {
      active = false;
    };
  }, [session.restoring, session.saved?.session.token, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      const wasBackground =
        lastState.current === 'background' || lastState.current === 'inactive';
      lastState.current = nextState;
      if (wasBackground && nextState === 'active' && session.saved) {
        void isBiometricLockEnabled().then(enabled => {
          if (enabled) {
            setBiometricLocked(true);
            void unlock();
          }
        });
      }
    });
    return () => sub.remove();
  }, [session.saved, unlock]);

  return (
    <SafeAreaProvider>
      <Palette.Provider value={p}>
        <GlassProvider>
          <View style={[s.root, { backgroundColor: p.bg }]}>
            <SceneBackdrop active={!session.restoring} />
            <StatusBar
              barStyle={p === dark ? 'light-content' : 'dark-content'}
            />
            <SafeAreaView edges={['top', 'left', 'right']} style={s.root}>
              <KeyboardAvoidingView
              style={s.root}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
              <SceneTransition
                sceneKey={
                  session.restoring
                    ? 'restore'
                    : session.saved
                      ? 'workspace'
                      : 'login'
                }
                style={s.root}
              >
                {session.restoring ? (
                  <View style={styles.restoreCenter}>
                    <BrandLogo size={54} animate />
                    <ActivityIndicator color={p.accent} />
                    <Label muted>Đang kiểm tra phiên bảo mật…</Label>
                  </View>
                ) : session.saved && biometricLocked ? (
                  <View style={styles.restoreCenter}>
                    <Panel style={styles.lockCard}>
                      <BrandLogo size={52} />
                      <Text style={[styles.lockTitle, { color: p.ink }]}>
                        Gặp đang được khóa
                      </Text>
                      <Label muted>
                        Xác thực sinh trắc học hoặc mã khóa thiết bị để tiếp tục
                        sử dụng phiên đăng nhập của bạn.
                      </Label>
                      {!!lockMessage && <Label>{lockMessage}</Label>}
                      <Button
                        pill
                        primary
                        disabled={unlocking}
                        label={
                          unlocking
                            ? 'Đang xác thực…'
                            : 'Mở khóa bằng sinh trắc học'
                        }
                        onPress={() => {
                          unlock().catch(() => {});
                        }}
                      />
                      <Button
                        compact
                        pill
                        secondary
                        disabled={unlocking}
                        label="Đăng xuất phiên này"
                        onPress={() => {
                          setBiometricLocked(false);
                          void session.logout();
                        }}
                      />
                    </Panel>
                  </View>
                ) : session.saved ? (
                  <Workspace
                    key={session.saved.session.token}
                    saved={session.saved}
                    welcome={session.welcome}
                    expire={session.expireCurrentSession}
                    logout={session.logout}
                  />
                ) : (
                  <Login
                    initialUrl={session.initialUrl}
                    onLogin={session.loggedIn}
                    rootError={session.rootError}
                  />
                )}
              </SceneTransition>
            </KeyboardAvoidingView>
          </SafeAreaView>
          </View>
          <AppAlertHost />
        </GlassProvider>
      </Palette.Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  restoreCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  lockCard: {
    width: '100%',
    maxWidth: 340,
    padding: 22,
    borderRadius: 24,
    alignItems: 'center',
    gap: 12,
  },
  lockTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    textAlign: 'center',
  },
});
