import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Field, Palette } from '../../../shared/ui';

export function ChatComposer({
  draft,
  catalogOpen,
  catalogBusy,
  taskBusy,
  hasFailed,
  onChangeDraft,
  onToggleCatalog,
  onPickImage,
  onSend,
}: {
  draft: string;
  catalogOpen: boolean;
  catalogBusy: boolean;
  taskBusy: boolean;
  hasFailed: boolean;
  onChangeDraft: (value: string) => void;
  onToggleCatalog: () => void;
  onPickImage?: () => void;
  onSend: () => void;
}) {
  const p = React.useContext(Palette);
  const canSend = !taskBusy && !hasFailed && !!draft.trim() && draft.length <= 2000;

  return (
    <View style={[styles.wrap, { backgroundColor: p.bg, borderTopColor: p.border }]}>
      <Button
        iconOnly
        circleSize={42}
        secondary={catalogOpen}
        label={catalogOpen ? 'Đóng GIF' : 'GIF / sticker'}
        disabled={taskBusy || catalogBusy || hasFailed}
        icon={
          <Text style={[styles.glyph, { color: catalogOpen ? p.accent : p.ink }]}>
            {catalogOpen ? '×' : '☺'}
          </Text>
        }
        onPress={onToggleCatalog}
      />
      {onPickImage && (
        <Button
          iconOnly
          circleSize={42}
          label="Gửi ảnh"
          disabled={taskBusy || hasFailed}
          icon={
            <Text style={[styles.photoGlyph, { color: p.ink }]}>▣</Text>
          }
          onPress={onPickImage}
        />
      )}
      <View style={styles.input}>
        <Field
          label="Tin nhắn (tối đa 2000 ký tự)"
          value={draft}
          multiline
          compact
          pill
          showLabel={false}
          placeholder="Soạn tin nhắn"
          onChangeText={onChangeDraft}
          rightAction={
            <Button
              iconOnly
              primary={canSend}
              circleSize={34}
              label="Gửi tin nhắn"
              disabled={!canSend}
              icon={
                <Text style={[styles.arrow, { color: canSend ? p.onPrimary : p.muted }]}>
                  ↑
                </Text>
              }
              onPress={onSend}
            />
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  input: { flex: 1 },
  glyph: { fontSize: 21, lineHeight: 24 },
  photoGlyph: { fontSize: 18, lineHeight: 21 },
  arrow: { fontSize: 18, lineHeight: 21, fontWeight: '800' },
});
