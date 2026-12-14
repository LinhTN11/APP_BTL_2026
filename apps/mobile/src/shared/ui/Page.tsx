import React from 'react';
import { ScrollView } from 'react-native';
import { s } from './styles';

export function Page({
  children,
  bottomInset = 88,
}: {
  children: React.ReactNode;
  bottomInset?: number;
}) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[s.content, { paddingBottom: 36 + bottomInset }]}
    >
      {children}
    </ScrollView>
  );
}
