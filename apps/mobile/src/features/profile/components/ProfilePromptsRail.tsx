import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  MusicNotes,
  Plus,
  Quotes,
  WarningCircle,
} from 'phosphor-react-native';
import type { Profile } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';

export type PersonalizationTab = 'mbti' | 'music' | 'gate' | 'mood';

interface PromptCardData {
  id: string;
  eyebrow: string;
  body: string;
  filled: boolean;
  artworkUrl?: string | null;
  emptyKind: 'quote' | 'music';
  onPress: () => void;
}

export function ProfilePromptsRail({
  profile,
  onEditBio,
  onOpenMusic,
  onOpenPersonalization,
}: {
  profile: Profile;
  onEditBio: () => void;
  onOpenMusic: () => void;
  onOpenPersonalization?: (tab: PersonalizationTab) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const hasBio = Boolean(profile.bio?.trim());
  const topTrack = profile.music?.tracks?.[0];
  const hasMusic = Boolean(
    topTrack ||
      (profile.music &&
        (profile.music.artists.length > 0 || profile.music.genres.length > 0)),
  );

  const cardBg = semantic.isDark ? '#1A1C24' : '#FFFFFF';
  const addBg = semantic.isDark ? '#FFFFFF' : p.ink;
  const addFg = semantic.isDark ? '#121216' : p.bg;
  const mutedGlyph = semantic.isDark ? '#666A78' : p.muted;

  const cards: PromptCardData[] = [
    {
      id: 'bio',
      eyebrow: 'Giới thiệu bản thân',
      body: hasBio ? profile.bio.trim() : '',
      filled: hasBio,
      emptyKind: 'quote',
      onPress: onEditBio,
    },
    {
      id: 'music',
      eyebrow: 'Gu âm nhạc',
      body: topTrack
        ? `${topTrack.trackName}\n${topTrack.artistName}`
        : hasMusic
          ? [...profile.music!.artists, ...profile.music!.genres].join(', ')
          : '',
      filled: hasMusic,
      artworkUrl: topTrack?.artworkUrl ?? null,
      emptyKind: 'music',
      onPress: onOpenMusic,
    },
  ];

  if (onOpenPersonalization) {
    cards.push(
      {
        id: 'mood',
        eyebrow: 'Tâm trạng hôm nay',
        body: profile.mood?.label ?? '',
        filled: Boolean(profile.mood?.label),
        emptyKind: 'quote',
        onPress: () => onOpenPersonalization('mood'),
      },
      {
        id: 'mbti',
        eyebrow: 'Tính cách MBTI',
        body: profile.personality
          ? `${profile.personality.type}\n${profile.personality.summary}`
          : '',
        filled: Boolean(profile.personality),
        emptyKind: 'quote',
        onPress: () => onOpenPersonalization('mbti'),
      },
      {
        id: 'gate',
        eyebrow: 'Câu hỏi trước khi thích',
        body: profile.likeGate?.question ?? '',
        filled: Boolean(profile.likeGate?.question),
        emptyKind: 'quote',
        onPress: () => onOpenPersonalization('gate'),
      },
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: p.ink }]}>
            Câu gợi ý của tôi
          </Text>
          {!hasBio && (
            <WarningCircle size={19} weight="fill" color={p.accent} />
          )}
        </View>
        {!hasBio && (
          <Text style={[styles.subtitle, { color: p.accent }]}>
            Thêm 1 câu gợi ý
          </Text>
        )}
      </View>

      <View style={styles.railContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
        >
          {cards.map(card => (
            <Pressable
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={card.eyebrow}
              onPress={card.onPress}
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: cardBg },
                pressed && styles.cardPressed,
              ]}
            >
              {card.filled ? (
                <View style={styles.filledInner}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.eyebrow,
                      { color: semantic.isDark ? '#A5A4AD' : p.muted },
                    ]}
                  >
                    {card.eyebrow}
                  </Text>
                  {card.artworkUrl && (
                    <Image
                      source={{ uri: card.artworkUrl }}
                      style={styles.artwork}
                    />
                  )}
                  <Text
                    numberOfLines={card.artworkUrl ? 3 : 5}
                    style={[styles.bodyFilled, { color: p.ink }]}
                  >
                    {card.body}
                  </Text>
                </View>
              ) : (
                <View style={styles.emptyInner}>
                  {card.emptyKind === 'music' ? (
                    <MusicNotes size={36} weight="fill" color={mutedGlyph} />
                  ) : (
                    <Quotes size={36} weight="fill" color={mutedGlyph} />
                  )}
                  <Text
                    numberOfLines={1}
                    style={[styles.emptyLabel, { color: mutedGlyph }]}
                  >
                    {card.eyebrow}
                  </Text>
                </View>
              )}
            </Pressable>
          ))}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Chỉnh sửa giới thiệu"
          onPress={onEditBio}
          style={({ pressed }) => [
            styles.floatingAdd,
            { backgroundColor: addBg },
            pressed && styles.pressed,
          ]}
        >
          <Plus size={20} weight="bold" color={addFg} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  headerBlock: { gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: {
    fontFamily: fonts.strong,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  subtitle: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  railContainer: {
    position: 'relative',
    paddingTop: 10,
  },
  railContent: {
    gap: 12,
    paddingRight: 10,
  },
  card: {
    width: 196,
    height: 176,
    borderRadius: 20,
    padding: 18,
  },
  filledInner: {
    flex: 1,
    gap: 10,
  },
  eyebrow: {
    fontFamily: fonts.body,
    fontSize: 13.5,
  },
  artwork: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  bodyFilled: {
    fontFamily: fonts.strong,
    fontSize: 17,
    lineHeight: 23,
  },
  emptyInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyLabel: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  floatingAdd: {
    position: 'absolute',
    top: -6,
    right: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  pressed: { opacity: 0.72 },
  cardPressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
});
