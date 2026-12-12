import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Preferences } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Field,
  Palette,
  Panel,
  SectionHeader,
} from '../../../shared/ui';

const genderChoices = [
  ['female', 'Nữ'],
  ['male', 'Nam'],
  ['other', 'Khác'],
] as const;

const numericFields = [
  ['minAge', 'Tuổi tối thiểu'],
  ['maxAge', 'Tuổi tối đa'],
  ['radiusKm', 'Bán kính km'],
] as const;

export function DiscoveryFiltersPanel({
  preferences,
  busy,
  onToggleGender,
  onChangeNumber,
  onSave,
}: {
  preferences: Preferences;
  busy: boolean;
  onToggleGender: (value: string) => void;
  onChangeNumber: (key: 'minAge' | 'maxAge' | 'radiusKm', value: number) => void;
  onSave: () => void;
}) {
  const p = React.useContext(Palette);

  return (
    <Panel style={styles.filtersPanel}>
      <SectionHeader
        title="Bộ lọc tìm kiếm"
        subtitle="Áp dụng trực tiếp ở máy chủ"
      />
      <View style={styles.filterGenderGroup}>
        <Text style={[styles.filterSubLabel, { color: p.ink }]}>
          Bạn muốn gặp ai?
        </Text>
        {genderChoices.map(([value, label]) => (
          <Checkbox
            key={value}
            label={label}
            checked={preferences.genders.includes(value)}
            disabled={busy}
            onChange={() => onToggleGender(value)}
          />
        ))}
      </View>
      <View style={styles.rangeGrid}>
        {numericFields.map(([key, label]) => (
          <View key={key} style={styles.rangeCol}>
            <Field
              label={label}
              numeric
              editable={!busy}
              value={String(preferences[key])}
              onChangeText={text => onChangeNumber(key, Number(text))}
            />
          </View>
        ))}
      </View>
      <Button
        label="Lưu bộ lọc"
        primary
        pill
        disabled={busy || !preferences.genders.length}
        onPress={onSave}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  filtersPanel: { padding: 18, gap: 14, borderRadius: 22 },
  filterGenderGroup: { gap: 8 },
  filterSubLabel: { fontFamily: fonts.strong, fontSize: 13.5 },
  rangeGrid: { gap: 10 },
  rangeCol: { width: '100%' },
});
