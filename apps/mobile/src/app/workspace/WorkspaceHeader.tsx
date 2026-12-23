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
    marginHorizontal: 14,
    marginTop: 4,
    marginBottom: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  userChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '55%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  userChipText: { fontFamily: fonts.strong, fontSize: 12 },
});
