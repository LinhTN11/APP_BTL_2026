import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Field, Label, Page, Panel, Title } from '../../../shared/ui';
import { DirectoryGroupSection } from '../components/DirectoryGroupSection';
import { screenCatalog, type ScreenId } from '../screenCatalog';

const groupOrder = [
  'Tài khoản',
  'Hồ sơ',
  'Khám phá & kết nối',
  'Trò chuyện',
  'Cá nhân hóa',
  'An toàn',
  'Hẹn hò & địa điểm',
  'AI & gói',
  'Lịch & cài đặt',
];

export function FeatureDirectory({
  onBack,
  onOpen,
}: {
  onBack: () => void;
  onOpen: (id: ScreenId) => void;
}) {
  const [query, setQuery] = useState('');
  const screens = useMemo(
    () =>
      screenCatalog.filter(
        screen =>
          (__DEV__ || screen.status !== 'development') &&
          `${screen.id} ${screen.title} ${screen.summary} ${screen.features}`
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase()),
      ),
    [query],
  );
  const groups = groupOrder
    .map(group => ({
      group,
      screens: screens.filter(screen => screen.group === group),
    }))
    .filter(group => group.screens.length > 0);

  return (
    <Page bottomInset={18}>
      <Button compact label="Quay lại Hồ sơ" onPress={onBack} />
      <View style={styles.intro}>
        <Title>Tất cả màn hình</Title>
        <Label muted>
          Danh mục S01–S60 theo prototype đã duyệt. Màn chưa có backend được
          đánh dấu rõ và không giả lập thao tác thành công.
        </Label>
      </View>
      <Field
        label="Tìm theo mã, tên hoặc chức năng"
        value={query}
        onChangeText={setQuery}
        placeholder="Ví dụ: S44 hoặc kế hoạch hẹn"
      />
      <Label muted>
        {screens.length} màn đang hiển thị
        {__DEV__ ? ' · S60 chỉ dành development' : ''}
      </Label>
      {groups.length === 0 ? (
        <Panel style={styles.empty}>
          <Title>Không tìm thấy màn hình</Title>
          <Label muted>Thử từ khóa khác hoặc tìm theo mã S01–S60.</Label>
        </Panel>
      ) : (
        groups.map(({ group, screens: groupScreens }) => (
          <DirectoryGroupSection
            key={group}
            group={group}
            screens={groupScreens}
            onOpen={onOpen}
          />
        ))
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  empty: { gap: 8, padding: 18 },
});
