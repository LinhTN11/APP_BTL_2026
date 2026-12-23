import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import type { CatalogItem, ChatCatalog } from '../chatApi';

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

  const items = useMemo<CatalogItem[]>(() => {
    if (!catalog) return [];
    const rich =
      catalog.items && catalog.items.length > 0
        ? catalog.items.filter(item => item.kind === tab)
        : (tab === 'gif' ? catalog.gifs : catalog.stickers).map(id => ({
            id,
            codepoint: '',
            label: id,
            category: '',
            kind: tab,
            url: '',
            previewUrl: '',
            lottieUrl: '',
            tags: [id],
          }));
    const q = query.trim().toLowerCase();
    if (!q) return rich.slice(0, 36);
    return rich
      .filter(
        item =>
          item.id.toLowerCase().includes(q) ||
          item.label.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.tags ?? []).some(tag => tag.toLowerCase().includes(q)),
      )
      .slice(0, 36);
  }, [catalog, tab, query]);

  const gifCount = catalog?.gifs.length ?? 0;
  const stickerCount = catalog?.stickers.length ?? 0;

  return (
    <Panel style={styles.catalogPanel}>
      <View style={styles.headerRow}>
        <Text style={[styles.catalogTitle, { color: p.ink }]}>
          Sticker &amp; GIF động
        </Text>
        <View style={[styles.demoPill, { backgroundColor: semantic.accentSoft }]}>
          <Text style={[styles.demoText, { color: p.accent }]}>
            {catalog?.provider === 'google-noto-emoji'
              ? 'Google Noto'
              : 'Danh mục'}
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
                label={`GIF động (${gifCount})`}
                onPress={() => setTab('gif')}
              />
            </View>
            <View style={styles.tabSlot}>
              <Button
                compact
                pill
                primary={tab === 'sticker'}
                label={`Sticker (${stickerCount})`}
                onPress={() => setTab('sticker')}
              />
            </View>
          </View>

          <Field
            label="Tìm nhanh"
            value={query}
            onChangeText={setQuery}
            placeholder="Tìm tim, cười, cà phê, chào…"
          />

          {items.length === 0 ? (
            <Label muted>Không tìm thấy mục phù hợp.</Label>
          ) : (
            <ScrollView
              nestedScrollEnabled
              style={styles.gridScroll}
              contentContainerStyle={styles.grid}
            >
              {items.map(item => (
                <Pressable
                  key={`${tab}-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={item.label || item.id}
                  disabled={disabled}
                  onPress={() => onSelect(tab, item.id)}
                  style={({ pressed }) => [
                    styles.tile,
                    {
                      backgroundColor: p.soft,
                      borderColor: p.border,
                      opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  {item.previewUrl ? (
                    <Image
                      source={{ uri: item.previewUrl }}
                      style={styles.tileImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <Text style={[styles.tileKind, { color: p.accent }]}>
                      {tab === 'gif' ? 'GIF' : 'STICKER'}
                    </Text>
                  )}
                  <Text
                    numberOfLines={1}
                    style={[styles.tileLabel, { color: p.ink }]}
                  >
                    {item.label || item.id}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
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
  gridScroll: { maxHeight: 240 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '31%',
    minHeight: 82,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tileImage: { width: 46, height: 46 },
  tileKind: { fontFamily: fonts.strong, fontSize: 10, letterSpacing: 0.6 },
  tileLabel: { fontFamily: fonts.strong, fontSize: 11, textAlign: 'center' },
});
