import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GameController } from 'phosphor-react-native';
import type { Api, ChatGameState, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Feedback,
  Field,
  Palette,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { getChatGame, postChatGameAction } from '../personalizationApi';

export function IcebreakerPanel({
  api,
  match,
  disabled,
}: {
  api: Api;
  match: Match;
  disabled?: boolean;
}) {
  const p = React.useContext(Palette);
  const { isDark, accentSoft } = useSemanticColors();
  const task = useTask();
  const [game, setGame] = useState<ChatGameState | null>(null);
  const [answer, setAnswer] = useState('');

  const cardBg = isDark ? '#14161C' : p.surface;
  const inputBg = isDark ? '#1B1E26' : p.soft;
  const softPillBg = isDark ? '#1F222B' : p.soft;

  const load = useCallback(async () => {
    const state = await getChatGame(api, match.id);
    setGame(state);
  }, [api, match.id]);

  useEffect(() => {
    void task.run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const act = (action: 'start' | 'answer' | 'skip' | 'end') =>
    task.run(async () => {
      const next = await postChatGameAction(api, match.id, {
        action,
        ...(action === 'answer' ? { responseText: answer.trim() } : {}),
      });
      setGame(next);
      if (action === 'answer') {
        setAnswer('');
      }
    });

  return (
    <View style={styles.root}>
      <View style={styles.rowBetween}>
        <Text style={[styles.title, { color: p.ink }]}>
          Trò chơi phá băng
        </Text>
        <View style={[styles.roundBadge, { backgroundColor: accentSoft }]}>
          <Text style={[styles.roundBadgeText, { color: p.accent }]}>
            {game?.status === 'active'
              ? `Vòng ${game.round}/${game.maxRounds}`
              : 'Truth or Dare'}
          </Text>
        </View>
      </View>

      <Feedback task={task} />

      {!game || game.status === 'ended' ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: cardBg },
            !isDark && [styles.lightBorder, { borderColor: p.border }],
          ]}
        >
          <View style={[styles.heroIconCircle, { backgroundColor: accentSoft }]}>
            <GameController size={28} color={p.accent} weight="fill" />
          </View>
          <Text style={[styles.heroTitle, { color: p.ink }]}>
            Bắt chuyện thật tự nhiên
          </Text>
          <Text style={[styles.heroDesc, { color: p.muted }]}>
            20 câu hỏi & thử thách nhẹ nhàng giúp cả hai bắt chuyện tự nhiên.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={game ? 'Chơi lại từ đầu' : 'Bắt đầu trò chơi'}
            disabled={disabled || task.busy}
            onPress={() => act('start')}
            style={({ pressed }) => [
              styles.primaryCta,
              { backgroundColor: p.primary },
              (pressed || disabled || task.busy) && styles.pressed,
            ]}
          >
            {task.busy ? (
              <ActivityIndicator size="small" color={p.onPrimary} />
            ) : (
              <Text style={[styles.primaryCtaText, { color: p.onPrimary }]}>
                {game ? 'Chơi lại từ đầu' : 'Bắt đầu trò chơi'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : (
        <View style={styles.block}>
          <View
            style={[
              styles.promptCard,
              { backgroundColor: cardBg },
              !isDark && [styles.lightBorder, { borderColor: p.border }],
            ]}
          >
            <View style={[styles.modePill, { backgroundColor: p.primary }]}>
              <Text style={[styles.modePillText, { color: p.onPrimary }]}>
                {game.mode === 'dare'
                  ? 'Thử thách · Dare'
                  : 'Sự thật · Truth'}
              </Text>
            </View>
            <Text style={[styles.prompt, { color: p.ink }]}>{game.prompt}</Text>
          </View>

          <Field
            label="Câu trả lời của bạn"
            value={answer}
            compact
            pill
            borderless
            backgroundColor={inputBg}
            editable={!disabled && !task.busy}
            onChangeText={setAnswer}
          />

          <View style={styles.rowActions}>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || task.busy || !answer.trim()}
              onPress={() => act('answer')}
              style={({ pressed }) => [
                styles.actionPillPrimary,
                { backgroundColor: p.primary },
                (pressed || disabled || task.busy || !answer.trim()) &&
                  styles.disabled,
              ]}
            >
              <Text style={[styles.actionPillText, { color: p.onPrimary }]}>
                Trả lời
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || task.busy}
              onPress={() => act('skip')}
              style={({ pressed }) => [
                styles.actionPill,
                { backgroundColor: softPillBg },
                (pressed || disabled || task.busy) && styles.pressed,
              ]}
            >
              <Text style={[styles.actionPillText, { color: p.ink }]}>
                Bỏ qua
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || task.busy}
              onPress={() => act('end')}
              style={({ pressed }) => [
                styles.actionPill,
                { backgroundColor: softPillBg },
                (pressed || disabled || task.busy) && styles.pressed,
              ]}
            >
              <Text style={[styles.actionPillText, { color: p.ink }]}>
                Kết thúc
              </Text>
            </Pressable>
          </View>

          {game.history.length > 0 && (
            <View
              style={[
                styles.historyCard,
                { backgroundColor: cardBg },
                !isDark && [styles.lightBorder, { borderColor: p.border }],
              ]}
            >
              <Text style={[styles.historyHeading, { color: p.muted }]}>
                Lượt gần nhất
              </Text>
              {game.history.slice(-3).map(item => (
                <Text
                  key={item.id}
                  style={[styles.historyItem, { color: p.ink }]}
                >
                  {`• Vòng ${item.round}: ${
                    item.action === 'skip'
                      ? 'Đã bỏ qua'
                      : item.responseText ?? ''
                  }`}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontFamily: fonts.strong, fontSize: 15.5, flex: 1 },
  roundBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roundBadgeText: { fontFamily: fonts.strong, fontSize: 11.5 },
  emptyCard: {
    borderRadius: 20,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 10,
  },
  lightBorder: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  heroTitle: {
    fontFamily: fonts.strong,
    fontSize: 16,
    textAlign: 'center',
  },
  heroDesc: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  primaryCta: {
    alignSelf: 'stretch',
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryCtaText: { fontFamily: fonts.strong, fontSize: 14.5 },
  block: { gap: 12 },
  promptCard: {
    borderRadius: 20,
    padding: 16,
    gap: 10,
    alignItems: 'flex-start',
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modePillText: { fontFamily: fonts.strong, fontSize: 11.5 },
  prompt: {
    fontFamily: fonts.strong,
    fontSize: 15,
    lineHeight: 22,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionPillPrimary: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPill: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: { fontFamily: fonts.strong, fontSize: 13.5 },
  historyCard: {
    borderRadius: 18,
    padding: 14,
    gap: 6,
  },
  historyHeading: { fontFamily: fonts.strong, fontSize: 12.5 },
  historyItem: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 },
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.5 },
});
