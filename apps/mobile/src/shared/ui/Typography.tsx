import React from 'react';
import { Text, View } from 'react-native';
import { Palette } from '../theme/palette';
import { s } from './styles';

export function Label({
  children,
  muted = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
}) {
  const p = React.useContext(Palette);
  return (
    <Text style={[s.body, { color: muted ? p.muted : p.ink }]}>{children}</Text>
  );
}

export function Title({ children }: { children: string }) {
  const p = React.useContext(Palette);
  return (
    <Text accessibilityRole="header" style={[s.title, { color: p.ink }]}>
      {children}
    </Text>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const p = React.useContext(Palette);
  return (
    <View style={s.sectionHeader}>
      <View style={s.sectionHeaderText}>
        <Text accessibilityRole="header" style={[s.sectionTitle, { color: p.ink }]}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[s.sectionSubtitle, { color: p.muted }]}>{subtitle}</Text>
        )}
      </View>
      {action}
    </View>
  );
}
