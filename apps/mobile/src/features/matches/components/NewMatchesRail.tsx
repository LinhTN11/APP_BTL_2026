import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Api, Match } from '../../../shared/api';
import { SparkleIcon } from '../../../shared/icons';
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
  const semantic = useSemanticColors();

  return (
    <View style={styles.railSection}>
      <View style={styles.railTitleRow}>
        <SparkleIcon size={14} color={p.accent} />
        <Text style={[styles.eyebrow, { color: p.accent }]}>
          TƯƠNG HỢP MỚI
        </Text>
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
              <View
                style={[
                  styles.railRing,
                  { borderColor: p.accent, backgroundColor: p.surface },
                ]}
              >
                {api && avatarUrl ? (
                  <Image
                    source={api.mediaSource(avatarUrl)}
                    style={styles.railAvatarImg}
                  />
                ) : (
                  <View
                    style={[
                      styles.railAvatar,
                      { backgroundColor: semantic.accentSoft },
                    ]}
                  >
                    <Text style={[styles.railInitial, { color: p.accent }]}>
                      {initial}
                    </Text>
                  </View>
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
  railSection: { gap: 10 },
  railTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrow: { fontFamily: fonts.strong, fontSize: 11, letterSpacing: 1 },
  railScroll: { gap: 14, paddingVertical: 4 },
  railItem: { width: 72, alignItems: 'center', gap: 6 },
  railRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    padding: 3,
    position: 'relative',
  },
  railAvatar: {
    flex: 1,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railAvatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
  },
  railInitial: { fontFamily: fonts.display, fontSize: 22 },
  railName: { fontFamily: fonts.strong, fontSize: 12.5, textAlign: 'center' },
  pressedItem: { opacity: 0.72 },
});
