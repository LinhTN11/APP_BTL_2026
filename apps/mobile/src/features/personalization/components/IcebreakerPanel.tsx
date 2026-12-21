import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Api, ChatGameState, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Chip,
  Feedback,
  Field,
  Label,
  Palette,
  Panel,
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
  const task = useTask();
  const [game, setGame] = useState<ChatGameState | null>(null);
  const [answer, setAnswer] = useState('');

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
    <Panel style={styles.panel}>
      <View style={styles.rowBetween}>
        <Text style={[styles.title, { color: p.ink }]}>
          Trò chơi phá băng (S32)
        </Text>
        <Chip
          label={
            game?.status === 'active'
              ? `Vòng ${game.round}/${game.maxRounds}`
              : 'Truth or Dare'
          }
          selected={game?.status === 'active'}
        />
      </View>

      <Feedback task={task} />

      {!game || game.status === 'ended' ? (
        <View style={styles.block}>
          <Label muted>
            20 câu hỏi & thử thách nhẹ nhàng giúp cả hai bắt chuyện tự nhiên.
          </Label>
          <Button
            compact
            pill
            primary
            label={game ? 'Chơi lại từ đầu' : 'Bắt đầu trò chơi'}
            disabled={disabled || task.busy}
            onPress={() => act('start')}
          />
        </View>
      ) : (
        <View style={styles.block}>
          <Chip
            label={game.mode === 'dare' ? 'Thử thách (Dare)' : 'Sự thật (Truth)'}
            selected
          />
          <Text style={[styles.prompt, { color: p.ink }]}>{game.prompt}</Text>
          <Field
            label="Câu trả lời của bạn"
            value={answer}
            editable={!disabled && !task.busy}
            onChangeText={setAnswer}
          />
          <View style={styles.rowActions}>
            <Button
              compact
              pill
              primary
              label="Trả lời"
              disabled={disabled || task.busy || !answer.trim()}
              onPress={() => act('answer')}
            />
            <Button
              compact
              pill
              secondary
              label="Bỏ qua câu này"
              disabled={disabled || task.busy}
              onPress={() => act('skip')}
            />
            <Button
              compact
              pill
              secondary
              label="Kết thúc"
              disabled={disabled || task.busy}
              onPress={() => act('end')}
            />
          </View>
          {game.history.length > 0 && (
            <View style={styles.history}>
              <Label muted>Lượt gần nhất:</Label>
              {game.history.slice(-3).map(item => (
                <Label key={item.id}>
                  • Vòng {item.round}:{' '}
                  {item.action === 'skip'
                    ? 'Đã bỏ qua'
                    : item.responseText ?? ''}
                </Label>
              ))}
            </View>
          )}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, borderRadius: 22, gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontFamily: fonts.strong, fontSize: 15 },
  block: { gap: 8 },
  prompt: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 20 },
  rowActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  history: { gap: 4, paddingTop: 4 },
});
