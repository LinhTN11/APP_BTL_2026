import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Api, type Profile } from '../../../shared/api';
import { CheckIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import {
  Chip,
  Palette,
  Panel,
  PaperSurface,
  Title,
  s,
  useSemanticColors,
} from '../../../shared/ui';

const genderLabels: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

const goalLabels: Record<string, string> = {
  relationship: 'Tìm mối quan hệ lâu dài',
  friendship: 'Tìm bạn',
  casual: 'Tìm hiểu nhẹ nhàng',
  unsure: 'Đang tìm hiểu bản thân',
};

const childrenLabels: Record<string, string> = {
  none: 'Chưa có con',
  have: 'Đã có con',
  want: 'Muốn có con',
  unsure: 'Chưa chắc chắn',
  prefer_not_to_say: 'Không chia sẻ',
};

const lifestyleFieldLabels: Record<string, string> = {
  smoking: 'Hút thuốc',
  drinking: 'Rượu bia',
  zodiac: 'Cung',
};

const lifestyleValueLabels: Record<string, string> = {
  never: 'Không',
  sometimes: 'Thỉnh thoảng',
  often: 'Thường xuyên',
  prefer_not_to_say: 'Không chia sẻ',
};

function formatLifestyleItems(profile: Profile): string[] {
  return Object.entries(profile.lifestyle ?? {})
    .filter(([, value]) => !!value)
    .map(
      ([key, value]) =>
        `${lifestyleFieldLabels[key] ?? key}: ${lifestyleValueLabels[value ?? ''] ?? value}`,
    );
}

function formatAdvancedItems(profile: Profile): string[] {
  const items: string[] = [];
  if (profile.advanced?.heightCm) {
    items.push(`${profile.advanced.heightCm} cm`);
  }
  if (profile.advanced?.hometown) {
    items.push(profile.advanced.hometown);
  }
  if (profile.advanced?.education) {
    items.push(profile.advanced.education);
  }
  if (profile.advanced?.religion) {
    items.push(profile.advanced.religion);
  }
  if (profile.advanced?.children) {
    items.push(
      childrenLabels[profile.advanced.children] ?? profile.advanced.children,
    );
  }
  return items;
}

export function ProfileCard({
  profile,
  api,
  previewBadge,
}: {
  profile: Profile;
  api: Api;
  previewBadge?: string;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const photos = profile.media.filter(item => item.kind === 'image');
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    setPhotoIndex(0);
  }, [profile.userId]);

  const safeIndex = photos.length ? Math.min(photoIndex, photos.length - 1) : 0;
  const activePhoto = photos[safeIndex];
  const gender = genderLabels[profile.gender] ?? profile.gender;
  const goal = goalLabels[profile.datingGoal] ?? profile.datingGoal;
  const lifestyleItems = formatLifestyleItems(profile);
  const advancedItems = formatAdvancedItems(profile);
  const isVerified =
    profile.verification?.mode === 'real' &&
    profile.verification.status === 'verified';

  return (
    <Panel style={styles.cardContainer}>
      {!activePhoto ? (
        <PaperSurface
          style={[s.avatar, styles.avatarHero, { backgroundColor: p.soft }]}
        >
          <View
            style={[
              styles.monogramCircle,
              { backgroundColor: semantic.accentSoft, borderColor: p.accent },
            ]}
          >
            <Text
              accessibilityLabel={`${profile.displayName} chưa thêm ảnh`}
              style={[s.avatarText, { color: p.accent }]}
            >
              {profile.displayName.trim().slice(0, 1).toUpperCase() || '?'}
            </Text>
          </View>
          <Text style={[styles.noPhotoText, { color: p.muted }]}>
            Chưa thêm ảnh hồ sơ
          </Text>
        </PaperSurface>
      ) : (
        <View style={styles.photoWrap}>
          <Image
            source={api.mediaSource(activePhoto.url)}
            accessibilityLabel={`Ảnh hồ sơ ${profile.displayName}`}
            style={styles.heroPhoto}
            resizeMode="cover"
          />
          {photos.length > 1 && (
            <View style={styles.photoBars} pointerEvents="none">
              {photos.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.photoBar,
                    idx === safeIndex
                      ? styles.photoBarActive
                      : styles.photoBarInactive,
                  ]}
                />
              ))}
            </View>
          )}
          {photos.length > 1 && (
            <View style={styles.photoTapLayer}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh trước"
                style={styles.photoTapZone}
                onPress={() =>
                  setPhotoIndex(idx => (idx > 0 ? idx - 1 : photos.length - 1))
                }
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh tiếp theo"
                style={styles.photoTapZone}
                onPress={() => setPhotoIndex(idx => (idx + 1) % photos.length)}
              />
            </View>
          )}
          <View pointerEvents="none" style={styles.scrimWrap}>
            <View style={styles.scrimTop} />
            <View style={styles.scrimMid} />
            <View style={styles.scrimBottom} />
          </View>
          {!!previewBadge && (
            <View style={styles.previewCornerBadge}>
              <Text style={styles.previewCornerText}>{previewBadge}</Text>
            </View>
          )}
          <View pointerEvents="none" style={styles.photoOverlayInfo}>
            <View style={styles.nameAgeRow}>
              <Text style={styles.heroName}>
                {`${profile.displayName}, ${profile.age}`}
              </Text>
              {isVerified && (
                <View style={styles.heroVerifiedBadge}>
                  <CheckIcon size={12} color="#FFFFFF" />
                  <Text style={styles.heroVerifiedText}>Đã xác minh</Text>
                </View>
              )}
            </View>
            <View style={styles.subheadRow}>
              <View style={styles.heroTagPill}>
                <Text style={styles.heroTagText}>{gender}</Text>
              </View>
              <View style={styles.heroTagPill}>
                <Text style={styles.heroTagText}>{goal}</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {!activePhoto && (
        <View style={styles.headerInfo}>
          <View style={styles.nameAgeRow}>
            <Title>{`${profile.displayName}, ${profile.age}`}</Title>
            {isVerified && (
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: semantic.accentSoft,
                    borderColor: p.accent,
                  },
                ]}
              >
                <Text style={[styles.verifiedText, { color: p.accent }]}>
                  ✓ Đã xác minh
                </Text>
              </View>
            )}
          </View>
          <View style={styles.subheadRow}>
            <Chip label={gender} />
            <Chip label={goal} />
          </View>
        </View>
      )}

      <View style={styles.cardBody}>
        {!!profile.bio && (
          <View
            style={[
              styles.bioBox,
              { backgroundColor: p.soft, borderColor: p.border },
            ]}
          >
            <Text style={[styles.bioLabel, { color: p.accent }]}>
              GIỚI THIỆU
            </Text>
            <Text style={[styles.bioText, { color: p.ink }]}>
              {profile.bio}
            </Text>
          </View>
        )}

        {profile.interests && profile.interests.length > 0 && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionEyebrow, { color: p.muted }]}>
              SỞ THÍCH
            </Text>
            <View style={styles.chipRow}>
              {profile.interests.map((interest, idx) => (
                <Chip key={`${interest}-${idx}`} label={interest} selected />
              ))}
            </View>
          </View>
        )}

        {(lifestyleItems.length > 0 || advancedItems.length > 0) && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionEyebrow, { color: p.muted }]}>
              LỐI SỐNG & THÔNG TIN THÊM
            </Text>
            <View style={styles.chipRow}>
              {[...lifestyleItems, ...advancedItems].map((item, idx) => (
                <Chip key={`${item}-${idx}`} label={item} />
              ))}
            </View>
          </View>
        )}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  cardContainer: { padding: 0, borderRadius: 26, overflow: 'hidden' },
  avatarHero: { height: 240, borderRadius: 0, borderWidth: 0 },
  monogramCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPhotoText: { fontFamily: fonts.body, fontSize: 13.5 },
  photoWrap: {
    height: 410,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#1E2026',
    position: 'relative',
  },
  heroPhoto: { width: '100%', height: '100%' },
  photoBars: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    gap: 5,
    zIndex: 5,
  },
  photoBar: { flex: 1, height: 3.5, borderRadius: 999 },
  photoBarActive: { backgroundColor: '#FFFFFF' },
  photoBarInactive: { backgroundColor: 'rgba(255, 255, 255, 0.36)' },
  photoTapLayer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    zIndex: 4,
  },
  photoTapZone: { flex: 1 },
  scrimWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 175,
    zIndex: 2,
  },
  scrimTop: { flex: 1, backgroundColor: 'rgba(17, 17, 22, 0.12)' },
  scrimMid: { flex: 1, backgroundColor: 'rgba(17, 17, 22, 0.42)' },
  scrimBottom: { flex: 1.4, backgroundColor: 'rgba(17, 17, 22, 0.72)' },
  previewCornerBadge: {
    position: 'absolute',
    top: 24,
    right: 14,
    backgroundColor: 'rgba(17, 17, 22, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    zIndex: 6,
  },
  previewCornerText: { color: '#FFFFFF', fontFamily: fonts.strong, fontSize: 11.5 },
  photoOverlayInfo: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 18,
    gap: 8,
    zIndex: 3,
  },
  heroName: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 35,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(5, 150, 105, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroVerifiedText: { color: '#FFFFFF', fontFamily: fonts.strong, fontSize: 11.5 },
  heroTagPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroTagText: { color: '#FFFFFF', fontFamily: fonts.strong, fontSize: 12.5 },
  headerInfo: { paddingHorizontal: 20, paddingTop: 18, gap: 10 },
  nameAgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  verifiedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  verifiedText: { fontFamily: fonts.strong, fontSize: 12 },
  subheadRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  cardBody: { padding: 18, gap: 16 },
  bioBox: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 5 },
  bioLabel: { fontFamily: fonts.strong, fontSize: 11, letterSpacing: 1 },
  bioText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  sectionWrap: { gap: 8 },
  sectionEyebrow: { fontFamily: fonts.strong, fontSize: 11, letterSpacing: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
