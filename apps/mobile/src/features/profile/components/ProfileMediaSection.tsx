import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { Api, Media } from '../../../shared/api';
import {
  Button,
  Label,
  Palette,
  Panel,
  Title,
  confirmAction,
} from '../../../shared/ui';

export function ProfileMediaSection({
  api,
  media,
  busy,
  onDelete,
  onMoveFirst,
  onUpload,
}: {
  api: Api;
  media: Media[];
  busy: boolean;
  onDelete: (id: string) => void;
  onMoveFirst: (id: string) => void;
  onUpload: () => void;
}) {
  const p = React.useContext(Palette);

  return (
    <Panel style={styles.sectionCard}>
      <Title>{`Ảnh của bạn (${media.length}/9)`}</Title>
      <Label muted>Thêm tối đa 9 ảnh để mọi người hiểu hơn về bạn.</Label>
      <View style={styles.mediaGrid}>
        {media.map((item, index) => (
          <View
            key={item.id}
            style={[
              styles.mediaItemCard,
              { backgroundColor: p.soft, borderColor: p.border },
            ]}
          >
            {item.kind === 'image' && (
              <Image
                source={api.mediaSource(item.url)}
                accessibilityLabel={`Ảnh ${index + 1}`}
                style={styles.mediaThumb}
              />
            )}
            <View style={styles.mediaActions}>
              <Button
                compact
                label={`Xoá ảnh ${index + 1}`}
                disabled={busy}
                onPress={() =>
                  confirmAction('Xoá ảnh?', 'Ảnh sẽ xoá khỏi hồ sơ.', () => {
                    onDelete(item.id);
                  })
                }
              />
              {index > 0 && (
                <Button
                  compact
                  label={`Đưa ảnh ${index + 1} lên đầu`}
                  disabled={busy}
                  onPress={() => onMoveFirst(item.id)}
                />
              )}
            </View>
          </View>
        ))}
      </View>
      <Button
        label="Chọn ảnh / tải lên"
        disabled={busy || media.length >= 9}
        onPress={onUpload}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  sectionCard: { padding: 18, gap: 14, borderRadius: 20 },
  mediaGrid: { gap: 14 },
  mediaItemCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    alignItems: 'center',
  },
  mediaThumb: { width: 120, height: 120, borderRadius: 14 },
  mediaActions: { width: '100%', gap: 8 },
});
