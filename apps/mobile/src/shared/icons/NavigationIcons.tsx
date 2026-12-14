import React from 'react';
import { View } from 'react-native';
import { styles } from './iconStyles';
import type { IconProps } from './types';

export function HeartIcon({ size = 20, color = '#C83C59', filled = false }: IconProps) {
  const unit = size / 20;
  const lobe = 9.2 * unit;
  const stroke = Math.max(1.6, 1.8 * unit);
  return (
    <View
      accessible={false}
      style={[styles.box, { width: size, height: size }]}
    >
      <View
        style={[
          styles.heartWrap,
          {
            width: 14 * unit,
            height: 14 * unit,
            transform: [{ rotate: '-45deg' }, { translateY: 1.5 * unit }],
          },
        ]}
      >
        <View
          style={[
            styles.heartBody,
            {
              width: 11 * unit,
              height: 11 * unit,
              borderRadius: 1.5 * unit,
              backgroundColor: filled ? color : 'transparent',
              borderColor: color,
              borderWidth: filled ? 0 : stroke,
            },
          ]}
        />
        <View
          style={[
            styles.heartLobeTop,
            {
              width: lobe,
              height: lobe,
              borderRadius: lobe / 2,
              top: -lobe / 2 + stroke * 0.4,
              left: 0.9 * unit,
              backgroundColor: filled ? color : 'transparent',
              borderColor: color,
              borderWidth: filled ? 0 : stroke,
            },
          ]}
        />
        <View
          style={[
            styles.heartLobeRight,
            {
              width: lobe,
              height: lobe,
              borderRadius: lobe / 2,
              right: -lobe / 2 + stroke * 0.4,
              top: 0.9 * unit,
              backgroundColor: filled ? color : 'transparent',
              borderColor: color,
              borderWidth: filled ? 0 : stroke,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function CloseIcon({ size = 20, color = '#1D1E25' }: IconProps) {
  const unit = size / 20;
  const barW = 14 * unit;
  const barH = Math.max(1.8, 2 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={[
          styles.bar,
          {
            width: barW,
            height: barH,
            borderRadius: barH / 2,
            backgroundColor: color,
            transform: [{ rotate: '45deg' }],
          },
        ]}
      />
      <View
        style={[
          styles.bar,
          {
            width: barW,
            height: barH,
            borderRadius: barH / 2,
            backgroundColor: color,
            transform: [{ rotate: '-45deg' }],
          },
        ]}
      />
    </View>
  );
}

export function ChatIcon({ size = 20, color = '#1D1E25', filled = false }: IconProps) {
  const unit = size / 20;
  const stroke = Math.max(1.6, 1.8 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={[
          styles.chatBubble,
          {
            width: 15.5 * unit,
            height: 12.5 * unit,
            borderRadius: 4.5 * unit,
            borderBottomLeftRadius: 1.5 * unit,
            borderColor: color,
            borderWidth: stroke,
            backgroundColor: filled ? color : 'transparent',
            marginTop: -1 * unit,
          },
        ]}
      >
        {!filled && (
          <View style={styles.chatLines}>
            <View
              style={[
                styles.chatLine,
                { width: 7.5 * unit, height: stroke * 0.85, backgroundColor: color },
              ]}
            />
            <View
              style={[
                styles.chatLine,
                { width: 5 * unit, height: stroke * 0.85, backgroundColor: color },
              ]}
            />
          </View>
        )}
      </View>
    </View>
  );
}

export function UserIcon({ size = 20, color = '#1D1E25', filled = false }: IconProps) {
  const unit = size / 20;
  const stroke = Math.max(1.6, 1.8 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          width: 6.5 * unit,
          height: 6.5 * unit,
          borderRadius: 3.5 * unit,
          borderWidth: filled ? 0 : stroke,
          borderColor: color,
          backgroundColor: filled ? color : 'transparent',
          marginBottom: 1.5 * unit,
        }}
      />
      <View
        style={{
          width: 13 * unit,
          height: 6.5 * unit,
          borderTopLeftRadius: 6.5 * unit,
          borderTopRightRadius: 6.5 * unit,
          borderBottomLeftRadius: 2.5 * unit,
          borderBottomRightRadius: 2.5 * unit,
          borderWidth: filled ? 0 : stroke,
          borderColor: color,
          backgroundColor: filled ? color : 'transparent',
        }}
      />
    </View>
  );
}

export function ShieldIcon({ size = 20, color = '#1D1E25', filled = false }: IconProps) {
  const unit = size / 20;
  const stroke = Math.max(1.6, 1.8 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={[
          styles.shieldOuter,
          {
            width: 14 * unit,
            height: 15.5 * unit,
            borderTopLeftRadius: 3 * unit,
            borderTopRightRadius: 3 * unit,
            borderBottomLeftRadius: 8 * unit,
            borderBottomRightRadius: 8 * unit,
            borderWidth: stroke,
            borderColor: color,
            backgroundColor: filled ? color : 'transparent',
          },
        ]}
      >
        <View
          style={{
            width: 5 * unit,
            height: 3 * unit,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: filled ? '#FFFFFF' : color,
            transform: [{ rotate: '-45deg' }, { translateY: -0.5 * unit }],
          }}
        />
      </View>
    </View>
  );
}
