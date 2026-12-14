import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  Chip,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  Title,
} from '../../../shared/ui';
import {
  findScreen,
  screenStatusLabel,
  type ScreenId,
} from '../../catalog/screenCatalog';

const dateScreenIds = [
  'S41',
  'S42',
  'S43',
  'S44',
  'S45',
  'S46',
  'S56',
  'S57',
] as const;

export function DatesScreen({
  onOpenScreen,
}: {
  onOpenScreen: (id: ScreenId) => void;
}) {
  const p = React.useContext(Palette);
  return (
    <Page>
      <View style={styles.intro}>
        <Title>Hẹn hò</Title>
        <Label muted>
          Lên kế hoạch cùng người bạn đã kết nối, chọn địa điểm và chia sẻ thông
          tin khi bạn chủ động.
        </Label>
      </View>
      <Panel style={styles.dateHero}>
        <View style={[styles.dateIcon, { backgroundColor: p.soft }]}>
          <Text style={[styles.dateIconText, { color: p.accent }]}>01</Text>
        </View>
        <Text style={[styles.dateHeroTitle, { color: p.ink }]}>
          Kế hoạch hẹn hò
        </Text>
        <Label muted>
          Tạo kế hoạch, gợi ý địa điểm và đồng bộ lịch chưa khả dụng. Chúng tôi
          sẽ không tạo lịch hoặc gửi vị trí khi chưa có API và consent phù hợp.
        </Label>
        <Chip label="Tính năng đang phát triển" />
      </Panel>
      <SectionHeader
        title="Đang được thiết kế"
        subtitle="Chọn một màn để xem giao diện và trạng thái"
      />
      {dateScreenIds.map(id => {
        const screen = findScreen(id);
        if (!screen) {
          return null;
        }
        return (
          <Pressable
            key={screen.id}
            testID={`date-screen-${screen.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${screen.title}, ${screenStatusLabel[screen.status]}`}
            onPress={() => onOpenScreen(screen.id)}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Panel style={styles.dateRow}>
              <View style={styles.dateRowText}>
                <Text style={[styles.rowTitle, { color: p.ink }]}>
                  {screen.title}
                </Text>
                <Text style={[styles.summary, { color: p.muted }]}>
                  {screen.summary}
                </Text>
              </View>
              <Text style={[styles.chevron, { color: p.accent }]}>›</Text>
            </Panel>
          </Pressable>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  pressed: { opacity: 0.78 },
  dateHero: { padding: 20, borderRadius: 24, gap: 12 },
  dateIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateIconText: { fontFamily: fonts.strong, fontSize: 15 },
  dateHeroTitle: { fontFamily: fonts.strong, fontSize: 18 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 18,
  },
  dateRowText: { flex: 1, gap: 4 },
  rowTitle: { fontFamily: fonts.strong, fontSize: 14 },
  summary: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18 },
  chevron: { fontSize: 28, lineHeight: 30 },
});
