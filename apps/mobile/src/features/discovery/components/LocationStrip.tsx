import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OwnLocationStatus, Preferences } from '../../../shared/api';
import { PinIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Button, Palette, Panel, useSemanticColors } from '../../../shared/ui';

export function LocationStrip({
  appliedPreferences,
  locationStatus,
  busy,
  onUpdateLocation,
  onOpenSettings,
}: {
  appliedPreferences: Preferences | null;
  locationStatus: OwnLocationStatus | null;
  busy: boolean;
  onUpdateLocation: () => void;
  onOpenSettings: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const [expanded, setExpanded] = useState(false);

  return (
    <Panel style={styles.locationPanel}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Chi tiết vị trí và bán kính"
        onPress={() => setExpanded(value => !value)}
        style={styles.locationHeaderRow}
      >
        <View
          style={[
            styles.locationIconBadge,
            { backgroundColor: semantic.accentSoft },
          ]}
        >
          <PinIcon size={18} color={p.accent} />
        </View>
        <View style={styles.locationHeaderTextWrap}>
          <Text style={[styles.locationRadiusTitle, { color: p.ink }]}>
            {appliedPreferences
              ? `Bán kính đã lưu: ${appliedPreferences.radiusKm} km`
              : 'Chưa tải được bán kính đã lưu.'}
          </Text>
          <Text style={[styles.locationMetaText, { color: p.muted }]}>
            {locationStatus
              ? locationStatus.hasLocation
                ? `Vị trí đã lưu trên máy chủ: ${
                    locationStatus.updatedAt
                      ? new Date(locationStatus.updatedAt).toLocaleString(
                          'vi-VN',
                        )
                      : 'Chưa có thời điểm lưu.'
                  }`
                : 'Bạn chưa lưu vị trí riêng.'
              : 'Chưa tải được trạng thái vị trí.'}
          </Text>
        </View>
      </Pressable>

      {locationStatus && (
        <Text style={[styles.locationMetaText, { color: p.muted }]}>
          {locationStatus.hasLocation
            ? 'Tâm bộ lọc là vị trí đã lưu. Cập nhật GPS nếu bạn đã di chuyển.'
            : 'Chưa áp dụng bán kính vì bạn chưa lưu vị trí riêng.'}
        </Text>
      )}
      {expanded && (
        <Text style={[styles.locationMetaText, { color: p.muted }]}>
          Lấy GPS một lần khi bạn yêu cầu. Chỉ lưu sau khi bạn đồng ý; không
          theo dõi nền.
        </Text>
      )}
      <View style={styles.locationButtonsRow}>
        <View style={styles.flexBtn}>
          <Button
            compact
            pill
            label="Cập nhật vị trí"
            disabled={busy}
            onPress={onUpdateLocation}
          />
        </View>
        <View style={styles.flexBtn}>
          <Button
            compact
            pill
            label="Mở cài đặt vị trí"
            disabled={busy}
            onPress={onOpenSettings}
          />
        </View>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  locationPanel: { padding: 14, gap: 10, borderRadius: 20 },
  locationHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locationIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationHeaderTextWrap: { flex: 1, gap: 2 },
  locationRadiusTitle: { fontFamily: fonts.strong, fontSize: 14 },
  locationMetaText: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18 },
  locationButtonsRow: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
});
