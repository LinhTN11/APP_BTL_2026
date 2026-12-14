import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import { Label, Palette, Panel, SectionHeader } from '../../../shared/ui';

export function PrototypePointsCard({
  points,
}: {
  points: readonly string[];
}) {
  const p = React.useContext(Palette);

  return (
    <Panel style={styles.card}>
      <SectionHeader title="Lưu ý & phạm vi" />
      <View style={styles.list}>
        {points.map(point => (
          <Text key={point} style={[styles.point, { color: p.muted }]}>
            {`• ${point}`}
          </Text>
        ))}
      </View>
      <View style={[styles.unavailableBox, { backgroundColor: p.soft }]}>
        <Text style={[styles.unavailableTitle, { color: p.accent }]}>
          Chưa khả dụng
        </Text>
        <Label muted>
          Giao diện này chưa thực hiện thao tác nghiệp vụ. Các quyền lợi,
          provider, đặt lịch, SOS hoặc kết quả AI sẽ không được giả làm thật.
        </Label>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10, borderRadius: 20 },
  list: { gap: 6 },
  point: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  unavailableBox: { padding: 12, borderRadius: 14, gap: 4, marginTop: 4 },
  unavailableTitle: { fontFamily: fonts.strong, fontSize: 14 },
});
