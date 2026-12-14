import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Field, GlassSurface } from '../../../shared/ui';

export function ChatComposer({
  draft,
  catalogOpen,
  catalogBusy,
  taskBusy,
  hasFailed,
  onChangeDraft,
  onToggleCatalog,
  onSend,
}: {
  draft: string;
  catalogOpen: boolean;
  catalogBusy: boolean;
  taskBusy: boolean;
  hasFailed: boolean;
  onChangeDraft: (value: string) => void;
  onToggleCatalog: () => void;
  onSend: () => void;
}) {
  return (
    <GlassSurface style={styles.composerBar}>
      <View style={styles.composerInputField}>
        <Field
          label="Tin nhắn (tối đa 2000 ký tự)"
          value={draft}
          multiline
          compact
          showLabel={false}
          placeholder="Gieo một lời chào…"
          onChangeText={onChangeDraft}
        />
      </View>
      <Button
        compact
        pill
        label={catalogOpen ? 'Đóng GIF' : 'GIF / sticker'}
        disabled={taskBusy || catalogBusy || hasFailed}
        onPress={onToggleCatalog}
      />
      <Button
        compact
        pill
        label="Gửi tin nhắn"
        primary
        disabled={
          taskBusy || hasFailed || !draft.trim() || draft.length > 2000
        }
        onPress={onSend}
      />
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  composerBar: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 8,
    gap: 8,
    borderRadius: 26,
  },
  composerInputField: { flex: 1 },
});
