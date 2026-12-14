import React from 'react';
import { View } from 'react-native';
import { styles } from './iconStyles';
import type { IconProps } from './types';

export function FilterIcon({ size = 18, color = '#1D1E25' }: IconProps) {
  const unit = size / 18;
  const lineH = Math.max(1.6, 1.8 * unit);
  return (
    <View accessible={false} style={[styles.box, styles.filterBox, { width: size, height: size }]}>
      <View style={[styles.filterRow, { width: 14 * unit }]}>
        <View style={[styles.filterLine, { height: lineH, backgroundColor: color }]} />
        <View
          style={[
            styles.filterKnob,
            {
              width: 4 * unit,
              height: 4 * unit,
              borderRadius: 2 * unit,
              borderColor: color,
              borderWidth: lineH,
              left: 3 * unit,
            },
          ]}
        />
      </View>
      <View style={[styles.filterRow, { width: 14 * unit }]}>
        <View style={[styles.filterLine, { height: lineH, backgroundColor: color }]} />
        <View
          style={[
            styles.filterKnob,
            {
              width: 4 * unit,
              height: 4 * unit,
              borderRadius: 2 * unit,
              borderColor: color,
              borderWidth: lineH,
              right: 3 * unit,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function PinIcon({ size = 18, color = '#C83C59' }: IconProps) {
  const unit = size / 18;
  const stroke = Math.max(1.6, 1.7 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          width: 11 * unit,
          height: 11 * unit,
          borderRadius: 5.5 * unit,
          borderBottomRightRadius: 1 * unit,
          borderWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }, { translateY: -1 * unit }],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 3.2 * unit,
            height: 3.2 * unit,
            borderRadius: 1.6 * unit,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

export function LockIcon({ size = 18, color = '#1D1E25' }: IconProps) {
  const unit = size / 18;
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 2 * unit,
          width: 9 * unit,
          height: 10 * unit,
          borderWidth: Math.max(1.4, 1.7 * unit),
          borderColor: color,
          borderBottomWidth: 0,
          borderTopLeftRadius: 5 * unit,
          borderTopRightRadius: 5 * unit,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 2 * unit,
          width: 14 * unit,
          height: 9 * unit,
          borderRadius: 2 * unit,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 5 * unit,
          width: 2 * unit,
          height: 3 * unit,
          borderRadius: unit,
          backgroundColor: '#FFFFFF',
        }}
      />
    </View>
  );
}

export function CheckIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  const unit = size / 16;
  const stroke = Math.max(1.8, 2 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          width: 8 * unit,
          height: 4.5 * unit,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '-45deg' }, { translateY: -1 * unit }],
        }}
      />
    </View>
  );
}

export function PlusIcon({ size = 18, color = '#1D1E25' }: IconProps) {
  const unit = size / 18;
  const len = 12 * unit;
  const thick = Math.max(1.8, 2 * unit);
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={[
          styles.bar,
          { width: len, height: thick, borderRadius: thick / 2, backgroundColor: color },
        ]}
      />
      <View
        style={[
          styles.bar,
          { width: thick, height: len, borderRadius: thick / 2, backgroundColor: color },
        ]}
      />
    </View>
  );
}

export function ChevronIcon({
  size = 16,
  color = '#6B7280',
  direction = 'right',
}: IconProps & { direction?: 'left' | 'right' | 'down' }) {
  const unit = size / 16;
  const stroke = Math.max(1.6, 1.8 * unit);
  const rotate =
    direction === 'left' ? '45deg' : direction === 'down' ? '-45deg' : '-135deg';
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          width: 6.5 * unit,
          height: 6.5 * unit,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [{ rotate }],
        }}
      />
    </View>
  );
}

export function SparkleIcon({ size = 18, color = '#C83C59' }: IconProps) {
  const unit = size / 18;
  return (
    <View accessible={false} style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          width: 10 * unit,
          height: 10 * unit,
          borderRadius: 2 * unit,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={[
          styles.bar,
          {
            width: 4 * unit,
            height: 4 * unit,
            borderRadius: 2 * unit,
            backgroundColor: '#FFFFFF',
          },
        ]}
      />
    </View>
  );
}
