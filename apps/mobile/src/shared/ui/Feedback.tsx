import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { s } from './styles';
import type { Task } from './useTask';

export function Feedback({ task }: { task: Task }) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  if (!task.busy && !task.error && !task.notice) {
    return <View accessibilityLiveRegion="polite" />;
  }
  return (
    <View accessibilityLiveRegion="polite" style={s.feedbackWrap}>
      {task.busy && (
        <View style={[s.busyPill, { backgroundColor: p.soft, borderColor: p.border }]}>
          <ActivityIndicator accessibilityLabel="Đang tải" size="small" color={p.accent} />
          <Text style={[s.busyText, { color: p.muted }]}>Đang xử lý…</Text>
        </View>
      )}
      {!!task.error && (
        <View
          style={[
            s.feedbackBanner,
            { backgroundColor: semantic.errorSoft, borderColor: p.error },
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
            { backgroundColor: semantic.successSoft, borderColor: semantic.success },
          ]}
        >
          <Text style={[s.feedback, { color: p.ink }]}>{task.notice}</Text>
        </View>
      )}
    </View>
  );
}
