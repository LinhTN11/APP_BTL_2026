import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Field, Label, Panel, SectionHeader } from '../../../shared/ui';

export function PrototypeFieldsCard({
  fields,
}: {
  fields: readonly string[];
}) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  return (
    <Panel style={styles.card}>
      <SectionHeader
        title="Thông tin"
        subtitle="Xem trước bố cục · không lưu hoặc gửi dữ liệu"
      />
      {fields.map((label, index) => (
        <Field
          key={label}
          label={label}
          value={drafts[index] ?? ''}
          placeholder={index === 0 ? 'Nhập hoặc chọn…' : 'Chưa chọn'}
          onChangeText={value =>
            setDrafts(previous => ({ ...previous, [index]: value }))
          }
        />
      ))}
      <Label muted>Trường nhập chỉ để xem trước giao diện.</Label>
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12, borderRadius: 20 },
});
