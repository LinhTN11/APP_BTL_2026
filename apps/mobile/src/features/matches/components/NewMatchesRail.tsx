import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Api, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';

export function NewMatchesRail({
  api,
  matches,
  onOpen,
}: {
  api?: Api;
  matches: Match[];
  onOpen: (match: Match) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const cardBg = isDark ? '#1A1C24' : '#EAECEF';

  return (
    <View style={styles.railSection}>
      <View style={styles.railHeaderRow}>
        <Text style={[styles.sectionTitle, { color: p.ink }]}>
          Tương hợp mới
        </Text>
        <View style={[styles.countBadge, { backgroundColor: p.primary }]}>
          <Text style={[styles.countText, { color: p.onPrimary }]}>
            {`${matches.length}`}
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railScroll}
      >
        {matches.map(match => {
          const initial =
            match.otherUser.displayName.trim().slice(0, 1).toUpperCase() || '?';
          const avatarUrl = match.otherUser.avatarUrl;
          const isOnline = match.otherUser.online === true;

          return (
            <Pressable
              key={`rail-${match.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Mở trò chuyện với ${match.otherUser.displayName}`}
              onPress={() => onOpen(match)}
              style={({ pressed }) => [
                styles.railItem,
                pressed && styles.pressedItem,
              ]}
            >
              <View style={styles.cardWrap}>
                <View style={[styles.portraitCard, { backgroundColor: cardBg }]}>
                  {api && avatarUrl ? (
                    <Image
                      source={api.mediaSource(avatarUrl)}
                      style={styles.portraitImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.portraitFallback}>
                      <Text style={[styles.railInitial, { color: p.primary }]}>
                        {initial}
                      </Text>
                    </View>
                  )}
                </View>
                {isOnline && (
                  <View style={[styles.onlineDot, { borderColor: p.bg }]} />
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.railName, { color: p.ink }]}
              >
                {match.otherUser.displayName}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  railSection: { gap: 12 },
  railHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 16.5,
    includeFontPadding: false,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontFamily: fonts.strong,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  railScroll: {
    gap: 12,
    paddingVertical: 2,
  },
  railItem: {
    width: 86,
    alignItems: 'center',
    gap: 7,
  },
  cardWrap: {
    position: 'relative',
    width: 86,
    height: 112,
  },
  portraitCard: {
    width: 86,
    height: 112,
    borderRadius: 14,
    overflow: 'hidden',
  },
  portraitImg: {
    width: '100%',
    height: '100%',
  },
  portraitFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railInitial: {
    fontFamily: fonts.display,
    fontSize: 30,
  },
  onlineDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    backgroundColor: '#22C55E',
  },
  railName: {
    fontFamily: fonts.strong,
    fontSize: 13,
    textAlign: 'center',
    includeFontPadding: false,
  },
  pressedItem: {
    opacity: 0.76,
    transform: [{ scale: 0.96 }],
  },
});
