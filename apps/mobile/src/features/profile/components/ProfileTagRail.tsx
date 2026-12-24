import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  CheckCircle,
  GraduationCap,
  Heart,
  House,
  MusicNotes,
  NavigationArrow,
  Plus,
  Ruler,
  SealCheck,
  Sparkle,
  UserCircle,
  Users,
  Wine,
} from 'phosphor-react-native';
import type { Profile } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import {
  CHILDREN_LABELS,
  DATING_GOAL_LABELS,
  GENDER_LABELS,
  computeCompletion,
  getMissingDiscoveryItems,
  type ProfileSheetKey,
} from '../constants/profileOptions';

interface TagItem {
  key: ProfileSheetKey;
  label: string;
  filled: boolean;
  priority?: boolean;
  icon: React.ReactNode;
}

export function ProfileTagRail({
  profile,
  onSelectTag,
}: {
  profile: Profile;
  onSelectTag: (key: ProfileSheetKey) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const missing = getMissingDiscoveryItems(profile);
  const completion = computeCompletion(profile);
  const isCompleteForDiscovery = missing.length === 0;

  const hasLifestyle = Boolean(
    profile.lifestyle?.zodiac?.trim() ||
      profile.lifestyle?.smoking ||
      profile.lifestyle?.drinking,
  );
  const interestsCount = profile.interests.filter(item => item.trim()).length;
  const hasFamily = Boolean(
    profile.advanced?.children || profile.advanced?.religion?.trim(),
  );
  const hasMusic = Boolean(
    profile.music &&
      ((profile.music.tracks?.length ?? 0) > 0 ||
        profile.music.artists.length > 0 ||
        profile.music.genres.length > 0),
  );
  const hasVerification =
    profile.verification?.status === 'pending' ||
    profile.verification?.status === 'verified';

  const iconColor = semantic.isDark ? '#B2B6C4' : p.muted;
  const bannerBg = semantic.isDark ? '#1D2028' : '#FFFFFF';
  const pillBg = semantic.isDark ? '#1D2028' : '#FFFFFF';

  const row1: TagItem[] = [
    {
      key: 'hometown',
      label: profile.advanced?.hometown?.trim() || 'Đang sống tại',
      filled: Boolean(profile.advanced?.hometown?.trim()),
      icon: <House size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'height',
      label: profile.advanced?.heightCm
        ? `${profile.advanced.heightCm} cm`
        : 'Chiều cao',
      filled: Boolean(profile.advanced?.heightCm),
      icon: <Ruler size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'education',
      label: profile.advanced?.education?.trim() || 'Học vấn',
      filled: Boolean(profile.advanced?.education?.trim()),
      icon: <GraduationCap size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'goal',
      label: profile.datingGoal
        ? DATING_GOAL_LABELS[profile.datingGoal] ?? 'Đang tìm kiếm'
        : 'Đang tìm kiếm',
      filled: Boolean(profile.datingGoal),
      icon: <Heart size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'music',
      label: profile.music?.tracks?.[0]?.trackName
        ? profile.music.tracks[0].trackName
        : hasMusic
          ? profile.music!.artists[0] ?? 'Gu âm nhạc'
          : 'Gu âm nhạc',
      filled: hasMusic,
      icon: <MusicNotes size={15} weight="fill" color={iconColor} />,
    },
  ];

  const row2: TagItem[] = [
    {
      key: 'basics',
      label: profile.displayName.trim()
        ? `${GENDER_LABELS[profile.gender] ?? profile.gender} · ${profile.age}`
        : 'Thông tin cơ bản',
      filled: Boolean(profile.displayName.trim() && profile.age >= 18),
      priority: !profile.displayName.trim() || profile.age < 18,
      icon: <UserCircle size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'lifestyle',
      label: hasLifestyle
        ? profile.lifestyle?.zodiac?.trim() || 'Phong cách sống'
        : 'Phong cách sống',
      filled: hasLifestyle,
      priority: !hasLifestyle,
      icon: <Wine size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'interests',
      label: interestsCount > 0 ? `Sở thích (${interestsCount})` : 'Sở thích',
      filled: interestsCount > 0,
      priority: interestsCount === 0,
      icon: <Sparkle size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'family',
      label: profile.advanced?.children
        ? CHILDREN_LABELS[profile.advanced.children] ?? 'Gia đình'
        : profile.advanced?.religion?.trim() || 'Gia đình',
      filled: hasFamily,
      icon: <Users size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'location',
      label: 'Vị trí GPS',
      filled: false,
      icon: <NavigationArrow size={15} weight="fill" color={iconColor} />,
    },
    {
      key: 'verification',
      label:
        profile.verification?.status === 'verified'
          ? 'Đã xác minh'
          : profile.verification?.status === 'pending'
            ? 'Chờ duyệt'
            : 'Xác minh',
      filled: hasVerification,
      icon: <SealCheck size={15} weight="fill" color={iconColor} />,
    },
  ];

  const renderPill = (item: TagItem) => (
    <Pressable
      key={item.key}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      onPress={() => onSelectTag(item.key)}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: pillBg },
        pressed && styles.pillPressed,
      ]}
    >
      {item.icon}
      <Text
        numberOfLines={1}
        style={[styles.pillLabel, { color: p.ink }]}
      >
        {item.label}
      </Text>
      {!item.filled && <Plus size={13} weight="bold" color={iconColor} />}
      {item.priority && !item.filled && (
        <View style={[styles.dot, { backgroundColor: p.accent }]} />
      )}
    </Pressable>
  );

  const completionColor =
    completion >= 100
      ? '#10B981'
      : completion >= 80
        ? p.accent
        : completion >= 50
          ? '#F59E0B'
          : '#EF4444';
  const ringSize = 32;
  const ringStroke = 3;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(100, completion)) / 100);
  const trackStroke = semantic.isDark ? '#2D3140' : '#E5E7EB';

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          isCompleteForDiscovery
            ? `Hồ sơ hoàn thiện ${completion}%`
            : 'Hoàn tất thông tin cá nhân của bạn'
        }
        onPress={() => onSelectTag('completion')}
        style={({ pressed }) => [
          styles.banner,
          { backgroundColor: bannerBg },
          pressed && styles.pillPressed,
        ]}
      >
        {completion >= 100 ? (
          <CheckCircle size={24} weight="fill" color="#10B981" />
        ) : (
          <View style={styles.ringWrap}>
            <Svg width={ringSize} height={ringSize}>
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                stroke={trackStroke}
                strokeWidth={ringStroke}
                fill="none"
              />
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                stroke={completionColor}
                strokeWidth={ringStroke}
                strokeDasharray={`${ringCircumference} ${ringCircumference}`}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                fill="none"
                rotation="-90"
                origin={`${ringSize / 2}, ${ringSize / 2}`}
              />
            </Svg>
            <Text style={[styles.ringText, { color: completionColor }]}>
              {`${completion}`}
            </Text>
          </View>
        )}
        <Text
          numberOfLines={1}
          style={[styles.bannerText, { color: p.ink }]}
        >
          {isCompleteForDiscovery
            ? `Hồ sơ hoàn thiện ${completion}%`
            : 'Hoàn tất thông tin cá nhân của bạn'}
        </Text>
      </Pressable>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railContent}
      >
        <View style={styles.rowsWrap}>
          <View style={styles.tagRow}>{row1.map(renderPill)}</View>
          <View style={styles.tagRow}>{row2.map(renderPill)}</View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  ringWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    position: 'absolute',
    fontFamily: fonts.strong,
    fontSize: 9.5,
    lineHeight: 11,
    includeFontPadding: false,
    textAlign: 'center',
  },
  bannerText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    lineHeight: 19,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  railContent: {
    paddingRight: 10,
  },
  rowsWrap: {
    gap: 9,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    position: 'relative',
  },
  pillLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    maxWidth: 150,
  },
  pillPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
  dot: {
    position: 'absolute',
    top: -1,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
