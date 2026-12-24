import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Api, EntitlementSummary, Profile } from '../../../shared/api';
import { CheckIcon, ChevronIcon, CloseIcon, HeartIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Chip,
  Feedback,
  Field,
  Label,
  Palette,
  Panel,
  SkeletonImage,
  s,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { SafetyActions } from '../../safety/Safety';
import { getPublicProfile } from '../profileApi';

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
  zodiac: 'Cung hoàng đạo',
};

const lifestyleValueLabels: Record<string, string> = {
  never: 'Không',
  sometimes: 'Thỉnh thoảng',
  often: 'Thường xuyên',
  prefer_not_to_say: 'Không chia sẻ',
};

export default function ProfileDetailScreen({
  api,
  initialProfile,
  userId,
  matchId,
  ownProfileComplete = true,
  entitlement,
  onBack,
  onSwipe,
  onSuperLike,
  onOpenPremium,
  onEnded,
}: {
  api: Api;
  initialProfile?: Profile;
  userId?: string;
  matchId?: string;
  ownProfileComplete?: boolean;
  entitlement?: EntitlementSummary | null;
  onBack: () => void;
  onSwipe?: (action: 'like' | 'pass', gateAnswer?: string) => Promise<void>;
  onSuperLike?: (gateAnswer?: string) => Promise<void>;
  onOpenPremium?: () => void;
  onEnded?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const task = useTask();
  const [profile, setProfile] = useState<Profile | null>(
    initialProfile ?? null,
  );
  const [photoIndex, setPhotoIndex] = useState(0);
  const [gateAnswer, setGateAnswer] = useState('');

  const targetId = initialProfile?.userId ?? userId ?? '';

  const load = useCallback(async () => {
    if (!targetId) return;
    const res = await getPublicProfile(api, targetId);
    setProfile(res.data);
  }, [api, targetId]);

  useEffect(() => {
    setPhotoIndex(0);
    setGateAnswer('');
    if (initialProfile) {
      setProfile(initialProfile);
      return;
    }
    if (targetId) {
      void task.run(load);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProfile, targetId]);

  const photos = (profile?.media ?? []).filter(item => item.kind === 'image');
  const safeIndex = photos.length ? Math.min(photoIndex, photos.length - 1) : 0;
  const activePhoto = photos[safeIndex];
  const isVerified =
    profile?.verification?.mode === 'real' &&
    profile.verification.status === 'verified';

  const lifestyleItems = Object.entries(profile?.lifestyle ?? {})
    .filter(([, value]) => !!value)
    .map(
      ([key, value]) =>
        `${lifestyleFieldLabels[key] ?? key}: ${lifestyleValueLabels[value ?? ''] ?? value}`,
    );

  const basicItems: string[] = [];
  if (profile?.gender) {
    basicItems.push(`Giới tính: ${genderLabels[profile.gender] ?? profile.gender}`);
  }
  if (profile?.advanced?.heightCm) {
    basicItems.push(`Chiều cao: ${profile.advanced.heightCm} cm`);
  }
  if (profile?.advanced?.hometown) {
    basicItems.push(`Quê quán: ${profile.advanced.hometown}`);
  }
  if (profile?.advanced?.education) {
    basicItems.push(`Học vấn: ${profile.advanced.education}`);
  }
  if (profile?.advanced?.religion) {
    basicItems.push(`Tôn giáo: ${profile.advanced.religion}`);
  }
  if (profile?.advanced?.children) {
    basicItems.push(
      `Con cái: ${childrenLabels[profile.advanced.children] ?? profile.advanced.children}`,
    );
  }

  const handleAction = (action: 'like' | 'pass') => {
    if (!onSwipe) return;
    void task.run(async () => {
      await onSwipe(
        action,
        action === 'like' && profile?.likeGate ? gateAnswer.trim() : undefined,
      );
      onBack();
    });
  };

  const handleSuperLike = () => {
    if ((entitlement?.features?.superLikeDailyQuota ?? 0) <= 0 && onOpenPremium) {
      onOpenPremium();
      return;
    }
    if (!onSuperLike) return;
    void task.run(async () => {
      await onSuperLike(profile?.likeGate ? gateAnswer.trim() : undefined);
      onBack();
    });
  };

  return (
    <View style={[s.root, { backgroundColor: p.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.heroWrap}>
          {activePhoto ? (
            <SkeletonImage
              source={api.mediaSource(activePhoto.url)}
              accessibilityLabel={`Ảnh hồ sơ ${profile?.displayName ?? ''}`}
              style={styles.heroPhoto}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.heroFallback,
                { backgroundColor: semantic.accentSoft },
              ]}
            >
              {task.busy && !profile ? (
                <ActivityIndicator color={p.accent} size="large" />
              ) : (
                <Text style={[styles.heroInitial, { color: p.accent }]}>
                  {profile?.displayName.trim().slice(0, 1).toUpperCase() || '?'}
                </Text>
              )}
            </View>
          )}

          {photos.length > 1 && (
            <>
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
              <View style={styles.photoTapLayer}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ảnh trước"
                  style={styles.tapZone}
                  onPress={() =>
                    setPhotoIndex(idx => (idx > 0 ? idx - 1 : photos.length - 1))
                  }
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ảnh tiếp theo"
                  style={styles.tapZone}
                  onPress={() =>
                    setPhotoIndex(idx => (idx + 1) % photos.length)
                  }
                />
              </View>
            </>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={onBack}
            style={({ pressed }) => [
              styles.floatingBack,
              pressed && styles.pressed,
            ]}
          >
            <ChevronIcon size={16} color="#FFFFFF" direction="left" />
            <Text style={styles.floatingBackText}>Quay lại</Text>
          </Pressable>

          {photos.length > 1 && (
            <View style={styles.photoCounter}>
              <Text style={styles.photoCounterText}>
                {`${safeIndex + 1} / ${photos.length}`}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <Feedback task={task} />

          {!profile && !task.busy && (
            <Panel style={styles.card}>
              <Label muted>Không tải được thông tin hồ sơ này.</Label>
              <Button compact pill label="Thử lại" onPress={() => task.run(load)} />
            </Panel>
          )}

          {profile && (
            <>
              <View style={styles.identityBlock}>
                <View style={styles.nameRow}>
                  <Text style={[styles.nameTitle, { color: p.ink }]}>
                    {`${profile.displayName}, ${profile.age}`}
                  </Text>
                  {isVerified && (
                    <View style={styles.verifiedBadge}>
                      <CheckIcon size={12} color="#FFFFFF" />
                      <Text style={styles.verifiedText}>Đã xác minh</Text>
                    </View>
                  )}
                </View>

                <View style={styles.metaChips}>
                  {typeof profile.distanceKm === 'number' && (
                    <Chip label={`Cách bạn ~${profile.distanceKm} km`} />
                  )}
                  <Chip
                    label={goalLabels[profile.datingGoal] ?? profile.datingGoal}
                    selected
                  />
                  {profile.mood && (
                    <Chip label={`Hôm nay: ${profile.mood.label}`} selected />
                  )}
                  {profile.reputationBadges?.map(badge => (
                    <Chip key={badge} label={`✓ ${badge}`} selected />
                  ))}
                </View>
              </View>

              {!!profile.bio && (
                <Panel style={styles.card}>
                  <Text style={[styles.eyebrow, { color: p.muted }]}>
                    GIỚI THIỆU BẢN THÂN
                  </Text>
                  <Text style={[styles.bioText, { color: p.ink }]}>
                    {profile.bio}
                  </Text>
                </Panel>
              )}

              {profile.interests && profile.interests.length > 0 && (
                <Panel style={styles.card}>
                  <Text style={[styles.eyebrow, { color: p.muted }]}>
                    SỞ THÍCH
                  </Text>
                  <View style={styles.chipWrap}>
                    {profile.interests.map((interest, idx) => (
                      <Chip key={`${interest}-${idx}`} label={interest} selected />
                    ))}
                  </View>
                </Panel>
              )}

              {basicItems.length > 0 && (
                <Panel style={styles.card}>
                  <Text style={[styles.eyebrow, { color: p.muted }]}>
                    THÔNG TIN CƠ BẢN
                  </Text>
                  <View style={styles.infoList}>
                    {basicItems.map((item, idx) => (
                      <Text key={idx} style={[styles.infoRow, { color: p.ink }]}>
                        • {item}
                      </Text>
                    ))}
                  </View>
                </Panel>
              )}

              {profile.personality && (
                <Panel style={styles.card}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.eyebrow, { color: p.muted }]}>
                      TÍNH CÁCH MBTI
                    </Text>
                    <Chip label={profile.personality.type} selected />
                  </View>
                  {!!profile.personality.title && (
                    <Text style={[styles.cardHeading, { color: p.ink }]}>
                      {profile.personality.title}
                    </Text>
                  )}
                  <Text style={[styles.infoRow, { color: p.ink }]}>
                    {profile.personality.summary}
                  </Text>
                  {!!profile.personality.description && (
                    <Label muted>{profile.personality.description}</Label>
                  )}
                  {profile.personality.traits &&
                    profile.personality.traits.length > 0 && (
                      <View style={styles.chipWrap}>
                        {profile.personality.traits.map(trait => (
                          <Chip key={trait} label={trait} />
                        ))}
                      </View>
                    )}
                </Panel>
              )}

              {lifestyleItems.length > 0 && (
                <Panel style={styles.card}>
                  <Text style={[styles.eyebrow, { color: p.muted }]}>
                    LỐI SỐNG
                  </Text>
                  <View style={styles.chipWrap}>
                    {lifestyleItems.map((item, idx) => (
                      <Chip key={idx} label={item} />
                    ))}
                  </View>
                </Panel>
              )}

              {profile.music &&
                (profile.music.artists.length > 0 ||
                  profile.music.genres.length > 0) && (
                  <Panel style={styles.card}>
                    <Text style={[styles.eyebrow, { color: p.muted }]}>
                      GU ÂM NHẠC
                    </Text>
                    <View style={styles.chipWrap}>
                      {profile.music.artists.map((artist, idx) => (
                        <Chip key={`artist-${idx}`} label={artist} selected />
                      ))}
                      {profile.music.genres.map((genre, idx) => (
                        <Chip key={`genre-${idx}`} label={genre} />
                      ))}
                    </View>
                  </Panel>
                )}

              {onSwipe && profile.likeGate && (
                <Panel style={styles.card}>
                  <Text style={[styles.eyebrow, { color: p.accent }]}>
                    CÂU HỎI TRƯỚC KHI THÍCH
                  </Text>
                  <Text style={[styles.cardHeading, { color: p.ink }]}>
                    {profile.likeGate.question}
                  </Text>
                  <Field
                    label="Nhập câu trả lời của bạn"
                    value={gateAnswer}
                    editable={!task.busy}
                    onChangeText={setGateAnswer}
                  />
                </Panel>
              )}

              <SafetyActions
                api={api}
                task={task}
                targetId={profile.userId}
                targetName={profile.displayName}
                matchId={matchId}
                onEnded={() => {
                  onEnded?.();
                  onBack();
                }}
              />
            </>
          )}
        </View>
      </ScrollView>

      {profile && onSwipe ? (
        <View
          style={[
            styles.bottomBar,
            { backgroundColor: p.bg, borderTopColor: p.border },
          ]}
        >
          <Button
            iconOnly
            circleSize={54}
            label="Bỏ qua"
            icon={<CloseIcon size={22} color={p.error} />}
            disabled={task.busy || !ownProfileComplete}
            onPress={() => handleAction('pass')}
          />
          {onSuperLike && (
            <Button
              iconOnly
              circleSize={46}
              label="Super Like"
              icon={<Text style={styles.superStar}>★</Text>}
              disabled={
                task.busy ||
                !ownProfileComplete ||
                (!!profile.likeGate && !gateAnswer.trim())
              }
              onPress={handleSuperLike}
            />
          )}
          <Button
            iconOnly
            circleSize={54}
            primary
            label="Thích"
            icon={<HeartIcon size={22} color={p.onPrimary} filled />}
            disabled={
              task.busy ||
              !ownProfileComplete ||
              (!!profile.likeGate && !gateAnswer.trim())
            }
            onPress={() => handleAction('like')}
          />
        </View>
      ) : (
        <View
          style={[
            styles.bottomBar,
            { backgroundColor: p.bg, borderTopColor: p.border },
          ]}
        >
          <View style={styles.bottomBtnWrap}>
            <Button
              pill
              primary
              label={matchId ? 'Quay lại trò chuyện' : 'Đóng chi tiết hồ sơ'}
              onPress={onBack}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 100,
  },
  heroWrap: {
    width: '100%',
    height: 450,
    backgroundColor: '#1E2026',
    position: 'relative',
  },
  heroPhoto: {
    width: '100%',
    height: '100%',
  },
  heroFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInitial: {
    fontFamily: fonts.display,
    fontSize: 64,
  },
  photoBars: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    gap: 5,
    zIndex: 5,
  },
  photoBar: {
    flex: 1,
    height: 3.5,
    borderRadius: 999,
  },
  photoBarActive: { backgroundColor: '#FFFFFF' },
  photoBarInactive: { backgroundColor: 'rgba(255, 255, 255, 0.36)' },
  photoTapLayer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    zIndex: 4,
  },
  tapZone: { flex: 1 },
  floatingBack: {
    position: 'absolute',
    top: 26,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(17, 17, 22, 0.68)',
    zIndex: 6,
  },
  floatingBackText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  photoCounter: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(17, 17, 22, 0.68)',
    zIndex: 6,
  },
  photoCounterText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 11.5,
  },
  pressed: { opacity: 0.78 },
  body: {
    padding: 16,
    gap: 14,
  },
  identityBlock: {
    gap: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  nameTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 34,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(5, 150, 105, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 11.5,
  },
  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  card: {
    padding: 16,
    borderRadius: 20,
    gap: 10,
  },
  eyebrow: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    letterSpacing: 0.6,
  },
  cardHeading: {
    fontFamily: fonts.strong,
    fontSize: 16,
  },
  bioText: {
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 23,
  },
  infoList: {
    gap: 6,
  },
  infoRow: {
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 21,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomBtnWrap: {
    flex: 1,
  },
  superStar: {
    color: '#3B82F6',
    fontFamily: fonts.strong,
    fontSize: 20,
    lineHeight: 22,
  },
});
