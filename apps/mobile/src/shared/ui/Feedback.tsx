import React from 'react';
import { Text, View } from 'react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { s } from './styles';
import type { Task } from './useTask';

export function Feedback({ task }: { task: Task }) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  if (!task.error && !task.notice) {
    return <View accessibilityLiveRegion="polite" />;
  }
  return (
    <View accessibilityLiveRegion="polite" style={s.feedbackWrap}>
      {!!task.error && (
        <View
          style={[
            s.feedbackBanner,
            { backgroundColor: semantic.errorSoft },
          ]}
        >
          <Text
            accessibilityRole="alert"
            style={[s.feedback, { color: p.error }]}
          >
            Lỗi: {task.error}
          </Text>
        </View>
      )}
      {!!task.notice && (
        <View
          style={[
            s.feedbackBanner,
            { backgroundColor: semantic.successSoft },
          ]}
        >
          <Text style={[s.feedback, { color: p.ink }]}>{task.notice}</Text>
        </View>
      )}
    </View>
  );
}
