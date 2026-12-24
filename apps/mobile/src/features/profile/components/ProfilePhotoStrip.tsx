import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Plus, WarningCircle } from 'phosphor-react-native';
import type { Api, Media } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, SkeletonImage, useSemanticColors } from '../../../shared/ui';

const SLOT_COUNT = 6;

export function ProfilePhotoStrip({
  api,
  media,
  busy,
  onUpload,
  onOpenPhotos,
}: {
  api: Api;
  media: Media[];
  busy: boolean;
  onUpload: () => void;
  onOpenPhotos: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const images = media.filter(item => item.kind === 'image');
  const needsMore = images.length < 2;
  const remaining = Math.max(0, SLOT_COUNT - images.length);
  const subtitle =
    images.length === 0
      ? 'Thêm ít nhất 1 ảnh'
      : images.length < SLOT_COUNT
        ? `Thêm ${remaining} ảnh khác`
        : `${media.length}/9 ảnh`;

  const cardBg = semantic.isDark ? '#1A1C24' : '#FFFFFF';
  const emptyBg = semantic.isDark ? '#111217' : p.soft;
  const editBg = semantic.isDark ? '#FFFFFF' : p.ink;
  const editFg = semantic.isDark ? '#121216' : p.bg;

  return (
    <View style={styles.section}>
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: p.ink }]}>Ảnh của tôi</Text>
          {needsMore && (
            <WarningCircle size={19} weight="fill" color={p.accent} />
          )}
        </View>
        {images.length < SLOT_COUNT && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={subtitle}
            hitSlop={6}
            disabled={busy}
            onPress={onOpenPhotos}
            style={({ pressed }) => [
              styles.subtitleBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.subtitle, { color: p.accent }]}>
              {subtitle}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <View style={[styles.strip, { backgroundColor: emptyBg }]}>
          {Array.from({ length: SLOT_COUNT }).map((_, index) => {
            const item = images[index];
            const isLast = index === SLOT_COUNT - 1;
            return (
              <Pressable
                key={item ? item.id : `empty-${index}`}
                accessibilityRole="button"
                accessibilityLabel={
                  item ? `Chỉnh sửa ảnh ${index + 1}` : `Thêm ảnh vào ô ${index + 1}`
                }
                disabled={busy}
                onPress={item ? onOpenPhotos : onUpload}
                style={({ pressed }) => [
                  styles.slot,
                  !isLast && {
                    borderRightWidth: 1,
                    borderRightColor: cardBg,
                  },
                  pressed && styles.pressed,
                ]}
              >
                {item ? (
                  <SkeletonImage
                    source={api.mediaSource(item.url)}
                    style={styles.slotImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.emptySlot}>
                    <Plus
                      size={18}
                      weight="regular"
                      color={semantic.isDark ? '#706F78' : p.muted}
                    />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footerRow}>
          <Text style={[styles.hint, { color: p.ink }]}>
            Tăng tới 2 lần Lượt Thích khi có 6 ảnh.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chỉnh sửa"
            disabled={busy}
            onPress={onOpenPhotos}
            style={({ pressed }) => [
              styles.editPill,
              { backgroundColor: editBg },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.editText, { color: editFg }]}>Chỉnh sửa</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  headerBlock: { gap: 3 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontFamily: fonts.strong,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  subtitleBtn: {
    alignSelf: 'flex-start',
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
  },
  card: {
    padding: 14,
    borderRadius: 20,
    gap: 14,
  },
  strip: {
    flexDirection: 'row',
    borderRadius: 12,
    overflow: 'hidden',
    height: 86,
  },
  slot: {
    flex: 1,
    height: '100%',
  },
  slotImage: {
    width: '100%',
    height: '100%',
  },
  emptySlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  hint: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  editPill: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    fontFamily: fonts.strong,
    fontSize: 14,
  },
  pressed: { opacity: 0.72 },
});
