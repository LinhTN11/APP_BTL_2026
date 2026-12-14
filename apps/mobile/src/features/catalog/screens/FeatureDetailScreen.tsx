import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Chip,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  Title,
} from '../../../shared/ui';
import { PlannedScreenView, findPrototypeSpec } from '../../prototype';
import {
  findScreen,
  screenStatusLabel,
  type ScreenId,
  type WorkspaceDestination,
} from '../screenCatalog';

const destinationLabels: Record<WorkspaceDestination, string> = {
  discover: 'Mở Khám phá',
  matches: 'Mở Kết nối',
  dates: 'Mở Hẹn hò',
  profile: 'Mở Hồ sơ',
  safety: 'Mở Trung tâm an toàn',
};

const statusDetails = {
  active:
    'Luồng hiện có trong ứng dụng và sử dụng API thật. Các biến thể chưa nối riêng vẫn có thể chưa được hỗ trợ.',
  partial:
    'Đã có một phần giao diện hoặc luồng liên quan. Các trạng thái/provider còn thiếu chưa được mô phỏng.',
  planned:
    'Chưa có contract hoặc backend/provider cần thiết. Không có dữ liệu nào được gửi hay lưu từ màn này.',
  development:
    'Chỉ dành cho development; công cụ demo không phải màn hình sản phẩm và chưa được đưa vào bản phát hành.',
} as const;

export function FeatureDetail({
  screenId,
  onBack,
  onNavigate,
  onOpenScreen,
}: {
  screenId: ScreenId;
  onBack: () => void;
  onNavigate: (destination: WorkspaceDestination) => void;
  onOpenScreen?: (id: ScreenId) => void;
}) {
  const p = React.useContext(Palette);
  const screen = findScreen(screenId);

  if (!screen) {
    return (
      <Page>
        <Button compact label="Quay lại danh sách" onPress={onBack} />
        <Panel>
          <Title>Không tìm thấy màn hình</Title>
          <Label muted>Mã màn hình không có trong inventory S01–S60.</Label>
        </Panel>
      </Page>
    );
  }

  const prototypeSpec =
    screen.status === 'planned' ? findPrototypeSpec(screen.id) : undefined;
  if (prototypeSpec) {
    return (
      <PlannedScreenView
        spec={prototypeSpec}
        onBack={onBack}
        onOpenScreen={onOpenScreen}
      />
    );
  }

  const destination =
    'destination' in screen ? screen.destination : undefined;

  return (
    <Page bottomInset={18}>
      <Button compact label="Quay lại danh sách" onPress={onBack} />
      <Panel style={styles.detailHero}>
        <View style={styles.detailMeta}>
          <Chip label={screen.id} selected />
          <Text style={[styles.status, { color: p.accent }]}>
            {screenStatusLabel[screen.status]}
          </Text>
        </View>
        <Title>{screen.title}</Title>
        <Label muted>{screen.summary}</Label>
      </Panel>
      <Panel style={styles.detailPanel}>
        <SectionHeader title="Trạng thái trong ứng dụng" />
        <Label muted>{statusDetails[screen.status]}</Label>
        <View style={[styles.reference, { backgroundColor: p.soft }]}>
          <Text style={[styles.referenceLabel, { color: p.ink }]}>
            Liên quan: {screen.features}
          </Text>
        </View>
      </Panel>
      {destination && screen.status !== 'planned' && (
        <Button
          primary
          label={destinationLabels[destination]}
          onPress={() => onNavigate(destination)}
        />
      )}
      {screen.status === 'planned' && (
        <Panel style={styles.unavailable}>
          <Text style={[styles.unavailableTitle, { color: p.accent }]}>
            Chưa khả dụng
          </Text>
          <Label muted>
            Giao diện này chưa thực hiện thao tác nghiệp vụ. Các quyền lợi,
            provider, đặt lịch, SOS hoặc kết quả AI sẽ không được giả làm thật.
          </Label>
        </Panel>
      )}
      {screen.status === 'development' && (
        <Panel style={styles.unavailable}>
          <Text style={[styles.unavailableTitle, { color: p.muted }]}>
            Công cụ development
          </Text>
          <Label muted>
            Backend Lab cần được triển khai và kiểm soát riêng; màn sản phẩm
            không thay thế công cụ kiểm thử backend.
          </Label>
        </Panel>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  status: { fontFamily: fonts.strong, fontSize: 11 },
  detailHero: { gap: 12, padding: 20, borderRadius: 24 },
  detailMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailPanel: { gap: 12, padding: 18, borderRadius: 20 },
  reference: { borderRadius: 12, padding: 12 },
  referenceLabel: { fontFamily: fonts.strong, fontSize: 12 },
  unavailable: { gap: 8, padding: 18, borderRadius: 20 },
  unavailableTitle: { fontFamily: fonts.strong, fontSize: 16 },
});
