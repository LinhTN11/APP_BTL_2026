import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Chip,
  Label,
  Page,
  Palette,
  Panel,
  Title,
} from '../../../shared/ui';
import type { ScreenId } from '../../catalog/screenCatalog';
import { PrototypeFieldsCard } from '../components/PrototypeFieldsCard';
import { PrototypeItemsCard } from '../components/PrototypeItemsCard';
import { PrototypePointsCard } from '../components/PrototypePointsCard';
import { PrototypeVisual } from '../components/PrototypeVisual';
import type { PrototypeScreenSpec } from '../types';

export function PlannedScreenView({
  spec,
  onBack,
  onOpenScreen,
}: {
  spec: PrototypeScreenSpec;
  onBack: () => void;
  onOpenScreen?: (id: ScreenId) => void;
}) {
  const p = React.useContext(Palette);

  return (
    <Page bottomInset={18}>
      <Button compact label="Quay lại danh sách" onPress={onBack} />
      <Panel style={styles.hero}>
        <View style={styles.meta}>
          <Chip label={`${spec.id} · ${spec.feature}`} selected />
          <Text style={[styles.status, { color: p.accent }]}>Chưa khả dụng</Text>
        </View>
        <Title>{spec.title}</Title>
        <Label muted>{spec.intro}</Label>
      </Panel>

      <PrototypeVisual spec={spec} />

      {spec.fields && spec.fields.length > 0 && (
        <PrototypeFieldsCard fields={spec.fields} />
      )}

      <PrototypeItemsCard spec={spec} />

      <PrototypePointsCard points={spec.points} />

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          disabled
          style={[
            styles.lockedAction,
            { backgroundColor: p.soft, borderColor: p.border },
          ]}
        >
          <Text style={[styles.lockedActionText, { color: p.muted }]}>
            {`${spec.action ?? 'Thực hiện'} · Chưa khả dụng`}
          </Text>
        </Pressable>
        {spec.next && onOpenScreen && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Xem bước kế tiếp ${spec.next}`}
            onPress={() => onOpenScreen(spec.next as ScreenId)}
            style={({ pressed }) => [
              styles.nextLink,
              { borderColor: p.border },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.nextLinkText, { color: p.accent }]}>
              {`Xem luồng kế tiếp (${spec.next}) ›`}
            </Text>
          </Pressable>
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 10, padding: 18, borderRadius: 22 },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  status: { fontFamily: fonts.strong, fontSize: 12 },
  actions: { gap: 10 },
  lockedAction: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    opacity: 0.72,
  },
  lockedActionText: { fontFamily: fonts.strong, fontSize: 14 },
  nextLink: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  nextLinkText: { fontFamily: fonts.strong, fontSize: 13.5 },
  pressed: { opacity: 0.75 },
});
