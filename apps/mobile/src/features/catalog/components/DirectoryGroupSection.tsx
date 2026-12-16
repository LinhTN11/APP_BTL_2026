import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  Palette,
  Panel,
  SectionHeader,
  useSemanticColors,
} from '../../../shared/ui';
import {
  screenStatusLabel,
  type ScreenDefinition,
  type ScreenId,
} from '../screenCatalog';

export function DirectoryGroupSection({
  group,
  screens,
  onOpen,
}: {
  group: string;
  screens: readonly ScreenDefinition[];
  onOpen: (id: ScreenId) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <View style={styles.group}>
      <SectionHeader title={group} subtitle={`${screens.length} màn`} />
      {screens.map(screen => {
        const statusColor =
          screen.status === 'active'
            ? semantic.success
            : screen.status === 'partial'
              ? semantic.warning
              : screen.status === 'planned'
                ? p.error
                : p.muted;
        return (
          <Pressable
            key={screen.id}
            testID={`screen-${screen.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${screen.id}, ${screen.title}, ${screenStatusLabel[screen.status]}`}
            onPress={() => onOpen(screen.id)}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Panel style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={[styles.screenId, { color: p.accent }]}>
                  {screen.id}
                </Text>
                <Text style={[styles.rowTitle, { color: p.ink }]}>
                  {screen.title}
                </Text>
                <Text style={[styles.status, { color: statusColor }]}>
                  {screenStatusLabel[screen.status]}
                </Text>
              </View>
              <Text style={[styles.summary, { color: p.muted }]}>
                {screen.summary}
              </Text>
              <Text style={[styles.featureRef, { color: p.muted }]}>
                {screen.features}
              </Text>
            </Panel>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  row: { padding: 14, gap: 7, borderRadius: 18 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  screenId: { fontFamily: fonts.strong, fontSize: 13 },
  rowTitle: { flex: 1, fontFamily: fonts.strong, fontSize: 14 },
  status: { fontFamily: fonts.strong, fontSize: 11 },
  summary: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18 },
  featureRef: { fontFamily: fonts.strong, fontSize: 10 },
  pressed: { opacity: 0.78 },
});
