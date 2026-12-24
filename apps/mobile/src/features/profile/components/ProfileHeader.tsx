import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  CaretRight,
  GearSix,
  SealCheck,
} from 'phosphor-react-native';
import type { Api, Profile } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Palette,
  SkeletonBox,
  SkeletonImage,
  useSemanticColors,
} from '../../../shared/ui';

export function ProfileHeader({
  api,
  profile,
  onOpenPreview,
  onOpenPhotos,
  onOpenVerification,
  onOpenSettings,
}: {
  api: Api;
  profile: Profile | null;
  onOpenPreview: () => void;
  onOpenPhotos: () => void;
  onOpenVerification: () => void;
  onOpenSettings: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const photos = (profile?.media ?? []).filter(item => item.kind === 'image');
  const firstPhoto = photos[0];
  const secondPhoto = photos[1];
  const isVerified =
    profile?.verification?.mode === 'real' &&
    profile.verification.status === 'verified';
  const displayName = profile?.displayName?.trim() || 'Hồ sơ mới';
  const initial = displayName.slice(0, 1).toUpperCase() || '?';

  const circleBg = semantic.isDark ? '#1D2028' : '#FFFFFF';

  if (!profile) {
    return (
      <View style={styles.container}>
        <View style={styles.leftGroup}>
          <SkeletonBox width={76} height={76} borderRadius={22} />
          <View style={styles.identityCol}>
            <SkeletonBox width={132} height={24} borderRadius={10} />
            <SkeletonBox width={108} height={28} borderRadius={999} />
          </View>
        </View>
        <View style={styles.rightActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cài đặt"
            onPress={onOpenSettings}
            style={({ pressed }) => [
              styles.circleBtn,
              { backgroundColor: circleBg },
              pressed && styles.pressed,
            ]}
          >
            <GearSix size={21} weight="fill" color={p.ink} />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photos.length ? 'Xem trước hồ sơ' : 'Thêm ảnh hồ sơ'}
          onPress={photos.length ? onOpenPreview : onOpenPhotos}
          style={({ pressed }) => [styles.stackWrap, pressed && styles.pressed]}
        >
          {secondPhoto && (
            <SkeletonImage
              source={api.mediaSource(secondPhoto.url)}
              skeletonBorderRadius={16}
              style={[
                styles.stackBack,
                { borderColor: p.bg, backgroundColor: p.soft },
              ]}
            />
          )}
          {firstPhoto ? (
            <SkeletonImage
              source={api.mediaSource(firstPhoto.url)}
              skeletonBorderRadius={18}
              style={[
                styles.stackFront,
                secondPhoto && styles.stackFrontOffset,
                { borderColor: p.bg, backgroundColor: p.soft },
              ]}
            />
          ) : (
            <View
              style={[
                styles.stackFront,
                styles.fallbackThumb,
                {
                  backgroundColor: semantic.accentSoft,
                  borderColor: p.accent,
                },
              ]}
            >
              <Text style={[styles.fallbackInitial, { color: p.accent }]}>
                {initial}
              </Text>
            </View>
          )}
        </Pressable>

        <View style={styles.identityCol}>
          <View style={styles.nameRow}>
            <Text
              numberOfLines={1}
              style={[styles.displayName, { color: p.ink }]}
            >
              {displayName}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isVerified ? 'Đã xác minh hồ sơ' : 'Mở xác minh selfie'
              }
              hitSlop={8}
              onPress={onOpenVerification}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <SealCheck
                size={23}
                weight="fill"
                color={isVerified ? '#3B82F6' : semantic.isDark ? '#8C8B94' : p.muted}
              />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xem trước"
            disabled={!profile}
            onPress={onOpenPreview}
            style={({ pressed }) => [
              styles.previewRow,
              pressed && styles.pressed,
              !profile && styles.disabled,
            ]}
          >
            <Text style={[styles.previewText, { color: p.ink }]}>
              Xem trước
            </Text>
            <CaretRight size={14} weight="bold" color={p.ink} />
          </Pressable>
        </View>
      </View>

      <View style={styles.rightActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cài đặt"
          onPress={onOpenSettings}
          style={({ pressed }) => [
            styles.circleBtn,
            { backgroundColor: circleBg },
            pressed && styles.pressed,
          ]}
        >
          <GearSix size={21} weight="fill" color={p.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 2,
    paddingBottom: 2,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
    minWidth: 0,
  },
  stackWrap: {
    width: 66,
    height: 68,
    position: 'relative',
    justifyContent: 'center',
  },
  stackBack: {
    position: 'absolute',
    width: 48,
    height: 58,
    borderRadius: 12,
    right: 0,
    top: 4,
    borderWidth: 2,
    transform: [{ rotate: '6deg' }],
  },
  stackFront: {
    width: 54,
    height: 62,
    borderRadius: 12,
    borderWidth: 2,
  },
  stackFrontOffset: {
    transform: [{ rotate: '-5deg' }],
  },
  fallbackThumb: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  fallbackInitial: {
    fontFamily: fonts.display,
    fontSize: 24,
  },
  identityCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  displayName: {
    fontFamily: fonts.strong,
    fontSize: 26,
    lineHeight: 32,
    flexShrink: 1,
    letterSpacing: -0.3,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    paddingVertical: 2,
  },
  previewText: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 20,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
});
