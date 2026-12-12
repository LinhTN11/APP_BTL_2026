import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Mascot, SpeechBubble, WelcomeArt } from '../../../shared/brand';
import { LockIcon, ShieldIcon, SparkleIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Label, Palette } from '../../../shared/ui';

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
  const p = React.useContext(Palette);

  if (!authOpen) {
    return (
      <>
        <WelcomeArt />
        <View style={styles.welcomeCopy}>
          <Label muted>
            Một nơi để là chính mình, tìm người cùng nhịp và bắt đầu câu chuyện
            của bạn.
          </Label>
          <View style={styles.trustRow}>
            <View
              style={[
                styles.trustBadge,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <ShieldIcon size={13} color={p.accent} />
              <Text style={[styles.trustText, { color: p.ink }]}>
                18+ an toàn
              </Text>
            </View>
            <View
              style={[
                styles.trustBadge,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <LockIcon size={13} color={p.accent} />
              <Text style={[styles.trustText, { color: p.ink }]}>
                Riêng tư vị trí
              </Text>
            </View>
            <View
              style={[
                styles.trustBadge,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <SparkleIcon size={13} color={p.accent} />
              <Text style={[styles.trustText, { color: p.ink }]}>
                Kết nối thật
              </Text>
            </View>
          </View>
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
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  trustText: { fontFamily: fonts.strong, fontSize: 12 },
  greetingText: { flex: 1 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
