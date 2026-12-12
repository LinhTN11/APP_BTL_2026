import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Login from '../features/auth/Login';
import BrandLogo from '../shared/brand/BrandLogo';
import SceneBackdrop from '../shared/brand/SceneBackdrop';
import SceneTransition from '../shared/brand/SceneTransition';
import {
  GlassProvider,
  Label,
  Palette,
  dark,
  s,
} from '../shared/ui';
import { useSessionLifecycle } from './hooks/useSessionLifecycle';
import { Workspace } from './workspace/Workspace';

export function AppContent() {
  const p = React.useContext(Palette);
  const session = useSessionLifecycle();

  return (
    <SafeAreaProvider>
      <Palette.Provider value={p}>
        <GlassProvider>
          <SafeAreaView style={[s.root, { backgroundColor: p.bg }]}>
            <SceneBackdrop active={!session.restoring} />
            <StatusBar
              barStyle={p === dark ? 'light-content' : 'dark-content'}
            />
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
});
