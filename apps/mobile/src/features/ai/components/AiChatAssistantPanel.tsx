import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Api, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Chip,
  Choice,
  Label,
  Palette,
  Panel,
  useTask,
} from '../../../shared/ui';
import { generateOpeners, generateReplySuggestions } from '../aiApi';

export function AiChatAssistantPanel({
  api,
  match,
  hasMessages,
  onSelectSuggestion,
}: {
  api: Api;
  match: Match;
  hasMessages: boolean;
  onSelectSuggestion: (text: string) => void;
}) {
  const p = React.useContext(Palette);
  const task = useTask();
  const [consent, setConsent] = useState(false);
  const [tone, setTone] = useState<'friendly' | 'playful' | 'thoughtful'>(
    'friendly',
  );
  const [sharedPoints, setSharedPoints] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [metaLabel, setMetaLabel] = useState<string | null>(null);

  const handleGenerate = () =>
    task.run(async () => {
      if (!consent) {
        return;
      }
      if (!hasMessages) {
        const res = await generateOpeners(api, match.otherUser.id);
        setSharedPoints(res.sharedPoints);
        setSuggestions(res.suggestions);
        setMetaLabel(`Gợi ý mở lời (S47) · ${res.mode} · Không tự gửi`);
      } else {
        const res = await generateReplySuggestions(api, match.id, tone);
        setSharedPoints([]);
        setSuggestions(res.suggestions);
        setMetaLabel(`Trợ lý chat (S48) · ${res.mode} · Không tự gửi`);
      }
    });

  return (
    <Panel style={styles.panel}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: p.ink }]}>
          {hasMessages ? 'Trợ lý gợi ý trả lời (S48)' : 'Gợi ý câu mở lời (S47)'}
        </Text>
        <Chip label="AI nháp" selected />
      </View>
      <Label muted>
        {hasMessages
          ? 'Chỉ đọc tối đa 8 tin nhắn văn bản gần nhất sau khi bạn đồng ý. Gợi ý chỉ điền vào ô nhập, không tự gửi.'
          : 'Dùng điểm chung công khai trên hồ sơ để gợi ý câu mở lời. Bạn luôn chủ động sửa trước khi gửi.'}
      </Label>

      {hasMessages && (
        <Choice
          label="Giọng điệu"
          value={tone}
          disabled={task.busy}
          options={[
            ['friendly', 'Thân thiện'],
            ['playful', 'Vui vẻ'],
            ['thoughtful', 'Sâu sắc'],
          ]}
          onChange={value =>
            setTone(value as 'friendly' | 'playful' | 'thoughtful')
          }
        />
      )}

      <Checkbox
        label="Tôi đồng ý gửi ngữ cảnh tối giản cho trợ lý AI để tạo gợi ý"
        checked={consent}
        disabled={task.busy}
        onChange={() => setConsent(v => !v)}
      />

      <Button
        compact
        pill
        primary
        label={
          task.busy
            ? 'Đang tạo gợi ý...'
            : hasMessages
              ? 'Gợi ý câu trả lời'
              : 'Gợi ý câu mở lời'
        }
        disabled={task.busy || !consent}
        onPress={handleGenerate}
      />

      {!!task.error && (
        <Text style={[styles.errorText, { color: p.error }]}>
          {task.error}
        </Text>
      )}

      {!!metaLabel && <Label muted>{metaLabel}</Label>}

      {sharedPoints.length > 0 && (
        <View style={styles.chipRow}>
          {sharedPoints.map(pt => (
            <Chip key={pt} label={pt} />
          ))}
        </View>
      )}

      {suggestions.length > 0 && (
        <View style={styles.suggestionList}>
          {suggestions.map((text, idx) => (
            <Pressable
              key={idx}
              onPress={() => onSelectSuggestion(text)}
              style={({ pressed }) => [
                styles.suggestionItem,
                { borderColor: p.border, backgroundColor: p.soft },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.suggestionText, { color: p.ink }]}>
                {text}
              </Text>
              <Text style={[styles.useHint, { color: p.accent }]}>
                Chạm để điền vào ô nhập ›
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, borderRadius: 22, gap: 10 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontFamily: fonts.strong, fontSize: 15 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  suggestionList: { gap: 8 },
  suggestionItem: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  suggestionText: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 },
  useHint: { fontFamily: fonts.strong, fontSize: 12 },
  errorText: { fontFamily: fonts.body, fontSize: 13 },
  pressed: { opacity: 0.78 },
});
