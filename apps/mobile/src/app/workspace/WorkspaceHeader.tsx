import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BrandLogo from '../../shared/brand/BrandLogo';
import { fonts } from '../../shared/theme/typography';
import { GlassSurface, Palette, useSemanticColors } from '../../shared/ui';

export function WorkspaceHeader({
  displayName,
  isRealtimeReady,
}: {
  displayName: string;
  isRealtimeReady: boolean;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <GlassSurface style={styles.headerShell}>
      <View style={styles.headerInner}>
        <BrandLogo size={36} />
        <View
          style={[
            styles.userChip,
            { backgroundColor: p.soft, borderColor: p.border },
          ]}
        >
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: isRealtimeReady
                  ? semantic.success
                  : semantic.warning,
              },
            ]}
          />
          <Text numberOfLines={1} style={[styles.userChipText, { color: p.ink }]}>
            Chào {displayName || 'bạn'}
          </Text>
        </View>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  headerShell: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 24,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  userChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    maxWidth: '58%',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  userChipText: { fontFamily: fonts.strong, fontSize: 13 },
});
