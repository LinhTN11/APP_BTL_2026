import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import { Palette, Panel, SectionHeader, useSemanticColors } from '../../../shared/ui';
import type { PrototypeScreenSpec } from '../types';

const listTypes = new Set([
  'list',
  'catalog',
  'places',
  'explore',
  'settings',
  'safety',
  'plan',
  'integration',
  'review',
  'result',
  'status',
  'warning',
  'game',
  'share',
  'sos',
  'ai',
  'chat',
  'date',
  'permission',
  'quiz',
  'camera',
]);

export function PrototypeItemsCard({ spec }: { spec: PrototypeScreenSpec }) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  if (!spec.items.length) {
    return null;
  }
  const useMiniRows = listTypes.has(spec.type);

  return (
    <Panel style={styles.card}>
      <SectionHeader title="Nội dung chính" />
      {useMiniRows ? (
        <View style={styles.list}>
          {spec.items.map((item, index) => (
            <View
              key={item}
              style={[
                styles.miniRow,
                index < spec.items.length - 1 && [
                  styles.divider,
                  { borderBottomColor: p.border },
                ],
              ]}
            >
              <View
                style={[styles.badge, { backgroundColor: semantic.accentSoft }]}
              >
                <Text style={[styles.badgeText, { color: p.accent }]}>
                  {index === 0 ? '•' : String(index + 1).padStart(2, '0')}
                </Text>
              </View>
              <View style={styles.copy}>
                <Text style={[styles.itemTitle, { color: p.ink }]}>{item}</Text>
                <Text style={[styles.itemSub, { color: p.muted }]}>
                  {index === 0
                    ? 'Thông tin minh họa · xem trạng thái'
                    : 'Tùy chọn / trạng thái theo contract'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.choiceList}>
          {spec.items.map(item => (
            <View
              key={item}
              style={[
                styles.choiceRow,
                { backgroundColor: p.soft, borderColor: p.border },
              ]}
            >
              <View style={[styles.choiceMark, { borderColor: p.accent }]} />
              <Text style={[styles.itemTitle, { color: p.ink }]}>{item}</Text>
            </View>
          ))}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12, borderRadius: 20 },
  list: { gap: 4 },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  divider: { borderBottomWidth: 1 },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.strong, fontSize: 12 },
  copy: { flex: 1, gap: 2 },
  itemTitle: { fontFamily: fonts.strong, fontSize: 13.5, flex: 1 },
  itemSub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17 },
  choiceList: { gap: 8 },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  choiceMark: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5 },
});
