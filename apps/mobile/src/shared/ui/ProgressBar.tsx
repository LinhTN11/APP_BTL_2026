import React from 'react';
import { View } from 'react-native';
import { Palette } from '../theme/palette';
import { s } from './styles';

export function ProgressBar({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  const p = React.useContext(Palette);
  return (
    <View style={s.progressTrack}>
      {Array.from({ length: total }).map((_, idx) => (
        <View
          key={idx}
          style={[
            s.progressStep,
            { backgroundColor: idx < completed ? p.accent : p.soft },
          ]}
        />
      ))}
    </View>
  );
}
