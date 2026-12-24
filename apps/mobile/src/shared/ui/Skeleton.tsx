import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  View,
  type DimensionValue,
  type ImageProps,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from '../motion/motion';
import { useSemanticColors } from '../theme/palette';

export function SkeletonBox({
  width,
  height,
  borderRadius = 12,
  style,
}: {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { isDark } = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 0.65 : 0.42)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(0.65);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.92,
          duration: 720,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(opacity, {
          toValue: 0.42,
          duration: 720,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [opacity, reducedMotion]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: isDark ? '#232632' : '#E6E9F0',
          opacity,
        },
        style,
      ]}
    />
  );
}

function getSourceKey(source: ImageProps['source']): string {
  if (typeof source === 'number') {
    return `local:${source}`;
  }
  if (Array.isArray(source)) {
    return source[0]?.uri ?? 'empty';
  }
  if (source && typeof source === 'object' && 'uri' in source) {
    return source.uri ?? 'empty';
  }
  return 'empty';
}

export function SkeletonImage({
  source,
  style,
  skeletonBorderRadius = 0,
  onLoad,
  onError,
  ...rest
}: ImageProps & {
  skeletonBorderRadius?: number;
}) {
  const sourceKey = getSourceKey(source);
  const isLocal = typeof source === 'number';
  const [loadedKey, setLoadedKey] = useState<string | null>(
    isLocal ? sourceKey : null,
  );
  const loaded = isLocal || loadedKey === sourceKey;

  useEffect(() => {
    if (isLocal) {
      setLoadedKey(sourceKey);
    }
  }, [isLocal, sourceKey]);

  return (
    <View style={[styles.imageWrap, style as StyleProp<ViewStyle>]}>
      {!loaded && (
        <SkeletonBox
          borderRadius={skeletonBorderRadius}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Image
        {...rest}
        source={source}
        style={[StyleSheet.absoluteFill as ImageStyle]}
        onLoad={event => {
          setLoadedKey(sourceKey);
          onLoad?.(event);
        }}
        onError={event => {
          setLoadedKey(sourceKey);
          onError?.(event);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  imageWrap: {
    overflow: 'hidden',
  },
});
