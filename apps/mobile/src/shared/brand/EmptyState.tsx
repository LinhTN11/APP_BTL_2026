import React, { useState } from 'react';
import { View } from 'react-native';
import { Label, Title } from '../ui/Typography';
import { Mascot } from './Mascot';
import { SpeechBubble } from './SpeechBubble';
import { styles } from './brandStyles';

export function EmptyState({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  const [touched, setTouched] = useState(false);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyMascot}>
        <Mascot
          size={128}
          pose={touched ? 'celebrate' : 'point'}
          onPress={() => setTouched(value => !value)}
        />
      </View>
      <View style={styles.emptyTitle}>
        <Title>{title}</Title>
      </View>
      <SpeechBubble>
        <Label muted>{detail}</Label>
      </SpeechBubble>
    </View>
  );
}
