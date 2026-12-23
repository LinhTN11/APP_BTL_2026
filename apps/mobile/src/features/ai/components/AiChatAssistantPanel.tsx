import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CaretRight, Check, Sparkle } from 'phosphor-react-native';
import type { Api, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  JellyPillBar,
  Palette,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { generateOpeners, generateReplySuggestions } from '../aiApi';

const TONES: ReadonlyArray<['friendly' | 'playful' | 'thoughtful', string]> = [
  ['friendly', 'Thân thiện'],
  ['playful', 'Vui vẻ'],
  ['thoughtful', 'Sâu sắc'],
];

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
  const { isDark, accentSoft } = useSemanticColors();
  const task = useTask();
  const [consent, setConsent] = useState(false);
  const [tone, setTone] = useState<'friendly' | 'playful' | 'thoughtful'>(
    'friendly',
  );
  const [sharedPoints, setSharedPoints] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [metaLabel, setMetaLabel] = useState<string | null>(null);

  const cardBg = isDark ? '#14161C' : p.surface;
  const trackBg = isDark ? '#1B1E26' : p.soft;
  const checkBg = consent ? p.primary : 'transparent';

  const handleGenerate = () =>
    task.run(async () => {
      if (!consent) {
        return;
      }
      if (!hasMessages) {
        const res = await generateOpeners(api, match.otherUser.id);
        setSharedPoints(res.sharedPoints);
        setSuggestions(res.suggestions);
        setMetaLabel(`Gợi ý mở lời · ${res.mode} · Không tự gửi`);
      } else {
        const res = await generateReplySuggestions(api, match.id, tone);
        setSharedPoints([]);
        setSuggestions(res.suggestions);
        setMetaLabel(`Trợ lý chat · ${res.mode} · Không tự gửi`);
      }
    });

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: p.ink }]}>
          {hasMessages ? 'Trợ lý gợi ý trả lời' : 'Gợi ý câu mở lời'}
        </Text>
        <View style={[styles.aiBadge, { backgroundColor: accentSoft }]}>
          <Sparkle size={12} color={p.accent} weight="fill" />
          <Text style={[styles.aiBadgeText, { color: p.accent }]}>AI nháp</Text>
        </View>
      </View>

      <Text style={[styles.desc, { color: p.muted }]}>
        {hasMessages
          ? 'Chỉ đọc tối đa 8 tin nhắn văn bản gần nhất sau khi bạn đồng ý. Gợi ý chỉ điền vào ô nhập, không tự gửi.'
          : 'Dùng điểm chung công khai trên hồ sơ để gợi ý câu mở lời. Bạn luôn chủ động sửa trước khi gửi.'}
      </Text>

      {hasMessages && (
        <View style={styles.toneSection}>
          <Text style={[styles.sectionLabel, { color: p.muted }]}>
            Giọng điệu
          </Text>
          <JellyPillBar
            trackColor={trackBg}
            pillColor={p.primary}
            activeLabelColor={p.onPrimary}
            mutedLabelColor={p.muted}
            pillHeight={36}
            activeKey={tone}
            onSelect={key => {
              if (!task.busy) {
                setTone(key as 'friendly' | 'playful' | 'thoughtful');
              }
            }}
            tabs={TONES.map(([id, label]) => ({
              key: id,
              label,
              accessibilityLabel: label,
            }))}
          />
        </View>
      )}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent, disabled: task.busy }}
        disabled={task.busy}
        onPress={() => setConsent(v => !v)}
        style={({ pressed }) => [
          styles.consentCard,
          { backgroundColor: cardBg },
          !isDark && [styles.lightBorder, { borderColor: p.border }],
          pressed && styles.pressed,
        ]}
      >
        <View
          style={[
            styles.checkCircle,
            {
              backgroundColor: checkBg,
              borderColor: consent ? p.primary : p.muted,
            },
          ]}
        >
          {consent && <Check size={13} color={p.onPrimary} weight="bold" />}
        </View>
        <Text style={[styles.consentText, { color: p.ink }]}>
          Tôi đồng ý gửi ngữ cảnh tối giản cho trợ lý AI để tạo gợi ý
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          hasMessages ? 'Gợi ý câu trả lời' : 'Gợi ý câu mở lời'
        }
        disabled={task.busy || !consent}
        onPress={handleGenerate}
        style={({ pressed }) => [
          styles.primaryCta,
          { backgroundColor: p.primary },
          (pressed || task.busy || !consent) && styles.disabled,
        ]}
      >
        {task.busy ? (
          <ActivityIndicator size="small" color={p.onPrimary} />
        ) : (
          <>
            <Sparkle size={16} color={p.onPrimary} weight="fill" />
            <Text style={[styles.primaryCtaText, { color: p.onPrimary }]}>
              {hasMessages ? 'Gợi ý câu trả lời' : 'Gợi ý câu mở lời'}
            </Text>
          </>
        )}
      </Pressable>

      {!!task.error && (
        <Text style={[styles.errorText, { color: p.error }]}>{task.error}</Text>
      )}

      {!!metaLabel && (
        <Text style={[styles.metaLabel, { color: p.muted }]}>{metaLabel}</Text>
      )}

      {sharedPoints.length > 0 && (
        <View style={styles.chipRow}>
          {sharedPoints.map(pt => (
            <View
              key={pt}
              style={[styles.pointPill, { backgroundColor: trackBg }]}
            >
              <Text style={[styles.pointText, { color: p.ink }]}>{pt}</Text>
            </View>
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
                { backgroundColor: cardBg },
                !isDark && [styles.lightBorder, { borderColor: p.border }],
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.suggestionText, { color: p.ink }]}>
                {text}
              </Text>
              <View style={styles.hintRow}>
                <Text style={[styles.useHint, { color: p.accent }]}>
                  Chạm để điền vào ô nhập
                </Text>
                <CaretRight size={13} color={p.accent} weight="bold" />
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontFamily: fonts.strong, fontSize: 15.5, flex: 1 },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  aiBadgeText: { fontFamily: fonts.strong, fontSize: 11.5 },
  desc: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  toneSection: { gap: 6 },
  sectionLabel: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    paddingHorizontal: 4,
  },
  consentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  lightBorder: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    flex: 1,
  },
  primaryCta: {
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryCtaText: { fontFamily: fonts.strong, fontSize: 14.5 },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    textAlign: 'center',
  },
  metaLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    textAlign: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  pointPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pointText: { fontFamily: fonts.strong, fontSize: 12 },
  suggestionList: { gap: 8 },
  suggestionItem: {
    padding: 14,
    borderRadius: 18,
    gap: 6,
  },
  suggestionText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  useHint: { fontFamily: fonts.strong, fontSize: 12 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
