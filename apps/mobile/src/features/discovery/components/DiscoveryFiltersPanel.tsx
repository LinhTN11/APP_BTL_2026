import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { EntitlementSummary, Preferences } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Choice,
  Field,
  Label,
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
  entitlement,
  busy,
  onToggleGender,
  onChangeNumber,
  onChangeAdvanced,
  onOpenPremium,
  onSave,
}: {
  preferences: Preferences;
  entitlement?: EntitlementSummary | null;
  busy: boolean;
  onToggleGender: (value: string) => void;
  onChangeNumber: (key: 'minAge' | 'maxAge' | 'radiusKm', value: number) => void;
  onChangeAdvanced?: (
    patch: NonNullable<Preferences['advancedFilters']>,
  ) => void;
  onOpenPremium?: () => void;
  onSave: () => void;
}) {
  const p = React.useContext(Palette);
  const canUseAdvanced = !!entitlement?.features?.advancedFilters;
  const adv = preferences.advancedFilters ?? {};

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

      <View style={[styles.advancedBox, { borderColor: p.border }]}>
        <Text style={[styles.filterSubLabel, { color: p.ink }]}>
          Bộ lọc nâng cao (S25 · Gặp Plus / Gold)
        </Text>
        {!canUseAdvanced ? (
          <View style={styles.lockedRow}>
            <Label muted>
              Lọc theo mục đích, chiều cao, con cái, học vấn, tôn giáo và quê
              quán yêu cầu gói Gặp Plus hoặc Gold.
            </Label>
            {onOpenPremium && (
              <Button
                compact
                pill
                secondary
                label="Xem gói Plus & Gold"
                onPress={onOpenPremium}
              />
            )}
          </View>
        ) : (
          <View style={styles.advancedFields}>
            <Choice
              label="Mục đích hẹn hò"
              value={adv.datingGoal ?? ''}
              disabled={busy}
              options={[
                ['', 'Tất cả'],
                ['relationship', 'Lâu dài'],
                ['friendship', 'Tình bạn'],
                ['casual', 'Nhẹ nhàng'],
                ['unsure', 'Chưa rõ'],
              ]}
              onChange={value =>
                onChangeAdvanced?.({ datingGoal: value || null })
              }
            />
            <Choice
              label="Con cái"
              value={adv.children ?? ''}
              disabled={busy}
              options={[
                ['', 'Tất cả'],
                ['none', 'Chưa có con'],
                ['have', 'Đã có con'],
                ['want', 'Muốn có con'],
                ['unsure', 'Chưa chắc chắn'],
              ]}
              onChange={value =>
                onChangeAdvanced?.({ children: value || null })
              }
            />
            <Field
              label="Chiều cao tối thiểu (cm)"
              numeric
              editable={!busy}
              value={adv.minHeightCm != null ? String(adv.minHeightCm) : ''}
              onChangeText={text => {
                const n = text.trim() ? Number(text) : null;
                onChangeAdvanced?.({
                  minHeightCm: n !== null && Number.isFinite(n) ? n : null,
                });
              }}
            />
            <Field
              label="Chiều cao tối đa (cm)"
              numeric
              editable={!busy}
              value={adv.maxHeightCm != null ? String(adv.maxHeightCm) : ''}
              onChangeText={text => {
                const n = text.trim() ? Number(text) : null;
                onChangeAdvanced?.({
                  maxHeightCm: n !== null && Number.isFinite(n) ? n : null,
                });
              }}
            />
            <Field
              label="Học vấn"
              editable={!busy}
              value={adv.education ?? ''}
              onChangeText={text => onChangeAdvanced?.({ education: text })}
            />
            <Field
              label="Tôn giáo"
              editable={!busy}
              value={adv.religion ?? ''}
              onChangeText={text => onChangeAdvanced?.({ religion: text })}
            />
            <Field
              label="Quê quán"
              editable={!busy}
              value={adv.hometown ?? ''}
              onChangeText={text => onChangeAdvanced?.({ hometown: text })}
            />
          </View>
        )}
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
  advancedBox: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  lockedRow: { gap: 8, alignItems: 'flex-start' },
  advancedFields: { gap: 10 },
});
