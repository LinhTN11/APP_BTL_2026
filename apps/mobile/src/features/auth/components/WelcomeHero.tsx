import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Mascot, SpeechBubble, WelcomeArt } from '../../../shared/brand';
import { Label } from '../../../shared/ui';

export function WelcomeHero({
  authOpen,
  focused,
  consent,
  intent,
}: {
  authOpen: boolean;
  focused: string | null;
  consent: boolean;
  intent: 'login' | 'register';
}) {
  if (!authOpen) {
    return (
      <>
        <WelcomeArt />
        <View style={styles.welcomeCopy}>
          <Label muted>
            Một nơi để là chính mình, tìm người cùng nhịp và bắt đầu câu chuyện
            của bạn.
          </Label>
        </View>
      </>
    );
  }

  return (
    <View style={styles.greeting}>
      <Mascot
        size={104}
        lively
        pose={focused ? 'listen' : consent ? 'celebrate' : 'point'}
      />
      <View style={styles.greetingText}>
        <SpeechBubble>
          {focused === 'email'
            ? 'Mầm nghe đây! Một email để câu chuyện có nơi bắt đầu.'
            : focused === 'password'
              ? 'Mật khẩu là bí mật của bạn. Mầm chỉ đứng bên cổ vũ thôi!'
              : consent
                ? 'Sẵn sàng rồi! Mình cùng bắt đầu nhé.'
                : intent === 'register'
                  ? 'Bắt đầu câu chuyện của bạn'
                  : 'Mừng bạn quay lại'}
        </SpeechBubble>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  welcomeCopy: { gap: 10 },
  greetingText: { flex: 1 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
