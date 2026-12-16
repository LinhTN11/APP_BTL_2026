import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Feedback,
  Field,
  Label,
  Palette,
  Panel,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import type { ChatCatalog } from '../chatApi';

export function CatalogPicker({
  catalog,
  catalogTask,
  disabled,
  onRetry,
  onSelect,
}: {
  catalog: ChatCatalog | null;
  catalogTask: Task;
  disabled: boolean;
  onRetry: () => void;
  onSelect: (kind: 'gif' | 'sticker', catalogId: string) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const [tab, setTab] = useState<'gif' | 'sticker'>('gif');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    if (!catalog) return [];
    const list = tab === 'gif' ? catalog.gifs : catalog.stickers;
    const q = query.trim().toLowerCase();
    return q ? list.filter(id => id.toLowerCase().includes(q)) : list;
  }, [catalog, tab, query]);

  return (
    <Panel style={styles.catalogPanel}>
      <View style={styles.headerRow}>
        <Text style={[styles.catalogTitle, { color: p.ink }]}>
          GIF và sticker
        </Text>
        <View style={[styles.demoPill, { backgroundColor: semantic.accentSoft }]}>
          <Text style={[styles.demoText, { color: p.accent }]}>
            Catalog mẫu
          </Text>
        </View>
      </View>

      <Feedback task={catalogTask} />
      {catalogTask.error && (
        <Button
          compact
          label="Thử tải danh mục lại"
          disabled={catalogTask.busy}
          onPress={onRetry}
        />
      )}

      {catalog && (
        <>
          <View
            style={[
              styles.tabTrack,
              { backgroundColor: p.soft, borderColor: p.border },
            ]}
          >
            <View style={styles.tabSlot}>
              <Button
                compact
                pill
                primary={tab === 'gif'}
                label={`GIF (${catalog.gifs.length})`}
                onPress={() => setTab('gif')}
              />
            </View>
            <View style={styles.tabSlot}>
              <Button
                compact
                pill
                primary={tab === 'sticker'}
                label={`Sticker (${catalog.stickers.length})`}
                onPress={() => setTab('sticker')}
              />
            </View>
          </View>

          <Field
            label="Tìm nhanh"
            value={query}
            onChangeText={setQuery}
            placeholder="Nhập tên GIF hoặc sticker…"
          />

          {items.length === 0 ? (
            <Label muted>Không tìm thấy mục phù hợp.</Label>
          ) : (
            <View style={styles.grid}>
              {items.map(catalogId => (
                <Pressable
                  key={`${tab}-${catalogId}`}
                  accessibilityRole="button"
                  accessibilityLabel={catalogId}
                  disabled={disabled}
                  onPress={() => onSelect(tab, catalogId)}
                  style={({ pressed }) => [
                    styles.tile,
                    {
                      backgroundColor: p.soft,
                      borderColor: p.border,
                      opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tileKind,
                      { color: p.accent },
                    ]}
                  >
                    {tab === 'gif' ? 'GIF' : 'STICKER'}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={[styles.tileLabel, { color: p.ink }]}
                  >
                    {catalogId}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  catalogPanel: { gap: 10, padding: 14, borderRadius: 18 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catalogTitle: { fontFamily: fonts.strong, fontSize: 15 },
  demoPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  demoText: { fontFamily: fonts.strong, fontSize: 10 },
  tabTrack: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabSlot: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '48%',
    minHeight: 60,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    justifyContent: 'space-between',
    gap: 4,
  },
  tileKind: { fontFamily: fonts.strong, fontSize: 10, letterSpacing: 0.6 },
  tileLabel: { fontFamily: fonts.strong, fontSize: 12.5 },
});
