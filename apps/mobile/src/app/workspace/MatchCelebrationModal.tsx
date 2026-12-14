import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import type { Match } from '../../shared/api';
import { Mascot, SpeechBubble } from '../../shared/brand';
import { HeartIcon, SparkleIcon } from '../../shared/icons';
import { fonts } from '../../shared/theme/typography';
import { Button, Palette, Panel, useSemanticColors } from '../../shared/ui';

export function MatchCelebrationModal({
  match,
  onClose,
  onSayHi,
}: {
  match: Match | null;
  onClose: () => void;
  onSayHi: (match: Match) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <Modal
      visible={!!match}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalScrim}>
        <Panel style={styles.matchModalCard}>
          <View style={styles.matchBadgeRow}>
            <View
              style={[
                styles.matchBadge,
                { backgroundColor: semantic.accentSoft, borderColor: p.accent },
              ]}
            >
              <SparkleIcon size={14} color={p.accent} />
              <Text style={[styles.matchBadgeText, { color: p.accent }]}>
                Tương hợp mới
              </Text>
            </View>
          </View>
          <View style={styles.matchMascotWrap}>
            <Mascot size={120} lively pose="celebrate" />
          </View>
          <Text style={[styles.matchModalTitle, { color: p.ink }]}>
            Hai bạn đã thích nhau!
          </Text>
          <SpeechBubble>
            {`Bạn và ${
              match?.otherUser.displayName ?? 'người ấy'
            } đã kết nối. Gửi một lời chào nhẹ nhàng ngay nhé!`}
          </SpeechBubble>
          <View style={styles.matchModalActions}>
            <Button
              primary
              pill
              icon={<HeartIcon size={18} color={p.onPrimary} filled />}
              label="Gửi lời chào ngay"
              onPress={() => {
                if (match) {
                  onSayHi(match);
                }
              }}
            />
            <Button pill label="Tiếp tục khám phá" onPress={onClose} />
          </View>
        </Panel>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalScrim: {
    flex: 1,
    backgroundColor: 'rgba(17, 17, 22, 0.62)',
    justifyContent: 'center',
    padding: 22,
  },
  matchModalCard: {
    padding: 24,
    gap: 14,
    borderRadius: 28,
    alignItems: 'center',
  },
  matchBadgeRow: { alignItems: 'center' },
  matchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  matchBadgeText: { fontFamily: fonts.strong, fontSize: 12.5 },
  matchMascotWrap: { marginVertical: -6 },
  matchModalTitle: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 32,
    textAlign: 'center',
  },
  matchModalActions: { width: '100%', gap: 10, marginTop: 4 },
});
