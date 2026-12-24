import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ArrowRight,
  Crown,
  Lightning,
  Star,
} from 'phosphor-react-native';
import type { BoostStatus, EntitlementSummary } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';

export function ProfilePremiumSection({
  entitlement,
  boost,
  onOpenPremium,
}: {
  entitlement: EntitlementSummary | null;
  boost: BoostStatus | null;
  onOpenPremium?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  if (!onOpenPremium) {
    return null;
  }

  const badgeText =
    entitlement?.plan === 'gold'
      ? 'GOLD'
      : entitlement?.plan === 'plus'
        ? 'PLUS'
        : 'GOLD';
  const superLikes = entitlement?.superLikesRemaining ?? 0;
  const barBg = semantic.isDark ? '#1A1C24' : '#FFFFFF';

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Plus / Gold"
        onPress={onOpenPremium}
        style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="gapPlanGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FE3C72" />
                <Stop offset="1" stopColor="#C81E4E" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#gapPlanGrad)" />
          </Svg>
        </View>

        <View style={styles.bannerCopy}>
          <View style={styles.bannerTitleRow}>
            <Text style={styles.brandTitle}>GẶP</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badgeText}</Text>
            </View>
          </View>
          <Text style={styles.bannerSub} numberOfLines={1}>
            Xem ai thích bạn. Tương hợp nhanh hơn.
          </Text>
        </View>
        <ArrowRight size={22} weight="bold" color="#FFFFFF" />
      </Pressable>

      <View style={[styles.statsBar, { backgroundColor: barBg }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${superLikes} lượt Siêu Thích`}
          onPress={onOpenPremium}
          style={({ pressed }) => [styles.statCol, pressed && styles.pressed]}
        >
          <Star
            size={20}
            weight="fill"
            color={semantic.isDark ? '#60A5FA' : '#2563EB'}
          />
          <Text style={[styles.statText, { color: p.ink }]}>
            {`${superLikes} lượt Siêu\nThích`}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            boost?.active ? 'Đang Tăng Tốc' : '0 lượt Tăng Tốc'
          }
          onPress={onOpenPremium}
          style={({ pressed }) => [styles.statCol, pressed && styles.pressed]}
        >
          <Lightning
            size={20}
            weight="fill"
            color={semantic.isDark ? '#C084FC' : '#7C3AED'}
          />
          <Text style={[styles.statText, { color: p.ink }]}>
            {boost?.active ? 'Đang Tăng\nTốc' : '0 lượt Tăng\nTốc'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gói đăng ký"
          onPress={onOpenPremium}
          style={({ pressed }) => [styles.statCol, pressed && styles.pressed]}
        >
          <Crown size={20} weight="fill" color={p.accent} />
          <Text style={[styles.statText, { color: p.ink }]}>Gói đăng ký</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 28,
    overflow: 'hidden',
    paddingHorizontal: 22,
    paddingVertical: 15,
  },
  bannerCopy: { flex: 1, gap: 3 },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  badge: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: fonts.strong,
    fontSize: 10,
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  bannerSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.94)',
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  statCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 4,
  },
  statText: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 15,
    flexShrink: 1,
  },
  pressed: { opacity: 0.78 },
});
