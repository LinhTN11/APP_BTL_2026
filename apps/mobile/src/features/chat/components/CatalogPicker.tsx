import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../../shared/theme/typography';
import { Button, Feedback, Label, Palette, Panel, type Task } from '../../../shared/ui';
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

  return (
    <Panel style={styles.catalogPanel}>
      <Text style={[styles.catalogTitle, { color: p.ink }]}>
        GIF và sticker
      </Text>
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
          <Label muted>GIF</Label>
          <View style={styles.catalogItems}>
            {catalog.gifs.map(catalogId => (
              <Button
                key={`gif-${catalogId}`}
                compact
                pill
                label={catalogId}
                disabled={disabled}
                onPress={() => onSelect('gif', catalogId)}
              />
            ))}
          </View>
          <Label muted>Sticker</Label>
          <View style={styles.catalogItems}>
            {catalog.stickers.map(catalogId => (
              <Button
                key={`sticker-${catalogId}`}
                compact
                pill
                label={catalogId}
                disabled={disabled}
                onPress={() => onSelect('sticker', catalogId)}
              />
            ))}
          </View>
        </>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  catalogPanel: { gap: 10, padding: 14, borderRadius: 18 },
  catalogTitle: { fontFamily: fonts.strong, fontSize: 15 },
  catalogItems: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
